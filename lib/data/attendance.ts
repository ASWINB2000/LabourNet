import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { addDays, dateToDay, dayToDate, istDay, istInstant, istMinutes, parseHHMM } from "@/lib/dates";
import { pickSpotWorkers, spotCheckSchedule } from "@/lib/attendance/spot-checks";
import { isOnSite, workerDay, type PresenceRow } from "@/lib/attendance/state";
import { haversineKmSql } from "./feed";
import { notify } from "./notifications";

const MIN = 60_000;
export const NO_SHOW_AFTER_MIN = 30;
export const AUTO_CONFIRM_HOURS = 24;

export const toRow = (p: {
  workerId: string;
  kind: "CHECK_IN" | "SPOT_CHECK" | "CHECK_OUT";
  method: string;
  at: Date;
  faceScore: number | null;
  approvalStatus: "PENDING" | "APPROVED" | "REJECTED" | null;
  spotCheckId: string | null;
}): PresenceRow => p;

const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
export const clock = (d: Date) => hhmm(istMinutes(d));

export const ACTIVE = ["CONFIRMED", "IN_PROGRESS"] as const;

/** Whether `day` falls inside an active job's dates. */
export const inJobDays = (job: { startDate: Date; endDate: Date }, day: string) => dateToDay(job.startDate) <= day && day <= dateToDay(job.endDate);

// ------------------------------------------------------------------ spot checks

/**
 * Brings the day's spot checks up to date (idempotent, safe to call from every page load and the cron route):
 * opens windows whose time has come (picking who must scan and telling the team lead), and marks windows that
 * closed unfinished as missed.
 */
