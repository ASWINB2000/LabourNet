import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { enrolFace, optOutOfFace, removeFaceData, requestSupervisorApproval, reviewPresenceCheck, verifyFace } from "@/lib/data/face";
import { removeWorker, addWorker, listRoster } from "@/lib/data/teams";
import { getBuilderJob } from "@/lib/data/jobs";
import { decryptEmbedding } from "@/lib/face/crypto";
import { fakeEmbedding, fakeStrangerEmbedding } from "@/lib/face/fake";
import { offsetM } from "@/lib/geo/distance";
import { getStorage } from "@/lib/storage";
import { PHONES, userByPhone } from "../helpers/fixtures";
import { confirmedEngagement, enrolCrew, fakeJpeg, fixOf } from "../helpers/attendance";

const savedKeys: string[] = [];
afterAll(async () => {
  await Promise.all(savedKeys.map((k) => getStorage().delete(k).catch(() => {})));
});

const scan = (s: Awaited<ReturnType<typeof confirmedEngagement>>, kind: "CHECK_IN" | "CHECK_OUT" | "SPOT_CHECK", subject: string, over: Record<string, unknown> = {}) => ({
  engagementId: s.engagementId,
  kind,
  embedding: fakeEmbedding(subject),
  livenessPassed: true,
  ...fixOf(s.site),
  ...over,
});

describe("face enrolment", () => {
  it("stores the embedding encrypted (not the plaintext), bound to the worker, and returns nothing", async () => {
    const s = await confirmedEngagement(2);
    const w = s.workerIds[0];
    await enrolFace(s.lead.id, { workerId: w, consent: true, embedding: fakeEmbedding(w), livenessPassed: true });
    const row = await db.faceProfile.findUniqueOrThrow({ where: { workerId: w } });
    expect(row.consentAt).toBeInstanceOf(Date);
    expect(row.embedding.length).toBeGreaterThan(4096);
    expect(Buffer.from(row.embedding).includes(Buffer.from(new Float32Array(fakeEmbedding(w)).buffer).subarray(0, 64))).toBe(false);
    expect(decryptEmbedding(row.embedding, w)[0]).toBeCloseTo(fakeEmbedding(w)[0], 4);
    expect(() => decryptEmbedding(row.embedding, "someone-else")).toThrow();
    expect((await listRoster(s.lead.id)).find((m) => m.id === w)?.face).toBe("enrolled");
  });

  it("opt-out stores no face data and sets the flag; removing deletes the profile", async () => {
    const s = await confirmedEngagement(2);
    const [a, b] = s.workerIds;
    await enrolCrew(s.lead.id, [a, b]);
    await optOutOfFace(s.lead.id, a);
    expect(await db.faceProfile.count({ where: { workerId: a } })).toBe(0);
    expect((await db.worker.findUniqueOrThrow({ where: { id: a } })).faceOptOut).toBe(true);
    await removeFaceData(s.lead.id, b);
    expect(await db.faceProfile.count({ where: { workerId: b } })).toBe(0);
    await enrolCrew(s.lead.id, [a]);
    expect((await db.worker.findUniqueOrThrow({ where: { id: a } })).faceOptOut).toBe(false);
  });

  it("removing a worker from the team deletes their face profile", async () => {
    const s = await confirmedEngagement(2);
    const { workerId } = await addWorker(s.lead.id, { name: "Temp Worker", phone: "9876500011", tradeId: "mason" });
    await enrolFace(s.lead.id, { workerId, consent: true, embedding: fakeEmbedding(workerId), livenessPassed: true });
    await removeWorker(s.lead.id, workerId);
    expect(await db.faceProfile.count({ where: { workerId } })).toBe(0);
  });

  it("only the team lead can enrol their own crew", async () => {
    const s = await confirmedEngagement(2);
    const other = await userByPhone(PHONES.contractors[3]);
    await expect(enrolFace(other.id, { workerId: s.workerIds[0], consent: true, embedding: fakeEmbedding("x"), livenessPassed: true })).rejects.toThrow();
    await expect(optOutOfFace(other.id, s.workerIds[0])).rejects.toThrow();
    await expect(removeFaceData(s.builder.id, s.workerIds[0])).rejects.toThrow();
  });
});

