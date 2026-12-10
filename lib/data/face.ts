import "server-only";
import { db } from "@/lib/db";
import { dateToDay, dayToDate, istDay } from "@/lib/dates";
import { ForbiddenError, UserError } from "@/lib/errors";
import { formatDistance } from "@/lib/geo/distance";
import { checkGeofence, MAX_ACCURACY_M } from "@/lib/geo/geofence";
import { isOnSite, workerDay, type WorkerDay } from "@/lib/attendance/state";
import { decryptEmbedding, encryptEmbedding, FaceCryptoError } from "@/lib/face/crypto";
import { EMBEDDING_MODEL, GPS_REUSE_MINUTES, MAX_CHECK_PHOTO_BYTES, MAX_FACE_ATTEMPTS } from "@/lib/face/constants";
import { identify, parseThreshold, similarity } from "@/lib/face/match";
import { sniffType } from "@/lib/storage/validate";
import { saveUpload } from "@/lib/storage";
import type { FaceEnrolInput, FaceVerifyInput, SupervisorRequestInput } from "@/lib/validation";
import { ACTIVE, finalizeSpotCheck, inJobDays, syncSpotChecks, toRow } from "./attendance";
import { notify } from "./notifications";
import { ownMember } from "./teams";

export const matchThreshold = () => parseThreshold(process.env.FACE_MATCH_THRESHOLD);

// ------------------------------------------------------------------ enrolment

/** Stores the encrypted embedding for one of the lead's own crew. Consent is recorded at this moment. */
export async function enrolFace(userId: string, input: FaceEnrolInput, now = new Date()): Promise<void> {
  await ownMember(userId, input.workerId);
  const blob = encryptEmbedding(input.embedding, input.workerId);
  await db.$transaction(async (tx) => {
    await tx.faceProfile.upsert({
      where: { workerId: input.workerId },
      create: { workerId: input.workerId, embedding: new Uint8Array(blob), model: EMBEDDING_MODEL, enrolledAt: now, consentAt: now },
      update: { embedding: new Uint8Array(blob), model: EMBEDDING_MODEL, enrolledAt: now, consentAt: now },
    });
    await tx.worker.update({ where: { id: input.workerId }, data: { faceOptOut: false } });
  });
}

/** "Use supervisor approval instead": no face data is kept and the supervisor approves this person's attendance. */
export async function optOutOfFace(userId: string, workerId: string): Promise<void> {
  await ownMember(userId, workerId);
  await db.$transaction([db.faceProfile.deleteMany({ where: { workerId } }), db.worker.update({ where: { id: workerId }, data: { faceOptOut: true } })]);
}

/** "Remove face data": deletes the stored embedding. */
export async function removeFaceData(userId: string, workerId: string): Promise<void> {
  await ownMember(userId, workerId);
  await db.faceProfile.deleteMany({ where: { workerId } });
}

// ------------------------------------------------------------------ shared context

type LeadEngagement = NonNullable<Awaited<ReturnType<typeof loadLeadEngagement>>>;

async function loadLeadEngagement(userId: string, engagementId: string) {
  const eng = await db.engagement.findUnique({
    where: { id: engagementId },
    include: {
      job: { include: { site: true, company: { select: { ownerId: true } } } },
      team: true,
      crew: { include: { worker: { include: { faceProfile: true } } }, orderBy: { assignedAt: "asc" } },
    },
  });
  if (!eng || !eng.team || eng.team.leadId !== userId) throw new ForbiddenError("This is not your job.");
  return eng;
}

function assertActiveToday(eng: LeadEngagement, today: string) {
  const { job } = eng;
  if (!ACTIVE.includes(job.status as (typeof ACTIVE)[number])) throw new UserError("This job is not active.");
  if (!inJobDays(job, today)) {
    const start = dateToDay(job.startDate);
    throw new UserError(today < start ? `This job starts on ${start.split("-").reverse().join("/")}. You can check in from that day.` : "The dates of this job have passed.");
  }
}

