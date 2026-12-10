import "server-only";
import { db } from "@/lib/db";
import { addDays, dateToDay, dayToDate, daysInclusive, istDay } from "@/lib/dates";
import { ForbiddenError, UserError } from "@/lib/errors";
import { paiseToRupees, rupeesToPaise } from "@/lib/job-utils";
import { tradeById } from "@/lib/trades";
import type { AttendanceWorker, Job, JobEngagementView, TradeSlug } from "@/lib/types";
import type { JobInput } from "@/lib/validation";
import { jobInclude, toJob, fileUrl, type Client, type JobRow } from "./mappers";
import { notify } from "./notifications";
import { showUpRates } from "./showup";
import { syncEngagement } from "./attendance";
import { getDaySummary, listConfirmationHistory, type DaySummary, type HistoryDay } from "./confirmations";
import { getNoShowState, type NoShowState } from "./replacement";

async function companyIdFor(userId: string): Promise<string> {
  const c = await db.company.findFirst({ where: { ownerId: userId }, select: { id: true } });
  if (!c) throw new ForbiddenError("Set up your company first.");
  return c.id;
}

function defaultTitle(input: JobInput, siteName: string): string {
  const names = input.requirements.map((r) => tradeById(r.tradeId as TradeSlug).nameEn);
  const list = names.length > 2 ? `${names.slice(0, 2).join(", ")} and more` : names.join(" and ");
  return `${list} work, ${siteName}`;
}

export interface NewJobAttachment {
  key: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
}

/** Creates an OPEN job for the builder's own site. Rates arrive as whole rupees and are stored as paise. */
export async function createJob(userId: string, input: JobInput, opts: { parentJobId?: string } = {}): Promise<{ jobId: string }> {
  const companyId = await companyIdFor(userId);
  const site = await db.site.findFirst({ where: { id: input.siteId, companyId } });
  if (!site) throw new ForbiddenError("That site is not one of yours.");
  if (input.invitedTeamId) {
    const team = await db.team.findUnique({ where: { id: input.invitedTeamId }, select: { id: true } });
    if (!team) throw new UserError("That team no longer exists.");
  }
  return db.$transaction(async (tx) => {
    const job = await tx.job.create({
      data: {
        companyId,
        siteId: site.id,
        title: input.title ?? defaultTitle(input, site.name),
        description: input.notes || null,
        startDate: dayToDate(input.startDate),
        endDate: dayToDate(input.endDate),
        hoursPerDay: input.hoursPerDay,
        payModel: input.payModel,
        status: "OPEN",
        foodProvided: input.food,
        stayProvided: input.stay,
        toolsProvided: input.tools,
        invitedTeamId: input.invitedTeamId,
        shiftStart: input.shiftStart ?? "08:00",
        shiftEnd: input.shiftEnd ?? "17:00",
        parentJobId: opts.parentJobId,
        requirements: {
          create: input.requirements.map((r) => ({ tradeId: r.tradeId, headcount: r.headcount, rate: rupeesToPaise(r.rate) })),
        },
      },
    });
    if (input.invitedTeamId) await notifyInvite(tx, job.id, job.title, input.invitedTeamId, companyId);
    return { jobId: job.id };
  });
}

async function notifyInvite(tx: Client, jobId: string, title: string, teamId: string, companyId: string) {
  const [team, company] = await Promise.all([
    tx.team.findUnique({ where: { id: teamId }, select: { leadId: true } }),
    tx.company.findUnique({ where: { id: companyId }, select: { name: true } }),
  ]);
  if (!team) return;
  await notify(tx, {
    userId: team.leadId,
    type: "JOB_INVITED",
    title: `${company?.name ?? "A builder"} invited you`,
    body: `${title}. They want to rebook your team.`,
    href: `/c?job=${jobId}`,
  });
}

export async function addJobAttachments(userId: string, jobId: string, files: NewJobAttachment[]) {
  const companyId = await companyIdFor(userId);
  const job = await db.job.findFirst({ where: { id: jobId, companyId }, select: { id: true } });
  if (!job) throw new ForbiddenError();
  await db.jobAttachment.createMany({
    data: files.map((f) => ({ jobId, key: f.key, filename: f.filename, mimeType: f.mimeType, sizeBytes: f.sizeBytes })),
  });
}