describe("face verification on the server", () => {
  it("verifies the expected worker, records score and method, and moves the job to in progress", async () => {
    const s = await confirmedEngagement(2);
    await enrolCrew(s.lead.id, s.workerIds);
    const [a] = s.workerIds;
    const res = await verifyFace(s.lead.id, scan(s, "CHECK_IN", a, { expectedWorkerId: a }));
    expect(res).toMatchObject({ verified: true, workerId: a, score: 1 });
    const row = await db.presenceCheck.findFirstOrThrow({ where: { engagementId: s.engagementId, workerId: a } });
    expect(row).toMatchObject({ method: "face", kind: "CHECK_IN", approvalStatus: null, livenessPassed: true, faceScore: 1, insideGeofence: true });
    expect((await db.job.findUniqueOrThrow({ where: { id: s.jobId } })).status).toBe("IN_PROGRESS");
    const detail = await getBuilderJob(s.builder.id, s.jobId);
    expect(detail?.attendance?.day.present).toBe(1);
  });

  it("identifies who is in front of the camera among the crew (1:N, no expected worker)", async () => {
    const s = await confirmedEngagement(2);
    await enrolCrew(s.lead.id, s.workerIds);
    const target = s.workerIds[s.workerIds.length - 1];
    const res = await verifyFace(s.lead.id, scan(s, "CHECK_IN", target));
    expect(res).toMatchObject({ verified: true, workerId: target });
    // the same face again: already checked in, not recorded twice
    const again = await verifyFace(s.lead.id, scan(s, "CHECK_IN", target));
    expect(again.verified).toBe(false);
    expect(await db.presenceCheck.count({ where: { engagementId: s.engagementId, workerId: target, kind: "CHECK_IN" } })).toBe(1);
  });

  it("rejects a stranger, allows 3 tries per worker, then insists on the supervisor path", async () => {
    const s = await confirmedEngagement(2);
    await enrolCrew(s.lead.id, s.workerIds);
    const [a] = s.workerIds;
    const stranger = scan(s, "CHECK_IN", "x", { embedding: fakeStrangerEmbedding(a), expectedWorkerId: a });
    const r1 = await verifyFace(s.lead.id, stranger);
    expect(r1).toMatchObject({ verified: false, reason: "no_match", attemptsLeft: 2 });
    expect(await verifyFace(s.lead.id, stranger)).toMatchObject({ verified: false, attemptsLeft: 1 });
    expect(await verifyFace(s.lead.id, stranger)).toMatchObject({ verified: false, attemptsLeft: 0 });
    // even the right face is refused now: the server will not let the lead keep trying
    expect(await verifyFace(s.lead.id, scan(s, "CHECK_IN", a, { expectedWorkerId: a }))).toMatchObject({ verified: false, reason: "too_many" });
    expect(await db.presenceCheck.count({ where: { engagementId: s.engagementId } })).toBe(0);
  });

  it("will not accept worker B's face for worker A", async () => {
    const s = await confirmedEngagement(2);
    await enrolCrew(s.lead.id, s.workerIds);
    const [a, b] = s.workerIds;
    const res = await verifyFace(s.lead.id, scan(s, "CHECK_IN", b, { expectedWorkerId: a }));
    expect(res).toMatchObject({ verified: false, reason: "wrong_person" });
    expect(await db.presenceCheck.count({ where: { engagementId: s.engagementId } })).toBe(0);
  });

  it("fails a scan whose liveness did not pass, and reports no profile / opt-out", async () => {
    const s = await confirmedEngagement(2);
    const [a, b] = s.workerIds;
    await enrolCrew(s.lead.id, [a]);
    await removeFaceData(s.lead.id, b);
    expect(await verifyFace(s.lead.id, scan(s, "CHECK_IN", a, { expectedWorkerId: a, livenessPassed: false }))).toMatchObject({ verified: false, reason: "liveness" });
    expect(await verifyFace(s.lead.id, scan(s, "CHECK_IN", b, { expectedWorkerId: b }))).toMatchObject({ verified: false, reason: "no_profile" });
    await optOutOfFace(s.lead.id, b);
    expect(await verifyFace(s.lead.id, scan(s, "CHECK_IN", b, { expectedWorkerId: b }))).toMatchObject({ verified: false, reason: "opted_out" });
  });

  it("checks the geofence on the server and a GPS reading older than 10 minutes", async () => {
    const s = await confirmedEngagement(2);
    await enrolCrew(s.lead.id, s.workerIds);
    const [a] = s.workerIds;
    const far = offsetM(s.site, 1200, 0);
    await expect(verifyFace(s.lead.id, scan(s, "CHECK_IN", a, { ...far, expectedWorkerId: a }))).rejects.toThrow(/from the site/);
    await expect(verifyFace(s.lead.id, scan(s, "CHECK_IN", a, { accuracyM: 400, expectedWorkerId: a }))).rejects.toThrow(/too weak/);
    await expect(verifyFace(s.lead.id, scan(s, "CHECK_IN", a, { fixAgeMs: 11 * 60_000, expectedWorkerId: a }))).rejects.toThrow(/out of date/);
    // 9 minutes old is fine: one reading serves the whole crew
    expect((await verifyFace(s.lead.id, scan(s, "CHECK_IN", a, { fixAgeMs: 9 * 60_000, expectedWorkerId: a }))).verified).toBe(true);
  });

  it("check-out needs a check-in and is one scan", async () => {
    const s = await confirmedEngagement(2);
    await enrolCrew(s.lead.id, s.workerIds);
    const [a] = s.workerIds;
    expect(await verifyFace(s.lead.id, scan(s, "CHECK_OUT", a, { expectedWorkerId: a }))).toMatchObject({ verified: false, reason: "not_eligible" });
    await verifyFace(s.lead.id, scan(s, "CHECK_IN", a, { expectedWorkerId: a }));
    expect((await verifyFace(s.lead.id, scan(s, "CHECK_OUT", a))).verified).toBe(true);
    expect(await db.presenceCheck.count({ where: { engagementId: s.engagementId, workerId: a, kind: "CHECK_OUT", method: "face" } })).toBe(1);
  });

  it("stores one JPEG under 200 KB through the storage layer and refuses others", async () => {
    const s = await confirmedEngagement(2);
    await enrolCrew(s.lead.id, s.workerIds);
    const [a, b] = s.workerIds;
    await verifyFace(s.lead.id, scan(s, "CHECK_IN", a, { expectedWorkerId: a }), { photo: fakeJpeg(30_000) });
    const row = await db.presenceCheck.findFirstOrThrow({ where: { engagementId: s.engagementId, workerId: a } });
    expect(row.photoUrl).toMatch(new RegExp(`^presence/${s.engagementId}/`));
    savedKeys.push(row.photoUrl!);
    expect((await getStorage().get(row.photoUrl!))?.data.length).toBe(30_000);
    await expect(verifyFace(s.lead.id, scan(s, "CHECK_IN", b, { expectedWorkerId: b }), { photo: fakeJpeg(250 * 1024) })).rejects.toThrow(/too large/);
    const png = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])], "x.png", { type: "image/png" });
    await expect(verifyFace(s.lead.id, scan(s, "CHECK_IN", b, { expectedWorkerId: b }), { photo: png })).rejects.toThrow(/JPEG/);
  });
});

