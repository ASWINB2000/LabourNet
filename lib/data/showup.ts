import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { addDays, dateToDay, dayToDate, daysInclusive, istDay } from "@/lib/dates";
import { db } from "@/lib/db";

export const SHOWUP_WINDOW_DAYS = 90;

export interface EngagementSpan {
  /** Job start/end as "YYYY-MM-DD" */
  startDate: string;
  endDate: string;
  crewCount: number;
}

/**
 * Worker-days the team was expected to deliver: for every engagement, the assigned crew size times the
 * days of the job that have already passed (up to yesterday) inside the 90-day window.
 */
export function assignedWorkerDays(spans: EngagementSpan[], today: string): number {
  const from = addDays(today, -(SHOWUP_WINDOW_DAYS - 1));
  const to = addDays(today, -1);
  let total = 0;
  for (const s of spans) {
    const a = s.startDate > from ? s.startDate : from;
    const b = s.endDate < to ? s.endDate : to;
    if (b < a) continue;
    total += s.crewCount * daysInclusive(a, b);
  }
  return total;
}

/** Share of assigned worker-days that were checked in, 0..1, or null when there is no history yet. */
export function computeShowUpRate(assigned: number, checkedIn: number): number | null {
  if (assigned <= 0) return null;
  return Math.min(1, Math.max(0, checkedIn / assigned));
}

/** Show-up rate (checked-in worker-days / assigned worker-days, last 90 days) for each team. */
export async function showUpRates(teamIds: string[], now = new Date()): Promise<Map<string, number | null>> {
  const out = new Map<string, number | null>(teamIds.map((id) => [id, null]));
  if (teamIds.length === 0) return out;
  const today = istDay(now);
  const from = addDays(today, -(SHOWUP_WINDOW_DAYS - 1));
  const to = addDays(today, -1);

  const engagements = await db.engagement.findMany({
    where: {
      teamId: { in: teamIds },
      job: { status: { in: ["IN_PROGRESS", "COMPLETED", "CONFIRMED"] }, endDate: { gte: dayToDate(from) }, startDate: { lte: dayToDate(to) } },
    },
    select: { teamId: true, job: { select: { startDate: true, endDate: true } }, _count: { select: { crew: true } } },
  });
  const spans = new Map<string, EngagementSpan[]>();
  for (const e of engagements) {
    const list = spans.get(e.teamId!) ?? [];
    list.push({ startDate: dateToDay(e.job.startDate), endDate: dateToDay(e.job.endDate), crewCount: e._count.crew });
    spans.set(e.teamId!, list);
  }

  const rows = await db.$queryRaw<{ team_id: string; n: number }[]>(Prisma.sql`
    SELECT e."teamId" AS team_id, COUNT(*)::int AS n
    FROM (
      SELECT DISTINCT p."engagementId", p."workerId", p."date"
      FROM "PresenceCheck" p
      WHERE p."kind" = 'CHECK_IN' AND p."insideGeofence" = true
        AND p."date" >= ${dayToDate(from)} AND p."date" <= ${dayToDate(to)}
    ) d
    JOIN "Engagement" e ON e."id" = d."engagementId"
    WHERE e."teamId" IN (${Prisma.join(teamIds)})
    GROUP BY e."teamId"`);
  const checked = new Map(rows.map((r) => [r.team_id, r.n]));

  for (const id of teamIds) {
    out.set(id, computeShowUpRate(assignedWorkerDays(spans.get(id) ?? [], today), checked.get(id) ?? 0));
  }
  return out;
}