/** One GPS reading serves the whole crew for 10 minutes; the geofence verdict is always the server's. */
function assertFix(eng: LeadEngagement, f: { lat: number; lng: number; accuracyM: number; fixAgeMs: number }, _now: Date, kind: string) {
  if (f.fixAgeMs > GPS_REUSE_MINUTES * 60_000) throw new UserError("Your location reading is out of date. Wait a moment for a fresh one and try again.");
  const geo = checkGeofence(f, eng.job.site);
  if (!geo.ok) {
    throw new UserError(
      geo.reason === "inaccurate"
        ? `Your GPS signal is too weak (±${Math.round(f.accuracyM)} m). Move to open sky and try again. We need ${MAX_ACCURACY_M} m or better.`
        : `You are ${formatDistance(geo.distanceM)} from the site. ${kind === "CHECK_IN" ? "Check-in" : kind === "CHECK_OUT" ? "Check-out" : "A spot check"} works within ${eng.job.site.radiusM} m of ${eng.job.site.name}.`,
    );
  }
  return geo;
}

async function dayRows(engagementId: string, date: Date) {
  return (await db.presenceCheck.findMany({ where: { engagementId, date }, select: { workerId: true, kind: true, method: true, at: true, faceScore: true, approvalStatus: true, spotCheckId: true } })).map(toRow);
}

interface Context {
  /** Workers who may be scanned for this check right now */
  eligible: Set<string>;
  spotCheckId: string | null;
  days: Map<string, WorkerDay>;
}

async function buildContext(eng: LeadEngagement, kind: "CHECK_IN" | "CHECK_OUT" | "SPOT_CHECK", spotCheckId: string | undefined, date: Date, now: Date): Promise<Context> {
  const rows = await dayRows(eng.id, date);
  const days = new Map(eng.crew.map((c) => [c.workerId, workerDay(c.workerId, rows)]));
  if (kind === "SPOT_CHECK") {
    await syncSpotChecks(eng.id, now);
    const sc = spotCheckId ? await db.spotCheck.findUnique({ where: { id: spotCheckId } }) : null;
    if (!sc || sc.engagementId !== eng.id || sc.status !== "OPEN" || sc.closesAt <= now) throw new UserError("This spot check is no longer open.");
    const done = new Set(rows.filter((r) => r.spotCheckId === sc.id && r.approvalStatus !== "REJECTED").map((r) => r.workerId));
    return { eligible: new Set(sc.workerIds.filter((w) => !done.has(w))), spotCheckId: sc.id, days };
  }
  const eligible = new Set<string>();
  for (const c of eng.crew) {
    const d = days.get(c.workerId)!;
    if (kind === "CHECK_IN" ? d.inStatus === "none" || d.inStatus === "rejected" : isOnSite(d) || (d.inStatus !== "none" && d.inStatus !== "rejected" && d.outStatus === "rejected")) eligible.add(c.workerId);
  }
  return { eligible, spotCheckId: null, days };
}

const attemptWhere = (engagementId: string, kind: "CHECK_IN" | "CHECK_OUT" | "SPOT_CHECK", date: Date, spotCheckId: string | null) => ({ engagementId, kind, date, spotCheckId, ok: false });

/** One compressed JPEG per check (at most 200 KB), stored through the storage abstraction. */
async function storePhoto(engagementId: string, photo: File | null | undefined): Promise<string | null> {
  if (!photo || photo.size === 0) return null;
  if (photo.size > MAX_CHECK_PHOTO_BYTES) throw new UserError("That photo is too large. Try again.");
  if (sniffType(new Uint8Array(await photo.slice(0, 16).arrayBuffer())) !== "image/jpeg") throw new UserError("The check-in photo must be a JPEG.");
  return (await saveUpload(`presence/${engagementId}`, photo)).key;
}

// ------------------------------------------------------------------ face verification

export type FaceFailReason = "no_match" | "wrong_person" | "liveness" | "too_many" | "no_profile" | "opted_out" | "already_done" | "not_eligible";

export type FaceVerifyResult =
  | { verified: true; workerId: string; name: string; score: number; kind: FaceVerifyInput["kind"]; remaining: number }
  | { verified: false; reason: FaceFailReason; message: string; attemptsLeft: number; score: number | null; workerId: string | null };