describe("supervisor fallback and approvals", () => {
  it("a worker sent to the supervisor is pending until the builder approves", async () => {
    const s = await confirmedEngagement(2);
    await enrolCrew(s.lead.id, [s.workerIds[0]]);
    const b = s.workerIds[1];
    await optOutOfFace(s.lead.id, b);
    const { checkId } = await requestSupervisorApproval(s.lead.id, { engagementId: s.engagementId, kind: "CHECK_IN", workerId: b, ...fixOf(s.site) }, { photo: fakeJpeg(5000) });
    const pending = await db.presenceCheck.findUniqueOrThrow({ where: { id: checkId } });
    expect(pending).toMatchObject({ method: "supervisor", approvalStatus: "PENDING", faceScore: null });
    savedKeys.push(pending.photoUrl!);
    await expect(requestSupervisorApproval(s.lead.id, { engagementId: s.engagementId, kind: "CHECK_IN", workerId: b, ...fixOf(s.site) })).rejects.toThrow(/already waiting/);

    let detail = await getBuilderJob(s.builder.id, s.jobId);
    expect(detail?.attendance?.day.pending).toBe(1);
    expect(detail?.attendance?.day.present).toBe(0);
    expect(detail?.attendance?.day.pendingApprovals[0]).toMatchObject({ checkId, workerId: b });
    expect(detail?.attendance?.day.pendingApprovals[0].photoUrl).toContain("/api/files/presence/");
    const notes = await db.notification.findMany({ where: { userId: s.builder.id, type: "APPROVAL_NEEDED" } });
    expect(notes.length).toBeGreaterThan(0);

    await reviewPresenceCheck(s.builder.id, checkId, "APPROVED");
    detail = await getBuilderJob(s.builder.id, s.jobId);
    expect(detail?.attendance?.day).toMatchObject({ present: 1, pending: 0 });
    expect(await db.presenceCheck.findUniqueOrThrow({ where: { id: checkId } })).toMatchObject({ approvalStatus: "APPROVED", approvedById: s.builder.id });
    await expect(reviewPresenceCheck(s.builder.id, checkId, "REJECTED")).rejects.toThrow(/already reviewed/);
  });

  it("a rejected check does not count, the worker can be scanned again, and the lead is told", async () => {
    const s = await confirmedEngagement(2);
    await enrolCrew(s.lead.id, s.workerIds);
    const [a] = s.workerIds;
    const { checkId } = await requestSupervisorApproval(s.lead.id, { engagementId: s.engagementId, kind: "CHECK_IN", workerId: a, ...fixOf(s.site) });
    await reviewPresenceCheck(s.builder.id, checkId, "REJECTED");
    expect((await getBuilderJob(s.builder.id, s.jobId))?.attendance?.day.present).toBe(0);
    expect((await db.notification.findMany({ where: { userId: s.lead.id, type: "CHECK_REJECTED" } })).length).toBe(1);
    expect((await verifyFace(s.lead.id, scan(s, "CHECK_IN", a, { expectedWorkerId: a }))).verified).toBe(true);
  });
});

