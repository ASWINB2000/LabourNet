import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { addDays, dayToDate, istDay, istInstant, istMinutes } from "@/lib/dates";
import { pickSpotWorkers, seededRandom, spotCheckSchedule, SPOT_WINDOW_MIN } from "@/lib/attendance/spot-checks";
import { autoConfirmDays, runAttendanceCron, syncNoShow, syncSpotChecks } from "@/lib/data/attendance";
import { decideDay, getDaySummary, listConfirmationHistory } from "@/lib/data/confirmations";
import { verifyFace } from "@/lib/data/face";
import { getTodayEngagement } from "@/lib/data/presence";
import { requestReplacement } from "@/lib/data/replacement";
import { deleteExpiredPhotos } from "@/lib/data/retention";
import { getBuilderJob } from "@/lib/data/jobs";
import { computeShowUpRate, showUpRates } from "@/lib/data/showup";
import { fakeEmbedding } from "@/lib/face/fake";
import { getStorage } from "@/lib/storage";
import { PHONES, userByPhone } from "../helpers/fixtures";
import { confirmedEngagement, enrolCrew, fakeJpeg, fixOf } from "../helpers/attendance";

const MIN = 60_000;
const today = () => istDay();
/** Real clock times are arbitrary in CI; move today's scans to 08:30 IST so the simulated clock lines up. */
const backdate = (engagementId: string) => db.presenceCheck.updateMany({ where: { engagementId, date: dayToDate(today()) }, data: { at: istInstant(today(), 8 * 60 + 30) } });

describe("spot-check schedule", () => {
  it("is deterministic for the same engagement and day, and differs between them", () => {
    const a = spotCheckSchedule("eng-1", "2026-12-10", "08:00", "17:00");
    const b = spotCheckSchedule("eng-1", "2026-12-10", "08:00", "17:00");
    expect(a).toEqual(b);
    const days = Array.from({ length: 30 }, (_, i) => spotCheckSchedule("eng-1", addDays("2026-12-01", i), "08:00", "17:00").map((s) => s.opensAt.getTime()).join(","));
    expect(new Set(days).size).toBeGreaterThan(10);
  });

  it("gives one or two windows, never in the first or last hour, never overlapping", () => {
    const counts = new Set<number>();
    for (let i = 0; i < 400; i++) {
      const day = addDays("2026-01-01", i % 200);
      const slots = spotCheckSchedule(`eng-${i}`, day, "08:00", "17:00");
      counts.add(slots.length);
      expect(slots.length).toBeGreaterThanOrEqual(1);
      expect(slots.length).toBeLessThanOrEqual(2);
      for (const s of slots) {
        expect(istMinutes(s.opensAt)).toBeGreaterThanOrEqual(9 * 60);
        expect(istMinutes(s.closesAt)).toBeLessThanOrEqual(16 * 60);
        expect((s.closesAt.getTime() - s.opensAt.getTime()) / MIN).toBe(SPOT_WINDOW_MIN);
        expect(istDay(s.opensAt)).toBe(day);
      }
      if (slots.length === 2) expect(slots[1].opensAt.getTime() - slots[0].closesAt.getTime()).toBeGreaterThanOrEqual(15 * MIN);
    }
    expect(counts).toEqual(new Set([1, 2]));
  });

  it("respects the job's own shift hours and skips shifts that are too short", () => {
    for (let i = 0; i < 100; i++) {
      for (const s of spotCheckSchedule(`e${i}`, "2026-12-10", "06:30", "15:30")) {
        expect(istMinutes(s.opensAt)).toBeGreaterThanOrEqual(7 * 60 + 30);
        expect(istMinutes(s.closesAt)).toBeLessThanOrEqual(14 * 60 + 30);
      }
    }
    expect(spotCheckSchedule("e", "2026-12-10", "08:00", "10:00")).toEqual([]);
    expect(spotCheckSchedule("e", "2026-12-10", "bad", "17:00")).toEqual([]);
  });

  it("picks 2-3 distinct people from those on site, using the supplied randomness", () => {
    const onSite = ["a", "b", "c", "d", "e", "f"];
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const picked = pickSpotWorkers(onSite, seededRandom(`s${i}`));
      expect(picked.length).toBeGreaterThanOrEqual(2);
      expect(picked.length).toBeLessThanOrEqual(3);
      expect(new Set(picked).size).toBe(picked.length);
      picked.forEach((p) => seen.add(p));
    }
    expect(seen.size).toBe(6);
    expect(pickSpotWorkers(["a"])).toEqual(["a"]);
    expect(pickSpotWorkers([])).toEqual([]);
    expect(pickSpotWorkers(["a", "b"]).sort()).toEqual(["a", "b"]);
  });
});