const fail = (reason: FaceFailReason, message: string, attemptsLeft: number, score: number | null = null, workerId: string | null = null): FaceVerifyResult => ({ verified: false, reason, message, attemptsLeft, score, workerId });

/**
 * Verifies a face scan taken on the lead's phone. The phone only sends an embedding and a liveness verdict;
 * the server checks the geofence, finds who this is among the engagement's crew (1:N), confirms the expected
 * worker when one was tapped, enforces 3 attempts per worker per check, and records the PresenceCheck.
 * Embeddings and photos are never logged and never sent back.
 */
export async function verifyFace(userId: string, input: FaceVerifyInput, opts: { now?: Date; photo?: File | null } = {}): Promise<FaceVerifyResult> {
  const now = opts.now ?? new Date();
  const today = istDay(now);
  const date = dayToDate(today);
  const eng = await loadLeadEngagement(userId, input.engagementId);
  assertActiveToday(eng, today);
  assertFix(eng, input, now, input.kind);
  const ctx = await buildContext(eng, input.kind, input.spotCheckId, date, now);
  const threshold = matchThreshold();

  const expected = input.expectedWorkerId ? eng.crew.find((c) => c.workerId === input.expectedWorkerId) : undefined;
  if (input.expectedWorkerId && !expected) throw new UserError("That person is not on this job's crew.");
  if (expected && !ctx.eligible.has(expected.workerId)) {
    return fail("not_eligible", input.kind === "SPOT_CHECK" ? "This person was not picked for the spot check." : input.kind === "CHECK_IN" ? `${expected.worker.name} is already checked in.` : `${expected.worker.name} cannot check out right now.`, 0, null, expected.workerId);
  }

  const failedWhere = attemptWhere(eng.id, input.kind, date, ctx.spotCheckId);
  const totalFailed = await db.faceAttempt.count({ where: failedWhere });
  if (totalFailed >= MAX_FACE_ATTEMPTS * Math.max(1, eng.crew.length)) return fail("too_many", "Too many tries on this phone. Send people to the supervisor for approval.", 0);
  if (expected) {
    const used = await db.faceAttempt.count({ where: { ...failedWhere, workerId: expected.workerId } });
    if (used >= MAX_FACE_ATTEMPTS) return fail("too_many", `${expected.worker.name} has used all ${MAX_FACE_ATTEMPTS} tries. Send them to the supervisor for approval.`, 0, null, expected.workerId);
    if (expected.worker.faceOptOut) return fail("opted_out", `${expected.worker.name} uses supervisor approval instead of face check-in.`, 0, null, expected.workerId);
    if (!expected.worker.faceProfile) return fail("no_profile", `${expected.worker.name} has no face set up yet.`, 0, null, expected.workerId);
  }

  // Decrypt the crew's profiles (a profile that fails its integrity check is ignored, never crashes a check-in).
  const candidates: { workerId: string; embedding: Float32Array }[] = [];
  for (const c of eng.crew) {
    if (!c.worker.faceProfile) continue;
    try {
      candidates.push({ workerId: c.workerId, embedding: decryptEmbedding(c.worker.faceProfile.embedding, c.workerId) });
    } catch (e) {
      if (!(e instanceof FaceCryptoError)) throw e;
      console.error("[face] profile could not be read for a worker; skipping");
    }
  }
  if (candidates.length === 0) return fail("no_profile", "Nobody on this crew has a face set up yet.", 0);

  const best = identify(input.embedding, candidates, threshold);
  const attributed = expected?.workerId ?? best.best?.workerId ?? null;
  const record = async (ok: boolean, score: number | null, workerId: string | null) => {
    if (workerId) await db.faceAttempt.create({ data: { engagementId: eng.id, workerId, kind: input.kind, date, spotCheckId: ctx.spotCheckId, ok, score } });
  };
  const left = async (workerId: string | null) => (workerId ? Math.max(0, MAX_FACE_ATTEMPTS - (await db.faceAttempt.count({ where: { ...failedWhere, workerId } }))) : MAX_FACE_ATTEMPTS);

  if (!input.livenessPassed) {
    await record(false, null, attributed);
    return fail("liveness", "We could not confirm a live face. Follow the prompts and try again.", await left(attributed), null, attributed);
  }

  const matchedId = best.matchedWorkerId;
  const expectedScore = expected ? candidates.find((c) => c.workerId === expected.workerId) : undefined;
  const score = expected && expectedScore ? similarity(input.embedding, expectedScore.embedding) : (best.best?.score ?? 0);

  if (!matchedId) {
    await record(false, score, attributed);
    return fail("no_match", "We could not match this face. Try again with the face in the oval, in good light.", await left(attributed), score, attributed);
  }
  if (expected && matchedId !== expected.workerId) {
    await record(false, score, expected.workerId);
    return fail("wrong_person", `This does not look like ${expected.worker.name}.`, await left(expected.workerId), score, expected.workerId);
  }
  const who = eng.crew.find((c) => c.workerId === matchedId)!;
  if (!ctx.eligible.has(matchedId)) {
    return fail("already_done", input.kind === "SPOT_CHECK" ? `${who.worker.name} was not picked for this spot check.` : input.kind === "CHECK_IN" ? `${who.worker.name} is already checked in.` : `${who.worker.name} is not on site.`, MAX_FACE_ATTEMPTS, best.best?.score ?? null, matchedId);
  }

  const photoUrl = await storePhoto(eng.id, opts.photo);
  const verifiedScore = best.best!.score;
  await db.$transaction(async (tx) => {
    await tx.presenceCheck.create({
      data: {
        engagementId: eng.id,
        workerId: matchedId,
        kind: input.kind,
        date,
        at: now,
        lat: input.lat,
        lng: input.lng,
        accuracyM: input.accuracyM,
        insideGeofence: true,
        faceScore: verifiedScore,
        livenessPassed: true,
        photoUrl,
        method: "face",
        spotCheckId: ctx.spotCheckId,
      },
    });
    await tx.faceAttempt.create({ data: { engagementId: eng.id, workerId: matchedId, kind: input.kind, date, spotCheckId: ctx.spotCheckId, ok: true, score: verifiedScore } });
    if (input.kind === "CHECK_IN" && eng.job.status === "CONFIRMED") await tx.job.updateMany({ where: { id: eng.jobId, status: "CONFIRMED" }, data: { status: "IN_PROGRESS" } });
  });
  if (ctx.spotCheckId) await finalizeSpotCheck(ctx.spotCheckId, now);
  if (input.kind === "CHECK_IN") await notifyProgress(eng, date);
  return { verified: true, workerId: matchedId, name: who.worker.name, score: verifiedScore, kind: input.kind, remaining: ctx.eligible.size - 1 };
}