export async function syncSpotChecks(engagementId: string, now = new Date()): Promise<void> {
  const day = istDay(now);
  const date = dayToDate(day);
  const eng = await db.engagement.findUnique({
    where: { id: engagementId },
    include: { job: { select: { status: true, startDate: true, endDate: true, shiftStart: true, shiftEnd: true, title: true } }, team: { select: { leadId: true } } },
  });
  if (!eng?.team || !ACTIVE.includes(eng.job.status as (typeof ACTIVE)[number]) || !inJobDays(eng.job, day)) return;

  // Close windows that ran out.
  await db.spotCheck.updateMany({ where: { engagementId, status: "OPEN", closesAt: { lte: now } }, data: { status: "MISSED" } });

  const schedule = spotCheckSchedule(engagementId, day, eng.job.shiftStart, eng.job.shiftEnd).filter((s) => s.opensAt <= now);
  if (schedule.length === 0) return;
  const existing = new Set((await db.spotCheck.findMany({ where: { engagementId, date }, select: { slot: true } })).map((s) => s.slot));
  const todo = schedule.filter((s) => !existing.has(s.slot));
  if (todo.length === 0) return;

  const rows = await db.presenceCheck.findMany({ where: { engagementId, date }, select: { workerId: true, kind: true, method: true, at: true, faceScore: true, approvalStatus: true, spotCheckId: true } });
  for (const slot of todo) {
    const live = now < slot.closesAt;
    // Who was on site: for a window that is open, now; for one we only notice after it closed, at its opening time.
    const asOf = live ? now : slot.opensAt;
    const known = rows.filter((r) => r.at <= asOf && r.kind !== "SPOT_CHECK").map(toRow);
    const onSite = [...new Set(known.map((r) => r.workerId))].filter((w) => isOnSite(workerDay(w, known)));
    const picked = pickSpotWorkers(onSite);
    const status = picked.length === 0 ? "SKIPPED" : live ? "OPEN" : "MISSED";
    try {
      await db.spotCheck.create({
        data: { engagementId, date, slot: slot.slot, opensAt: slot.opensAt, closesAt: slot.closesAt, status, workerIds: picked },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue; // another request opened it
      throw e;
    }
    if (status === "OPEN") {
      await notify(db, {
        userId: eng.team.leadId,
        type: "SPOT_CHECK",
        title: "Quick check — 15 min",
        body: `Open Today and scan ${picked.length} ${picked.length === 1 ? "person" : "people"} before ${clock(slot.closesAt)}. ${eng.job.title}`,
        href: "/c/today",
      });
    }
  }
}

/** After a scan: finish the spot check when every picked worker has a SPOT_CHECK row. */
export async function finalizeSpotCheck(spotCheckId: string, now = new Date()): Promise<void> {
  const sc = await db.spotCheck.findUnique({ where: { id: spotCheckId }, include: { checks: true } });
  if (!sc || sc.status !== "OPEN") return;
  const done = sc.workerIds.every((w) => sc.checks.some((c) => c.workerId === w && c.approvalStatus !== "REJECTED"));
  if (!done) return;
  const allFace = sc.workerIds.every((w) => sc.checks.some((c) => c.workerId === w && c.method === "face"));
  await db.spotCheck.updateMany({ where: { id: sc.id, status: "OPEN" }, data: { status: allFace ? "PASSED" : "FAILED", completedAt: now } });
}

// ------------------------------------------------------------------ no-show

/**
 * 30 minutes after shift start, if fewer people checked in than were assigned, tells the builder (and the team
 * lead) once per engagement per day. "Checked in" includes people waiting for supervisor approval.
 */
export async function syncNoShow(engagementId: string, now = new Date()): Promise<{ created: boolean }> {
  const day = istDay(now);
  const date = dayToDate(day);
  const eng = await db.engagement.findUnique({
    where: { id: engagementId },
    include: {
      job: { include: { company: { select: { ownerId: true } }, site: { select: { name: true } } } },
      team: { select: { name: true, leadId: true } },
      crew: { select: { workerId: true } },
      noShowAlerts: { where: { date } },
    },
  });
  if (!eng?.team || !ACTIVE.includes(eng.job.status as (typeof ACTIVE)[number]) || !inJobDays(eng.job, day)) return { created: false };
  const start = parseHHMM(eng.job.shiftStart);
  const end = parseHHMM(eng.job.shiftEnd);
  if (start === null || end === null) return { created: false };
  if (now < istInstant(day, start + NO_SHOW_AFTER_MIN) || now > istInstant(day, end)) return { created: false };
  if (eng.noShowAlerts.length > 0 || eng.crew.length === 0) return { created: false };

  const rows = (await db.presenceCheck.findMany({ where: { engagementId, date, kind: "CHECK_IN" }, select: { workerId: true, kind: true, method: true, at: true, faceScore: true, approvalStatus: true, spotCheckId: true } })).map(toRow);
  const present = eng.crew.filter((c) => {
    const d = workerDay(c.workerId, rows);
    return d.inStatus === "verified" || d.inStatus === "pending";
  }).length;
  const missing = eng.crew.length - present;
  if (missing <= 0) return { created: false };
  try {
    await db.noShowAlert.create({ data: { engagementId, date, assigned: eng.crew.length, missing } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { created: false };
    throw e;
  }
  const where = `${eng.job.site.name}, shift started ${eng.job.shiftStart}`;
  await notify(db, {
    userId: eng.job.company.ownerId,
    type: "NO_SHOW",
    title: `${missing} of ${eng.crew.length} workers haven't checked in`,
    body: `${eng.team.name} at ${where}. You can ask nearby teams to cover.`,
    href: `/b/jobs/${eng.jobId}`,
  });
  await notify(db, {
    userId: eng.team.leadId,
    type: "NO_SHOW",
    title: `${missing} of ${eng.crew.length} haven't checked in`,
    body: `The builder has been told. Check in your crew on the Today tab.`,
    href: "/c/today",
  });
  return { created: true };
}

/** Everything time-driven for one engagement: spot checks, no-show alert, 24 h auto-confirmation. */
export async function syncEngagement(engagementId: string, now = new Date()): Promise<void> {
  await syncSpotChecks(engagementId, now);
  await syncNoShow(engagementId, now);
  await autoConfirmDays(engagementId, now);
}

// ------------------------------------------------------------------ daily confirmation (auto part)

/**
 * Days nobody confirmed or flagged within 24 hours become "auto" confirmed. The clock starts at the later of the
 * shift end and the last scan of that day, so a late check-out does not shorten the builder's time to review.
 */
export async function autoConfirmDays(engagementId: string, now = new Date()): Promise<number> {
  const eng = await db.engagement.findUnique({ where: { id: engagementId }, select: { job: { select: { shiftEnd: true } } } });
  if (!eng) return 0;
  const today = istDay(now);
  const days = await db.presenceCheck.groupBy({ by: ["date"], where: { engagementId, kind: "CHECK_IN", date: { lte: dayToDate(today) } }, _max: { at: true } });
  if (days.length === 0) return 0;
  const done = new Set((await db.dailyConfirmation.findMany({ where: { engagementId }, select: { date: true } })).map((d) => dateToDay(d.date)));
  const endMin = parseHHMM(eng.job.shiftEnd) ?? 17 * 60;
  let n = 0;
  for (const d of days) {
    const day = dateToDay(d.date);
    if (done.has(day)) continue;
    const lastScan = await db.presenceCheck.aggregate({ where: { engagementId, date: d.date }, _max: { at: true } });
    const from = Math.max(istInstant(day, endMin).getTime(), (lastScan._max.at ?? d._max.at ?? now).getTime());
    if (now.getTime() < from + AUTO_CONFIRM_HOURS * 60 * MIN) continue;
    try {
      await db.dailyConfirmation.create({ data: { engagementId, date: d.date, status: "auto", note: null } });
      n++;
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    }
  }
  return n;
}

// ------------------------------------------------------------------ cron

export interface CronResult {
  engagements: number;
  spotChecksOpened: number;
  noShowAlerts: number;
  autoConfirmed: number;
  photosDeleted: number;
}

/** Engagements that need time-driven work: active jobs, plus recently finished ones for the 24 h auto-confirm. */
export async function engagementsToSync(now: Date): Promise<string[]> {
  const day = istDay(now);
  const rows = await db.engagement.findMany({
    where: {
      job: { OR: [{ status: { in: ["CONFIRMED", "IN_PROGRESS"] }, startDate: { lte: dayToDate(day) }, endDate: { gte: dayToDate(addDays(day, -2)) } }, { status: "COMPLETED", engagement: { completedAt: { gte: new Date(now.getTime() - 3 * 86_400_000) } } }] },
    },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

/** Nearby teams (within 15 km of the site) other than `exceptTeamId`, nearest first. */
export async function nearbyTeamLeads(lat: number, lng: number, exceptTeamId: string | null, limit = 10): Promise<{ id: string; leadId: string }[]> {
  const d = haversineKmSql(Prisma.sql`${lat}::float8`, Prisma.sql`${lng}::float8`, Prisma.sql`t."baseLat"`, Prisma.sql`t."baseLng"`);
  return db.$queryRaw<{ id: string; leadId: string }[]>(Prisma.sql`
    SELECT t."id", t."leadId" FROM "Team" t
    WHERE ${d} <= 15 ${exceptTeamId ? Prisma.sql`AND t."id" <> ${exceptTeamId}` : Prisma.empty}
    ORDER BY ${d} ASC LIMIT ${limit}`);
}

export async function runAttendanceCron(now = new Date()): Promise<CronResult> {
  const { deleteExpiredPhotos } = await import("./retention");
  const ids = await engagementsToSync(now);
  let spotChecksOpened = 0;
  let noShowAlerts = 0;
  let autoConfirmed = 0;
  for (const id of ids) {
    const opened = await db.spotCheck.count({ where: { engagementId: id } });
    await syncSpotChecks(id, now);
    spotChecksOpened += (await db.spotCheck.count({ where: { engagementId: id } })) - opened;
    if ((await syncNoShow(id, now)).created) noShowAlerts++;
    autoConfirmed += await autoConfirmDays(id, now);
  }
  const photosDeleted = await deleteExpiredPhotos(now);
  return { engagements: ids.length, spotChecksOpened, noShowAlerts, autoConfirmed, photosDeleted };
}