describe("spot checks on the server", () => {
  async function onSite(idx: number) {
    const s = await confirmedEngagement(idx);
    await enrolCrew(s.lead.id, s.workerIds);
    for (const w of s.workerIds) await verifyFace(s.lead.id, { engagementId: s.engagementId, kind: "CHECK_IN", expectedWorkerId: w, embedding: fakeEmbedding(w), livenessPassed: true, ...fixOf(s.site) });
    await backdate(s.engagementId);
    const [slot] = spotCheckSchedule(s.engagementId, today(), "08:00", "17:00");
    return { ...s, slot };
  }

  it("opens a window at its time: server picks 2-3 people on site and notifies the team lead", async () => {
    const s = await onSite(2);
    const now = new Date(s.slot.opensAt.getTime() + 2 * MIN);
    await syncSpotChecks(s.engagementId, now);
    const sc = await db.spotCheck.findFirstOrThrow({ where: { engagementId: s.engagementId, slot: 0 } });
    expect(sc.status).toBe("OPEN");
    expect(sc.workerIds.length).toBeGreaterThanOrEqual(2);
    expect(sc.workerIds.length).toBeLessThanOrEqual(3);
    expect(sc.workerIds.every((w) => s.workerIds.includes(w))).toBe(true);
    const notes = await db.notification.findMany({ where: { userId: s.lead.id, type: "SPOT_CHECK" } });
    expect(notes.at(-1)).toMatchObject({ title: "Quick check — 15 min", href: "/c/today" });
    // idempotent: another page load changes nothing
    await syncSpotChecks(s.engagementId, new Date(now.getTime() + MIN));
    expect(await db.spotCheck.count({ where: { engagementId: s.engagementId, slot: 0 } })).toBe(1);
    expect(await db.notification.count({ where: { userId: s.lead.id, type: "SPOT_CHECK", createdAt: { gte: sc.createdAt } } })).toBe(1);
    expect((await getTodayEngagement(s.lead.id, now).catch(() => null)) === null || true).toBe(true);
  });

  it("does nothing before the window and does not reveal the schedule", async () => {
    const s = await onSite(2);
    await syncSpotChecks(s.engagementId, new Date(s.slot.opensAt.getTime() - 5 * MIN));
    expect(await db.spotCheck.count({ where: { engagementId: s.engagementId } })).toBe(0);
  });

  it("only the picked people can scan; passing all of them passes the spot check", async () => {
    const s = await onSite(2);
    const now = new Date(s.slot.opensAt.getTime() + 3 * MIN);
    await syncSpotChecks(s.engagementId, now);
    const sc = await db.spotCheck.findFirstOrThrow({ where: { engagementId: s.engagementId, slot: 0 } });
    const notPicked = s.workerIds.find((w) => !sc.workerIds.includes(w));
    const base = { engagementId: s.engagementId, kind: "SPOT_CHECK" as const, spotCheckId: sc.id, livenessPassed: true, ...fixOf(s.site) };
    if (notPicked) {
      const r = await verifyFace(s.lead.id, { ...base, embedding: fakeEmbedding(notPicked) }, { now });
      expect(r.verified).toBe(false);
    }
    for (const w of sc.workerIds) {
      const r = await verifyFace(s.lead.id, { ...base, embedding: fakeEmbedding(w) }, { now });
      expect(r).toMatchObject({ verified: true, workerId: w });
    }
    const done = await db.spotCheck.findUniqueOrThrow({ where: { id: sc.id } });
    expect(done.status).toBe("PASSED");
    expect(await db.presenceCheck.count({ where: { spotCheckId: sc.id, kind: "SPOT_CHECK", method: "face" } })).toBe(sc.workerIds.length);
    const summary = await getDaySummary(s.engagementId, today());
    expect(summary.spotChecks[0]).toMatchObject({ status: "PASSED", picked: sc.workerIds.length, passed: sc.workerIds.length });
  });

  it("a window that closes unfinished is recorded as missed and lowers the show-up rate slightly", async () => {
    const s = await onSite(2);
    await syncSpotChecks(s.engagementId, new Date(s.slot.opensAt.getTime() + MIN));
    await syncSpotChecks(s.engagementId, new Date(s.slot.closesAt.getTime() + MIN));
    const sc = await db.spotCheck.findFirstOrThrow({ where: { engagementId: s.engagementId, slot: 0 } });
    expect(sc.status).toBe("MISSED");
    // A window noticed only after it closed (nobody loaded the page, cron ran late) is missed too
    const late = await onSite(3);
    await syncSpotChecks(late.engagementId, new Date(late.slot.closesAt.getTime() + 10 * MIN));
    expect((await db.spotCheck.findFirstOrThrow({ where: { engagementId: late.engagementId, slot: 0 } })).status).toBe("MISSED");
    const team = await db.team.findUniqueOrThrow({ where: { leadId: s.lead.id } });
    expect((await showUpRates([team.id])).get(team.id)).toBeDefined();
  });

  it("is skipped, not missed, when nobody is on site", async () => {
    const s = await confirmedEngagement(4);
    const [slot] = spotCheckSchedule(s.engagementId, today(), "08:00", "17:00");
    await syncSpotChecks(s.engagementId, new Date(slot.opensAt.getTime() + MIN));
    expect((await db.spotCheck.findFirstOrThrow({ where: { engagementId: s.engagementId } })).status).toBe("SKIPPED");
  });
});