/** Tells the builder when the first person checks in and when the whole crew is in (not once per person). */
async function notifyProgress(eng: LeadEngagement, date: Date) {
  const inRows = await db.presenceCheck.findMany({ where: { engagementId: eng.id, date, kind: "CHECK_IN", approvalStatus: { not: "REJECTED" } }, select: { workerId: true } });
  const n = new Set(inRows.map((r) => r.workerId)).size;
  const total = eng.crew.length;
  if (n !== 1 && n !== total) return;
  await notify(db, {
    userId: eng.job.company.ownerId,
    type: "CREW_CHECKED_IN",
    title: n === total ? `${eng.team!.name}: everyone is on site` : `${eng.team!.name} started checking in`,
    body: `${n} of ${total} on site at ${eng.job.site.name}.`,
    href: `/b/jobs/${eng.jobId}`,
  });
}

// ------------------------------------------------------------------ supervisor fallback

/**
 * "Send to supervisor for approval": records a pending PresenceCheck (method supervisor, no face score). Allowed
 * any time for someone who is due a check; the builder decides, so it cannot be used to skip verification.
 */
export async function requestSupervisorApproval(userId: string, input: SupervisorRequestInput, opts: { now?: Date; photo?: File | null } = {}): Promise<{ checkId: string }> {
  const now = opts.now ?? new Date();
  const today = istDay(now);
  const date = dayToDate(today);
  const eng = await loadLeadEngagement(userId, input.engagementId);
  assertActiveToday(eng, today);
  assertFix(eng, input, now, input.kind);
  const ctx = await buildContext(eng, input.kind, input.spotCheckId, date, now);
  const worker = eng.crew.find((c) => c.workerId === input.workerId);
  if (!worker) throw new UserError("That person is not on this job's crew.");
  const pending = await db.presenceCheck.count({ where: { engagementId: eng.id, workerId: worker.workerId, kind: input.kind, date, spotCheckId: ctx.spotCheckId, approvalStatus: "PENDING" } });
  if (pending > 0) throw new UserError(`${worker.worker.name} is already waiting for approval.`);
  if (!ctx.eligible.has(worker.workerId)) throw new UserError(`${worker.worker.name} is not due a ${input.kind === "SPOT_CHECK" ? "spot check" : input.kind === "CHECK_IN" ? "check-in" : "check-out"} right now.`);

  const photoUrl = await storePhoto(eng.id, opts.photo);
  const check = await db.presenceCheck.create({
    data: {
      engagementId: eng.id,
      workerId: worker.workerId,
      kind: input.kind,
      date,
      at: now,
      lat: input.lat,
      lng: input.lng,
      accuracyM: input.accuracyM,
      insideGeofence: true,
      faceScore: null,
      livenessPassed: null,
      photoUrl,
      method: "supervisor",
      approvalStatus: "PENDING",
      spotCheckId: ctx.spotCheckId,
    },
  });
  if (input.kind === "CHECK_IN" && eng.job.status === "CONFIRMED") await db.job.updateMany({ where: { id: eng.jobId, status: "CONFIRMED" }, data: { status: "IN_PROGRESS" } });
  if (ctx.spotCheckId) await finalizeSpotCheck(ctx.spotCheckId, now);
  // One reminder per engagement per ten minutes, not one per person.
  const recent = await db.notification.count({ where: { userId: eng.job.company.ownerId, type: "APPROVAL_NEEDED", href: `/b/jobs/${eng.jobId}`, readAt: null, createdAt: { gte: new Date(now.getTime() - 10 * 60_000) } } });
  if (recent === 0) {
    await notify(db, {
      userId: eng.job.company.ownerId,
      type: "APPROVAL_NEEDED",
      title: "Attendance needs your approval",
      body: `${eng.team!.name} sent ${worker.worker.name} for supervisor approval at ${eng.job.site.name}.`,
      href: `/b/jobs/${eng.jobId}`,
    });
  }
  return { checkId: check.id };
}

