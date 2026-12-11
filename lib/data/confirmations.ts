import "server-only";
import { isOnSite, workerDay, type InStatus, type WorkerDay } from "@/lib/attendance/state";
import { db } from "@/lib/db";
import { dateToDay, dayToDate, istDay } from "@/lib/dates";
import { ForbiddenError, UserError } from "@/lib/errors";
import type { TradeSlug } from "@/lib/types";
import { toRow } from "./attendance";
import { fileUrl } from "./mappers";
import { notify } from "./notifications";

export interface PendingApproval {
  checkId: string;
  workerId: string;
  name: string;
  kind: "CHECK_IN" | "SPOT_CHECK" | "CHECK_OUT";
  at: string;
  photoUrl: string | null;
}

export interface SpotCheckSummary {
  id: string;
  slot: number;
  status: "OPEN" | "PASSED" | "FAILED" | "MISSED" | "SKIPPED";
  opensAt: string;
  closesAt: string;
  picked: number;
  passed: number;
}

export interface DayWorker {
  workerId: string;
  name: string;
  tradeId: TradeSlug;
  idVerified: boolean;
  athidhiVerified: boolean;
  inStatus: InStatus;
  inMethod: "face" | "supervisor" | "gps" | null;
  inAt: string | null;
  inScore: number | null;
  outAt: string | null;
  outStatus: InStatus;
  photoUrl: string | null;
  /** Spot checks this worker was picked for: face ok / awaiting approval / approved / rejected / not scanned */
  spots: { spotCheckId: string; result: "face" | "pending" | "approved" | "rejected" | "none" }[];
}

export interface DaySummary {
  date: string;
  assigned: number;
  present: number;
  pending: number;
  workers: DayWorker[];
  pendingApprovals: PendingApproval[];
  spotChecks: SpotCheckSummary[];
  confirmation: { status: "confirmed" | "flagged" | "auto"; note: string | null; at: string } | null;
}

export async function getDaySummary(engagementId: string, day: string): Promise<DaySummary> {
  const date = dayToDate(day);
  const [crew, presence, spots, conf] = await Promise.all([
    db.engagementWorker.findMany({ where: { engagementId }, include: { worker: true }, orderBy: { assignedAt: "asc" } }),
    db.presenceCheck.findMany({ where: { engagementId, date }, orderBy: { at: "asc" } }),
    db.spotCheck.findMany({ where: { engagementId, date }, orderBy: { slot: "asc" } }),
    db.dailyConfirmation.findUnique({ where: { engagementId_date: { engagementId, date } } }),
  ]);
  const rows = presence.map(toRow);
  const workers: DayWorker[] = crew.map(({ worker: w }) => {
    const d: WorkerDay = workerDay(w.id, rows);
    const inRow = presence.find((p) => p.workerId === w.id && p.kind === "CHECK_IN" && p.at.getTime() === d.inAt?.getTime());
    return {
      workerId: w.id,
      name: w.name,
      tradeId: w.tradeId as TradeSlug,
      idVerified: w.idVerified,
      athidhiVerified: w.athidhiVerified,
      inStatus: d.inStatus,
      inMethod: d.inMethod,
      inAt: d.inAt?.toISOString() ?? null,
      inScore: d.inScore,
      outAt: d.outAt?.toISOString() ?? null,
      outStatus: d.outStatus,
      photoUrl: inRow?.photoUrl ? fileUrl(inRow.photoUrl) : null,
      spots: spots
        .filter((s) => s.workerIds.includes(w.id))
        .map((s) => {
          const r = presence.find((p) => p.spotCheckId === s.id && p.workerId === w.id && p.approvalStatus !== "REJECTED") ?? presence.find((p) => p.spotCheckId === s.id && p.workerId === w.id);
          return { spotCheckId: s.id, result: !r ? ("none" as const) : r.method === "face" ? ("face" as const) : r.approvalStatus === "APPROVED" ? ("approved" as const) : r.approvalStatus === "REJECTED" ? ("rejected" as const) : ("pending" as const) };
        }),
    };
  });
  const names = new Map(crew.map((c) => [c.workerId, c.worker.name]));
  return {
    date: day,
    assigned: crew.length,
    present: workers.filter((w) => w.inStatus === "verified").length,
    pending: workers.filter((w) => w.inStatus === "pending").length,
    workers,
    pendingApprovals: presence
      .filter((p) => p.method === "supervisor" && p.approvalStatus === "PENDING")
      .map((p) => ({ checkId: p.id, workerId: p.workerId, name: names.get(p.workerId) ?? "Worker", kind: p.kind, at: p.at.toISOString(), photoUrl: p.photoUrl ? fileUrl(p.photoUrl) : null })),
    spotChecks: spots.map((s) => ({
      id: s.id,
      slot: s.slot,
      status: s.status,
      opensAt: s.opensAt.toISOString(),
      closesAt: s.closesAt.toISOString(),
      picked: s.workerIds.length,
      passed: s.workerIds.filter((w) => presence.some((p) => p.spotCheckId === s.id && p.workerId === w && p.method === "face")).length,
    })),
    confirmation: conf ? { status: conf.status as "confirmed" | "flagged" | "auto", note: conf.note, at: conf.createdAt.toISOString() } : null,
  };
}