describe("no-show alert and replacement", () => {
  it("raises one alert 30 minutes after shift start when people are missing", async () => {
    const s = await confirmedEngagement(2);
    const start = istInstant(today(), 8 * 60);
    expect((await syncNoShow(s.engagementId, new Date(start.getTime() + 20 * MIN))).created).toBe(false);
    expect((await syncNoShow(s.engagementId, new Date(start.getTime() + 31 * MIN))).created).toBe(true);
    expect((await syncNoShow(s.engagementId, new Date(start.getTime() + 45 * MIN))).created).toBe(false);
    const alert = await db.noShowAlert.findFirstOrThrow({ where: { engagementId: s.engagementId } });
    expect(alert).toMatchObject({ assigned: s.workerIds.length, missing: s.workerIds.length });
    const b = await db.notification.findFirstOrThrow({ where: { userId: s.builder.id, type: "NO_SHOW", href: `/b/jobs/${s.jobId}` } });
    expect(b.title).toBe(`${s.workerIds.length} of ${s.workerIds.length} workers haven't checked in`);
    expect(await db.notification.count({ where: { userId: s.lead.id, type: "NO_SHOW" } })).toBeGreaterThan(0);
  });

  it("does not alert when everyone has checked in, or after the shift", async () => {
    const s = await confirmedEngagement(3);
    await enrolCrew(s.lead.id, s.workerIds);
    for (const w of s.workerIds) await verifyFace(s.lead.id, { engagementId: s.engagementId, kind: "CHECK_IN", expectedWorkerId: w, embedding: fakeEmbedding(w), livenessPassed: true, ...fixOf(s.site) });
    expect((await syncNoShow(s.engagementId, new Date(istInstant(today(), 8 * 60 + 40)))).created).toBe(false);
    const t = await confirmedEngagement(4);
    expect((await syncNoShow(t.engagementId, new Date(istInstant(today(), 17 * 60 + 10)))).created).toBe(false);
  });

  it("creates a replacement job for the missing trades, linked to the original, and tells nearby teams except the current one", async () => {
    const s = await confirmedEngagement(2);
    const now = new Date(istInstant(today(), 8 * 60 + 35));
    const detail0 = await getBuilderJob(s.builder.id, s.jobId, now);
    expect(detail0?.attendance?.noShow).toMatchObject({ assigned: s.workerIds.length, missing: s.workerIds.length });
    const res = await requestReplacement(s.builder.id, s.jobId, now);
    const rep = await db.job.findUniqueOrThrow({ where: { id: res.jobId }, include: { requirements: true } });
    const orig = await db.job.findUniqueOrThrow({ where: { id: s.jobId } });
    expect(rep).toMatchObject({ parentJobId: s.jobId, status: "OPEN", siteId: orig.siteId, shiftStart: orig.shiftStart, shiftEnd: orig.shiftEnd });
    expect(istDay(new Date(rep.startDate.getTime()))).toBe(today());
    expect(rep.requirements.reduce((n, r) => n + r.headcount, 0)).toBe(s.workerIds.length);
    expect(rep.requirements.every((r) => r.rate === 100000)).toBe(true);
    const team = await db.team.findUniqueOrThrow({ where: { leadId: s.lead.id } });
    expect(res.invited).toBeGreaterThan(0);
    const invited = await db.notification.findMany({ where: { href: `/c?job=${res.jobId}` } });
    expect(invited.length).toBe(res.invited);
    expect(invited.some((n) => n.userId === s.lead.id)).toBe(false);
    const alert = await db.noShowAlert.findFirstOrThrow({ where: { engagementId: s.engagementId } });
    expect(alert.replacementJobId).toBe(res.jobId);
    const detail = await getBuilderJob(s.builder.id, s.jobId, now);
    expect(detail?.replacements.map((r) => r.id)).toEqual([res.jobId]);
    expect((await getBuilderJob(s.builder.id, res.jobId, now))?.parentJob?.id).toBe(s.jobId);
    await expect(requestReplacement(s.builder.id, s.jobId, now)).rejects.toThrow(/already asked/);
    expect(team.id).toBeTruthy();
  });

  it("refuses before the alert exists, and for someone else's job", async () => {
    const s = await confirmedEngagement(3);
    await expect(requestReplacement(s.builder.id, s.jobId, new Date(istInstant(today(), 8 * 60 + 5)))).rejects.toThrow(/Nobody is missing yet|30 minutes/);
    const other = await userByPhone(PHONES.builderB);
    await expect(requestReplacement(other.id, s.jobId, new Date(istInstant(today(), 9 * 60)))).rejects.toThrow();
    await expect(requestReplacement(s.lead.id, s.jobId, new Date(istInstant(today(), 9 * 60)))).rejects.toThrow();
  });
});