// ------------------------------------------------------------------ builder: approve / reject

/** The builder who owns the job approves or rejects a supervisor-method check. */
export async function reviewPresenceCheck(userId: string, checkId: string, decision: "APPROVED" | "REJECTED", now = new Date()): Promise<void> {
  const check = await db.presenceCheck.findUnique({
    where: { id: checkId },
    include: { engagement: { include: { job: { include: { company: { select: { ownerId: true } } } }, team: { select: { leadId: true } } } }, worker: { select: { name: true } } },
  });
  if (!check || check.engagement.job.company.ownerId !== userId) throw new ForbiddenError("You can only review attendance on your own jobs.");
  if (check.method !== "supervisor" || check.approvalStatus !== "PENDING") throw new UserError("This check was already reviewed.");
  const res = await db.presenceCheck.updateMany({ where: { id: checkId, approvalStatus: "PENDING" }, data: { approvalStatus: decision, approvedById: userId, approvedAt: now } });
  if (res.count === 0) throw new UserError("This check was already reviewed.");
  if (check.spotCheckId) await finalizeSpotCheck(check.spotCheckId, now);
  if (decision === "REJECTED" && check.engagement.team) {
    await notify(db, {
      userId: check.engagement.team.leadId,
      type: "CHECK_REJECTED",
      title: `${check.worker.name}'s ${check.kind === "CHECK_OUT" ? "check-out" : check.kind === "SPOT_CHECK" ? "spot check" : "check-in"} was not approved`,
      body: `${check.engagement.job.title}. You can try the face scan again.`,
      href: "/c/today",
    });
  }
}
