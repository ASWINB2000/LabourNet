import "server-only";
import { db } from "@/lib/db";
import { dateToDay, dayToDate, istDay } from "@/lib/dates";
import { ForbiddenError, UserError } from "@/lib/errors";
import { formatDistance } from "@/lib/geo/distance";
import { checkGeofence, MAX_ACCURACY_M } from "@/lib/geo/geofence";
import type { PresenceInput } from "@/lib/validation";
import { notify } from "./notifications";

export type PresenceKind = "CHECK_IN" | "CHECK_OUT";

export interface PresenceResult {
  recorded: number;
  skipped: number;
  distanceM: number;
  insideGeofence: true;
  at: string;
}

/**
 * Records GPS check-ins or check-outs for crew members, for the team lead's own engagement.
 * Whether the position counts is decided here from the site's geofence (never from the client):
 * fixes worse than 150 m and positions outside the radius are rejected with a friendly message.
 */
export async function recordPresence(
  userId: string,
  kind: PresenceKind,
  input: PresenceInput,
  opts: { now?: Date; storePhoto?: (engagementId: string) => Promise<string | null> } = {},
): Promise<PresenceResult> {
  const now = opts.now ?? new Date();
  const today = istDay(now);
  const eng = await db.engagement.findUnique({
    where: { id: input.engagementId },
    include: { job: { include: { site: true, company: true } }, team: true, crew: { select: { workerId: true } } },
  });
  if (!eng || !eng.team || eng.team.leadId !== userId) throw new ForbiddenError("This is not your job.");
  const { job } = eng;
  if (!["CONFIRMED", "IN_PROGRESS"].includes(job.status)) throw new UserError("This job is not active.");
  const start = dateToDay(job.startDate);
  const end = dateToDay(job.endDate);
  if (today < start) throw new UserError(`This job starts on ${start.split("-").reverse().join("/")}. You can check in from that day.`);
  if (today > end) throw new UserError("The dates of this job have passed.");

  const assigned = new Set(eng.crew.map((c) => c.workerId));
  const workerIds = [...new Set(input.workerIds)];
  if (workerIds.some((w) => !assigned.has(w))) throw new UserError("Some of those people are not on this job's crew.");

  const geo = checkGeofence({ lat: input.lat, lng: input.lng, accuracyM: input.accuracyM }, job.site);
  if (!geo.ok) {
    throw new UserError(
      geo.reason === "inaccurate"
        ? `Your GPS signal is too weak (±${Math.round(input.accuracyM)} m). Move to open sky and try again. We need ${MAX_ACCURACY_M} m or better.`
        : `You are ${formatDistance(geo.distanceM)} from the site. ${kind === "CHECK_IN" ? "Check-in" : "Check-out"} works within ${job.site.radiusM} m of ${job.site.name}.`,
    );
  }

  const date = dayToDate(today);
  const existing = await db.presenceCheck.findMany({
    where: { engagementId: eng.id, date, workerId: { in: workerIds } },
    select: { workerId: true, kind: true },
  });
  const checkedIn = new Set(existing.filter((p) => p.kind === "CHECK_IN").map((p) => p.workerId));
  const checkedOut = new Set(existing.filter((p) => p.kind === "CHECK_OUT").map((p) => p.workerId));
  let todo: string[];
  if (kind === "CHECK_IN") {
    todo = workerIds.filter((w) => !checkedIn.has(w));
  } else {
    const notIn = workerIds.filter((w) => !checkedIn.has(w));
    if (notIn.length === workerIds.length) throw new UserError("Nobody on that list has checked in today.");
    todo = workerIds.filter((w) => checkedIn.has(w) && !checkedOut.has(w));
  }
  if (todo.length === 0) throw new UserError(kind === "CHECK_IN" ? "Everyone selected is already checked in today." : "Everyone selected is already checked out.");

  const photoUrl = (await opts.storePhoto?.(eng.id)) ?? null;
  await db.$transaction(async (tx) => {
    await tx.presenceCheck.createMany({
      data: todo.map((workerId) => ({
        engagementId: eng.id,
        workerId,
        kind,
        date,
        at: now,
        lat: input.lat,
        lng: input.lng,
        accuracyM: input.accuracyM,
        insideGeofence: true,
        photoUrl,
        method: "gps",
      })),
    });
    if (kind === "CHECK_IN") {
      if (job.status === "CONFIRMED") await tx.job.updateMany({ where: { id: job.id, status: "CONFIRMED" }, data: { status: "IN_PROGRESS" } });
      await notify(tx, {
        userId: job.company.ownerId,
        type: "CREW_CHECKED_IN",
        title: `${eng.team!.name} checked in`,
        body: `${todo.length} of ${eng.crew.length} on site at ${job.site.name}.`,
        href: `/b/jobs/${job.id}`,
      });
    }
  });
  return { recorded: todo.length, skipped: workerIds.length - todo.length, distanceM: Math.round(geo.distanceM), insideGeofence: true, at: now.toISOString() };
}

export interface TodayEngagement {
  engagementId: string;
  job: { id: string; title: string; startDate: string; endDate: string; status: string };
  site: { id: string; name: string; area: string; address: string; lat: number; lng: number; radiusM: number };
  /** Today's state per assigned worker */
  crew: { workerId: string; name: string; tradeId: string; isLead: boolean; checkedIn: boolean; checkedOut: boolean; checkedInAt: string | null }[];
  state: "ready" | "upcoming";
  confirmedAt: string;
  postedAt: string;
}

/** The team's engagement for today (active today), or the next upcoming confirmed one. */
export async function getTodayEngagement(userId: string, now = new Date()): Promise<TodayEngagement | null> {
  const team = await db.team.findUnique({ where: { leadId: userId }, select: { id: true } });
  if (!team) return null;
  const today = istDay(now);
  const date = dayToDate(today);
  const engs = await db.engagement.findMany({
    where: { teamId: team.id, job: { status: { in: ["CONFIRMED", "IN_PROGRESS"] }, endDate: { gte: date } } },
    include: {
      job: { include: { site: true } },
      crew: { include: { worker: true }, orderBy: { assignedAt: "asc" } },
      presence: { where: { date } },
    },
    orderBy: { job: { startDate: "asc" } },
  });
  const current = engs.find((e) => dateToDay(e.job.startDate) <= today) ?? engs[0];
  if (!current) return null;
  const s = current.job.site;
  return {
    engagementId: current.id,
    job: {
      id: current.job.id,
      title: current.job.title,
      startDate: dateToDay(current.job.startDate),
      endDate: dateToDay(current.job.endDate),
      status: current.job.status,
    },
    site: { id: s.id, name: s.name, area: s.area ?? "", address: s.address, lat: s.lat, lng: s.lng, radiusM: s.radiusM },
    crew: current.crew.map(({ worker: w }) => {
      const inRow = current.presence.find((p) => p.workerId === w.id && p.kind === "CHECK_IN");
      return {
        workerId: w.id,
        name: w.name,
        tradeId: w.tradeId,
        isLead: w.userId === userId,
        checkedIn: !!inRow,
        checkedOut: current.presence.some((p) => p.workerId === w.id && p.kind === "CHECK_OUT"),
        checkedInAt: inRow?.at.toISOString() ?? null,
      };
    }),
    state: dateToDay(current.job.startDate) <= today ? "ready" : "upcoming",
    confirmedAt: current.createdAt.toISOString(),
    postedAt: current.job.createdAt.toISOString(),
  };
}