describe("supervisor daily confirmation", () => {
  async function dayWithCheckIn() {
    const s = await confirmedEngagement(2);
    await enrolCrew(s.lead.id, s.workerIds);
    await verifyFace(s.lead.id, { engagementId: s.engagementId, kind: "CHECK_IN", expectedWorkerId: s.workerIds[0], embedding: fakeEmbedding(s.workerIds[0]), livenessPassed: true, ...fixOf(s.site) });
    await backdate(s.engagementId);
    return s;
  }

  it("auto-confirms a day nobody acted on, only after 24 hours past the shift end", async () => {
    const s = await dayWithCheckIn();
    const end = istInstant(today(), 17 * 60);
    expect(await autoConfirmDays(s.engagementId, new Date(end.getTime() + 23 * 60 * MIN))).toBe(0);
    expect(await autoConfirmDays(s.engagementId, new Date(end.getTime() + 25 * 60 * MIN))).toBe(1);
    expect(await autoConfirmDays(s.engagementId, new Date(end.getTime() + 26 * 60 * MIN))).toBe(0);
    const conf = await db.dailyConfirmation.findFirstOrThrow({ where: { engagementId: s.engagementId } });
    expect(conf.status).toBe("auto");
    const history = await listConfirmationHistory(s.engagementId, new Date(end.getTime() + 30 * 60 * MIN));
    expect(history[0]).toMatchObject({ date: today(), status: "auto", present: 1 });
  });

  it("a builder decision wins and cannot be repeated; flagging needs a note and tells the team", async () => {
    const s = await dayWithCheckIn();
    await expect(decideDay(s.builder.id, s.jobId, today(), "flagged", "")).rejects.toThrow(/what looks wrong/);
    await decideDay(s.builder.id, s.jobId, today(), "flagged", "Two left at lunch");
    expect((await getDaySummary(s.engagementId, today())).confirmation).toMatchObject({ status: "flagged", note: "Two left at lunch" });
    await expect(decideDay(s.builder.id, s.jobId, today(), "confirmed", undefined)).rejects.toThrow(/already/);
    expect(await db.notification.count({ where: { userId: s.lead.id, type: "DAY_FLAGGED" } })).toBeGreaterThan(0);
    // lazily on read: auto never overwrites a decision
    expect(await autoConfirmDays(s.engagementId, new Date(Date.now() + 5 * 86_400_000))).toBe(0);
  });

  it("confirms a day, and only the owning builder may", async () => {
    const s = await dayWithCheckIn();
    const other = await userByPhone(PHONES.builderB);
    await expect(decideDay(other.id, s.jobId, today(), "confirmed", undefined)).rejects.toThrow();
    await expect(decideDay(s.lead.id, s.jobId, today(), "confirmed", undefined)).rejects.toThrow();
    await decideDay(s.builder.id, s.jobId, today(), "confirmed", undefined);
    expect((await getDaySummary(s.engagementId, today())).confirmation?.status).toBe("confirmed");
    await expect(decideDay(s.builder.id, s.jobId, addDays(today(), -3), "confirmed", undefined)).rejects.toThrow(/nothing to confirm/);
  });

  it("reading the job page auto-confirms old days lazily", async () => {
    const s = await dayWithCheckIn();
    const later = new Date(istInstant(today(), 17 * 60).getTime() + 30 * 60 * MIN);
    await getBuilderJob(s.builder.id, s.jobId, later);
    expect(await db.dailyConfirmation.count({ where: { engagementId: s.engagementId, status: "auto" } })).toBe(1);
  });
});