describe("authorization of the attendance actions", () => {
  it("only the engagement's team lead can verify or request approval", async () => {
    const s = await confirmedEngagement(2);
    await enrolCrew(s.lead.id, s.workerIds);
    const other = await userByPhone(PHONES.contractors[3]);
    const [a] = s.workerIds;
    await expect(verifyFace(other.id, scan(s, "CHECK_IN", a, { expectedWorkerId: a }))).rejects.toThrow(/not your job/);
    await expect(verifyFace(s.builder.id, scan(s, "CHECK_IN", a, { expectedWorkerId: a }))).rejects.toThrow(/not your job/);
    await expect(requestSupervisorApproval(other.id, { engagementId: s.engagementId, kind: "CHECK_IN", workerId: a, ...fixOf(s.site) })).rejects.toThrow(/not your job/);
    await expect(verifyFace(s.lead.id, scan(s, "CHECK_IN", a, { expectedWorkerId: "not-on-crew" }))).rejects.toThrow(/not on this job/);
  });

  it("only the builder who owns the job can approve; contractors and other builders cannot", async () => {
    const s = await confirmedEngagement(2);
    const { checkId } = await requestSupervisorApproval(s.lead.id, { engagementId: s.engagementId, kind: "CHECK_IN", workerId: s.workerIds[0], ...fixOf(s.site) });
    const otherBuilder = await userByPhone(PHONES.builderB);
    await expect(reviewPresenceCheck(otherBuilder.id, checkId, "APPROVED")).rejects.toThrow();
    await expect(reviewPresenceCheck(s.lead.id, checkId, "APPROVED")).rejects.toThrow();
    expect((await db.presenceCheck.findUniqueOrThrow({ where: { id: checkId } })).approvalStatus).toBe("PENDING");
  });

  it("the server actions refuse callers without the right role", async () => {
    const { verifyFaceAction, enrolFaceAction } = await import("@/app/actions/face");
    const { reviewCheckAction, decideDayAction, requestReplacementAction } = await import("@/app/actions/attendance");
    const fd = new FormData();
    fd.set("payload", "{}");
    for (const r of [await verifyFaceAction(fd), await enrolFaceAction({ workerId: "w", consent: true, embedding: [], livenessPassed: true }), await reviewCheckAction("c", "APPROVED"), await decideDayAction("j", "2026-01-01", "confirmed"), await requestReplacementAction("j")]) {
      expect(r.ok).toBe(false);
    }
  });
});
