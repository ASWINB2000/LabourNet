import "server-only";
import { workerDay } from "@/lib/attendance/state";
import { db } from "@/lib/db";
import { dateToDay, dayToDate, istDay } from "@/lib/dates";
import { ForbiddenError, UserError } from "@/lib/errors";
import { paiseToRupees } from "@/lib/job-utils";
import { tradeById } from "@/lib/trades";
import type { TradeSlug } from "@/lib/types";
import { nearbyTeamLeads, syncNoShow, toRow, ACTIVE, inJobDays } from "./attendance";
import { createJob } from "./jobs";
import { notify } from "./notifications";

export interface NoShowState {
  alertAt: string;
  assigned: number;
  /** People still not checked in right now (the alert's count can be higher if some arrived later) */
  missing: number;
  missingByTrade: { tradeId: TradeSlug; count: number }[];
  replacement: { jobId: string; title: string } | null;
}

/** Today's no-show alert for the builder's job, with the live number still missing. Null when there is none. */
export async function getNoShowState(engagementId: string, now = new Date()): Promise<NoShowState | null> {
  const date = dayToDate(istDay(now));
  const alert = await db.noShowAlert.findUnique({ where: { engagementId_date: { engagementId, date } } });
  if (!alert) return null;
  const [crew, presence] = await Promise.all([
    db.engagementWorker.findMany({ where: { engagementId }, include: { worker: { select: { id: true, tradeId: true } } } }),
    db.presenceCheck.findMany({ where: { engagementId, date, kind: "CHECK_IN" }, select: { workerId: true, kind: true, method: true, at: true, faceScore: true, approvalStatus: true, spotCheckId: true } }),
  ]);
  const rows = presence.map(toRow);
  const missingWorkers = crew.filter((c) => {
    const s = workerDay(c.workerId, rows).inStatus;
    return s !== "verified" && s !== "pending";
  });
  const byTrade = new Map<string, number>();
  for (const m of missingWorkers) byTrade.set(m.worker.tradeId, (byTrade.get(m.worker.tradeId) ?? 0) + 1);
  const replacement = alert.replacementJobId ? await db.job.findUnique({ where: { id: alert.replacementJobId }, select: { id: true, title: true } }) : null;
  return {
    alertAt: alert.createdAt.toISOString(),
    assigned: crew.length,
    missing: missingWorkers.length,
    missingByTrade: [...byTrade.entries()].map(([tradeId, count]) => ({ tradeId: tradeId as TradeSlug, count })),
    replacement: replacement ? { jobId: replacement.id, title: replacement.title } : null,
  };
}

/**
 * "Request replacement": posts a new OPEN job for the missing headcount and trades (same site, same rate,
 * starting today), linked to the original through `parentJobId`, and tells nearby teams other than the current one.
 * Once per engagement per day.
 */
export async function requestReplacement(userId: string, jobId: string, now = new Date()): Promise<{ jobId: string; invited: number }> {
  const job = await db.job.findFirst({
    where: { id: jobId, company: { ownerId: userId } },
    include: { site: true, requirements: true, engagement: { include: { team: true } } },
  });
  if (!job) throw new ForbiddenError("That job is not yours.");
  const eng = job.engagement;
  if (!eng?.team || !ACTIVE.includes(job.status as (typeof ACTIVE)[number])) throw new UserError("Replacements are for jobs that have a team and are under way.");
  const today = istDay(now);
  if (!inJobDays(job, today)) throw new UserError("This job is not running today.");
  await syncNoShow(eng.id, now);
  const state = await getNoShowState(eng.id, now);
  if (!state) throw new UserError("Nobody is missing yet. The alert comes 30 minutes after the shift starts.");
  if (state.replacement) throw new UserError("You already asked for a replacement today.");
  if (state.missing === 0) throw new UserError("Everyone has arrived, so no replacement is needed.");

  const rateFor = (tradeId: string) => {
    const r = job.requirements.find((q) => q.tradeId === tradeId) ?? job.requirements[0];
    return paiseToRupees(r?.rate ?? eng.agreedAmount);
  };
  const names = state.missingByTrade.map((m) => `${m.count} ${tradeById(m.tradeId).nameEn}`).join(", ");
  const { jobId: newId } = await createJob(
    userId,
    {
      siteId: job.siteId,
      title: `Replacement: ${names}, ${job.site.name}`,
      notes: `Covering for ${state.missing} workers who did not arrive for "${job.title}".`,
      startDate: today,
      endDate: dateToDay(job.endDate) < today ? today : dateToDay(job.endDate),
      hoursPerDay: job.hoursPerDay,
      payModel: job.payModel,
      food: job.foodProvided,
      stay: job.stayProvided,
      tools: job.toolsProvided,
      shiftStart: job.shiftStart,
      shiftEnd: job.shiftEnd,
      requirements: state.missingByTrade.map((m) => ({ tradeId: m.tradeId, headcount: m.count, rate: rateFor(m.tradeId) })),
    },
    { parentJobId: job.id },
  );
  await db.noShowAlert.update({ where: { engagementId_date: { engagementId: eng.id, date: dayToDate(today) } }, data: { replacementJobId: newId } });
  const company = await db.company.findFirst({ where: { ownerId: userId }, select: { name: true } });
  const teams = await nearbyTeamLeads(job.site.lat, job.site.lng, eng.teamId);
  for (const t of teams) {
    await notify(db, {
      userId: t.leadId,
      type: "JOB_INVITED",
      title: `${company?.name ?? "A builder"} needs workers today`,
      body: `${names} at ${job.site.name}, starting today.`,
      href: `/c?job=${newId}`,
    });
  }
  return { jobId: newId, invited: teams.length };
}