export interface HistoryDay {
  date: string;
  present: number;
  assigned: number;
  status: "confirmed" | "flagged" | "auto" | "open";
  note: string | null;
}

/** Days before today with check-ins, newest first, and how each ended (confirmed, flagged, auto or still open). */
export async function listConfirmationHistory(engagementId: string, now = new Date()): Promise<HistoryDay[]> {
  const today = istDay(now);
  const [assigned, days, conf] = await Promise.all([
    db.engagementWorker.count({ where: { engagementId } }),
    db.presenceCheck.findMany({ where: { engagementId, kind: "CHECK_IN", date: { lt: dayToDate(today) } }, select: { workerId: true, kind: true, method: true, at: true, faceScore: true, approvalStatus: true, spotCheckId: true, date: true } }),
    db.dailyConfirmation.findMany({ where: { engagementId } }),
  ]);
  const byDay = new Map<string, typeof days>();
  for (const r of days) byDay.set(dateToDay(r.date), [...(byDay.get(dateToDay(r.date)) ?? []), r]);
  const confBy = new Map(conf.map((c) => [dateToDay(c.date), c]));
  return [...byDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([date, rs]) => {
      const rows = rs.map(toRow);
      const present = new Set(rs.map((r) => r.workerId).filter((w) => workerDay(w, rows).inStatus === "verified")).size;
      const c = confBy.get(date);
      return { date, present, assigned, status: (c?.status as HistoryDay["status"]) ?? "open", note: c?.note ?? null };
    });
}

/** The builder confirms or flags a day. A day auto-confirmed after 24 h can still be flagged by the builder. */
export async function decideDay(userId: string, jobId: string, day: string, status: "confirmed" | "flagged", note: string | undefined, now = new Date()): Promise<void> {
  const job = await db.job.findFirst({
    where: { id: jobId, company: { ownerId: userId } },
    include: { engagement: { include: { team: { select: { leadId: true, name: true } } } } },
  });
  if (!job?.engagement) throw new ForbiddenError("You can only confirm attendance on your own jobs.");
  if (day > istDay(now)) throw new UserError("You can confirm a day once it has started.");
  const date = dayToDate(day);
  const checks = await db.presenceCheck.count({ where: { engagementId: job.engagement.id, date, kind: "CHECK_IN" } });
  if (checks === 0) throw new UserError("Nobody checked in that day, so there is nothing to confirm.");
  const text = note?.trim() || null;
  if (status === "flagged" && (!text || text.length < 3)) throw new UserError("Tell the team what looks wrong.");
  const existing = await db.dailyConfirmation.findUnique({ where: { engagementId_date: { engagementId: job.engagement.id, date } } });
  if (existing && existing.status !== "auto") throw new UserError(`This day was already ${existing.status === "flagged" ? "flagged" : "confirmed"}.`);
  await db.dailyConfirmation.upsert({
    where: { engagementId_date: { engagementId: job.engagement.id, date } },
    create: { engagementId: job.engagement.id, date, confirmedById: userId, status, note: text },
    update: { confirmedById: userId, status, note: text, createdAt: now },
  });
  if (status === "flagged" && job.engagement.team) {
    await notify(db, {
      userId: job.engagement.team.leadId,
      type: "DAY_FLAGGED",
      title: "The builder flagged a day's attendance",
      body: `${job.title}: ${text}`,
      href: "/c/today",
    });
  }
}

export { isOnSite };