/** Today's presence summary and elapsed-time progress for in-progress jobs. */
async function decorate(rows: JobRow[], now = new Date()): Promise<Job[]> {
  const today = istDay(now);
  const live = rows.filter((r) => r.status === "IN_PROGRESS" || r.status === "CONFIRMED");
  const engagements = live.length
    ? await db.engagement.findMany({
        where: { jobId: { in: live.map((r) => r.id) } },
        select: { id: true, jobId: true, _count: { select: { crew: true } } },
      })
    : [];
  const presentRows = engagements.length
    ? await db.presenceCheck.groupBy({
        by: ["engagementId"],
        where: { engagementId: { in: engagements.map((e) => e.id) }, kind: "CHECK_IN", date: dayToDate(today) },
        _count: { workerId: true },
      })
    : [];
  const present = new Map(presentRows.map((p) => [p.engagementId, p._count.workerId]));
  const byJob = new Map(engagements.map((e) => [e.jobId, e]));

  return rows.map((r) => {
    const eng = byJob.get(r.id);
    const start = dateToDay(r.startDate);
    const end = dateToDay(r.endDate);
    const total = daysInclusive(start, end);
    const done = Math.min(total, daysInclusive(start, today));
    const started = start <= today;
    return toJob(r, {
      now,
      attendance: eng && r.status === "IN_PROGRESS" ? { present: present.get(eng.id) ?? 0, total: eng._count.crew } : undefined,
      progress: r.status === "IN_PROGRESS" && started ? done / total : undefined,
    });
  });
}

/** All of the builder's jobs, newest first. Always scoped to their own company. */
export async function listBuilderJobs(userId: string, now = new Date()): Promise<Job[]> {
  const companyId = await companyIdFor(userId);
  const rows = await db.job.findMany({ where: { companyId }, include: jobInclude, orderBy: { createdAt: "desc" } });
  return decorate(rows, now);
}

export interface BuilderAttendance {
  day: DaySummary;
  history: HistoryDay[];
  noShow: NoShowState | null;
  shift: { start: string; end: string };
}

export interface BuilderJobDetail {
  job: Job;
  attendance: BuilderAttendance | null;
  /** The job this one replaces (no-show cover) and the replacement jobs posted from this one */
  parentJob: { id: string; title: string } | null;
  replacements: { id: string; title: string }[];
  engagement: JobEngagementView | null;
  events: { posted: string; confirmed: string | null; started: string | null; completed: string | null };
}

/** One job, only if it belongs to the builder's company (null otherwise, so pages return 404). */
export async function getBuilderJob(userId: string, jobId: string, now = new Date()): Promise<BuilderJobDetail | null> {
  const company = await db.company.findFirst({ where: { ownerId: userId }, select: { id: true } });
  if (!company) return null;
  const row = await db.job.findFirst({ where: { id: jobId, companyId: company.id }, include: jobInclude });
  if (!row) return null;
  const [job] = await decorate([row], now);
  const links = await db.job.findUnique({
    where: { id: jobId },
    select: { shiftStart: true, shiftEnd: true, parentJob: { select: { id: true, title: true } }, replacements: { select: { id: true, title: true }, orderBy: { createdAt: "asc" } } },
  });
  const parentJob = links?.parentJob ?? null;
  const replacements = links?.replacements ?? [];

  const eng = await db.engagement.findUnique({
    where: { jobId },
    include: {
      team: { include: { lead: { select: { name: true } } } },
      crew: { include: { worker: true }, orderBy: { assignedAt: "asc" } },
    },
  });
  if (!eng || !eng.team) {
    return { job, attendance: null, parentJob, replacements, engagement: null, events: { posted: row.createdAt.toISOString(), confirmed: null, started: null, completed: null } };
  }

  const today = istDay(now);
  // Lazy evaluation of the time-driven parts: spot checks, the no-show alert, 24 h auto-confirmation.
  await syncEngagement(eng.id, now);
  const [day, history, noShow] = await Promise.all([getDaySummary(eng.id, today), listConfirmationHistory(eng.id, now), getNoShowState(eng.id, now)]);
  const presence = await db.presenceCheck.findMany({
    where: { engagementId: eng.id, date: dayToDate(today) },
    orderBy: { at: "asc" },
  });
  const rates = await showUpRates([eng.team.id], now);
  const first = await db.presenceCheck.findFirst({ where: { engagementId: eng.id, kind: "CHECK_IN" }, orderBy: { at: "asc" }, select: { at: true } });

  const crew: AttendanceWorker[] = eng.crew.map(({ worker: w }) => {
    const mine = presence.filter((p) => p.workerId === w.id);
    const inRow = mine.find((p) => p.kind === "CHECK_IN" && p.approvalStatus !== "REJECTED");
    const outRow = mine.find((p) => p.kind === "CHECK_OUT");
    return {
      workerId: w.id,
      name: w.name,
      tradeId: w.tradeId as TradeSlug,
      checkedInAt: inRow?.at.toISOString() ?? null,
      checkedOutAt: outRow?.at.toISOString() ?? null,
      insideGeofence: inRow?.insideGeofence ?? null,
      accuracyM: inRow?.accuracyM ?? null,
      photoUrl: inRow?.photoUrl ? fileUrl(inRow.photoUrl) : null,
      idVerified: w.idVerified,
      athidhiVerified: w.athidhiVerified,
    };
  });

  return {
    job,
    attendance: { day, history, noShow, shift: { start: links?.shiftStart ?? "08:00", end: links?.shiftEnd ?? "17:00" } },
    parentJob,
    replacements,
    engagement: {
      id: eng.id,
      team: {
        id: eng.team.id,
        name: eng.team.name,
        lead: eng.team.lead.name ?? "Team lead",
        rating: eng.team.rating,
        jobsDone: eng.team.jobsDone,
        showUpRate: rates.get(eng.team.id) ?? null,
      },
      rate: paiseToRupees(eng.agreedAmount),
      crewSize: eng.crewSize,
      crew,
      today: { present: day.present, total: crew.length },
      confirmedAt: eng.createdAt.toISOString(),
      completedAt: eng.completedAt?.toISOString() ?? null,
    },
    events: {
      posted: row.createdAt.toISOString(),
      confirmed: eng.createdAt.toISOString(),
      started: first?.at.toISOString() ?? null,
      completed: eng.completedAt?.toISOString() ?? null,
    },
  };
}