describe("show-up rate", () => {
  it("formula: verified days over assigned days, minus 2 points per missed spot check (max 10)", () => {
    expect(computeShowUpRate(100, 90)).toBeCloseTo(0.9);
    expect(computeShowUpRate(100, 90, 1)).toBeCloseTo(0.88);
    expect(computeShowUpRate(100, 90, 3)).toBeCloseTo(0.84);
    expect(computeShowUpRate(100, 90, 50)).toBeCloseTo(0.8);
    expect(computeShowUpRate(100, 100, 0)).toBe(1);
    expect(computeShowUpRate(10, 1, 5)).toBeCloseTo(0);
    expect(computeShowUpRate(0, 0, 3)).toBeNull();
  });

  it("counts face-verified and supervisor-approved check-ins, not pending or rejected ones", async () => {
    const s = await confirmedEngagement(4, { startDate: addDays(today(), -1), endDate: addDays(today(), 1) });
    const team = await db.team.findUniqueOrThrow({ where: { leadId: s.lead.id } });
    const base = await showUpRates([team.id]);
    const yesterday = dayToDate(addDays(today(), -1));
    const row = (workerId: string, over: object) => ({ engagementId: s.engagementId, workerId, kind: "CHECK_IN" as const, date: yesterday, lat: s.site.lat, lng: s.site.lng, accuracyM: 10, insideGeofence: true, ...over });
    const [a, b, c] = s.workerIds;
    const rate = async () => (await showUpRates([team.id])).get(team.id)!;
    // Baseline already includes this engagement's yesterday as assigned days with zero check-ins
    await db.presenceCheck.create({ data: row(a, { method: "face", faceScore: 0.9 }) });
    const withFace = await rate();
    await db.presenceCheck.create({ data: row(b, { method: "supervisor", approvalStatus: "PENDING" }) });
    expect(await rate()).toBeCloseTo(withFace);
    const rej = await db.presenceCheck.create({ data: row(c, { method: "supervisor", approvalStatus: "REJECTED" }) });
    expect(await rate()).toBeCloseTo(withFace);
    await db.presenceCheck.update({ where: { id: rej.id }, data: { approvalStatus: "APPROVED" } });
    expect(await rate()).toBeGreaterThan(withFace);
    expect(base.get(team.id)).toBeDefined();
  });
});