export async function completeJob(userId: string, jobId: string, now = new Date()): Promise<void> {
  const company = await db.company.findFirst({ where: { ownerId: userId }, select: { id: true, name: true } });
  if (!company) throw new ForbiddenError();
  await db.$transaction(async (tx) => {
    const job = await tx.job.findFirst({ where: { id: jobId, companyId: company.id }, include: { engagement: { include: { team: true } } } });
    if (!job) throw new ForbiddenError();
    if (!job.engagement || !job.engagement.team) throw new UserError("Accept a team's bid before completing this job.");
    // Only one winner: a second tap (or a second tab) finds the job already completed.
    const moved = await tx.job.updateMany({ where: { id: jobId, status: { in: ["CONFIRMED", "IN_PROGRESS"] } }, data: { status: "COMPLETED" } });
    if (moved.count === 0) throw new UserError("This job is already completed.");
    await tx.engagement.update({ where: { id: job.engagement.id }, data: { completedAt: now } });
    await tx.team.update({ where: { id: job.engagement.team.id }, data: { jobsDone: { increment: 1 } } });
    await notify(tx, {
      userId: job.engagement.team.leadId,
      type: "JOB_COMPLETED",
      title: `${company.name} marked the job completed`,
      body: job.title,
      href: "/c/bids",
    });
  });
}

/** "Rebook this team": copies a completed job into a new OPEN job that invites the same team first. */
export async function rebookTeam(userId: string, jobId: string, now = new Date()): Promise<{ jobId: string; teamName: string }> {
  const companyId = await companyIdFor(userId);
  const old = await db.job.findFirst({
    where: { id: jobId, companyId },
    include: { requirements: true, engagement: { include: { team: true } } },
  });
  if (!old) throw new ForbiddenError();
  if (old.status !== "COMPLETED" || !old.engagement?.team) throw new UserError("You can rebook a team once the job is completed.");
  const team = old.engagement.team;
  const length = daysInclusive(dateToDay(old.startDate), dateToDay(old.endDate));
  const start = addDays(istDay(now), 1);
  const created = await createJob(userId, {
    siteId: old.siteId,
    title: old.title.startsWith("Rebook:") ? old.title : `Rebook: ${old.title}`,
    notes: old.description ?? undefined,
    startDate: start,
    endDate: addDays(start, length - 1),
    hoursPerDay: old.hoursPerDay,
    payModel: old.payModel,
    food: old.foodProvided,
    stay: old.stayProvided,
    tools: old.toolsProvided,
    requirements: old.requirements.map((r) => ({ tradeId: r.tradeId, headcount: r.headcount, rate: paiseToRupees(r.rate) })),
    invitedTeamId: team.id,
  });
  return { jobId: created.jobId, teamName: team.name };
}