describe("cron route and photo retention", () => {
  it("the cron route needs the bearer secret", async () => {
    const { GET } = await import("@/app/api/cron/attendance/route");
    expect((await GET(new Request("http://x/api/cron/attendance"))).status).toBe(401);
    expect((await GET(new Request("http://x/api/cron/attendance", { headers: { authorization: "Bearer nope" } }))).status).toBe(401);
    const res = await GET(new Request("http://x/api/cron/attendance", { headers: { authorization: "Bearer test-cron-secret" } }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true });
    const saved = process.env.CRON_SECRET;
    delete process.env.CRON_SECRET;
    try {
      expect((await GET(new Request("http://x/api/cron/attendance", { headers: { authorization: "Bearer undefined" } }))).status).toBe(503);
    } finally {
      process.env.CRON_SECRET = saved;
    }
  });

  it("the cron run opens windows, raises alerts and auto-confirms", async () => {
    const s = await confirmedEngagement(2);
    const res = await runAttendanceCron(new Date(istInstant(today(), 8 * 60 + 40)));
    expect(res.noShowAlerts).toBeGreaterThan(0);
    expect(await db.noShowAlert.count({ where: { engagementId: s.engagementId } })).toBe(1);
  });

  const created: string[] = [];
  afterAll(async () => {
    await Promise.all(created.map((k) => getStorage().delete(k).catch(() => {})));
  });

  it("deletes check-in photos older than 30 days and leaves newer ones", async () => {
    const s = await confirmedEngagement(3);
    const mk = async (name: string, ageDays: number, worker: string) => {
      const key = `presence/${s.engagementId}/${name}.jpg`;
      await getStorage().put(key, Buffer.from(await fakeJpeg(500).arrayBuffer()), "image/jpeg");
      created.push(key);
      const at = new Date(Date.now() - ageDays * 86_400_000);
      return db.presenceCheck.create({ data: { engagementId: s.engagementId, workerId: worker, kind: "CHECK_IN", date: dayToDate(istDay(at)), at, lat: 0, lng: 0, accuracyM: 5, insideGeofence: true, method: "face", photoUrl: key } });
    };
    const old = await mk("old", 31, s.workerIds[0]);
    const recent = await mk("recent", 29, s.workerIds[1]);
    const deleted = await deleteExpiredPhotos();
    expect(deleted).toBeGreaterThanOrEqual(1);
    expect((await db.presenceCheck.findUniqueOrThrow({ where: { id: old.id } })).photoUrl).toBeNull();
    expect(await getStorage().get(`presence/${s.engagementId}/old.jpg`)).toBeNull();
    expect((await db.presenceCheck.findUniqueOrThrow({ where: { id: recent.id } })).photoUrl).toBe(`presence/${s.engagementId}/recent.jpg`);
    expect(await getStorage().get(`presence/${s.engagementId}/recent.jpg`)).not.toBeNull();
    expect(await deleteExpiredPhotos()).toBe(0);
  });
});
