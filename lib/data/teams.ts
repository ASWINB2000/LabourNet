import "server-only";
import { db } from "@/lib/db";
import { UserError } from "@/lib/errors";
import { normalizePhone } from "@/lib/auth/phone";
import type { RosterMember, TeamSummary, TradeSlug } from "@/lib/types";
import type { TeamInput, WorkerInput } from "@/lib/validation";
import { showUpRates } from "./showup";

export async function getTeamForUser(userId: string): Promise<TeamSummary | null> {
  const t = await db.team.findUnique({
    where: { leadId: userId },
    include: { lead: { select: { name: true } }, members: { include: { worker: { select: { tradeId: true } } } } },
  });
  if (!t) return null;
  const rates = await showUpRates([t.id]);
  return {
    id: t.id,
    name: t.name,
    lead: t.lead.name ?? "Team lead",
    rating: t.rating,
    ratingCount: t.ratingCount,
    jobsDone: t.jobsDone,
    yearsExp: t.yearsExp,
    baseArea: t.baseArea ?? "Kochi",
    baseLat: t.baseLat,
    baseLng: t.baseLng,
    crewSize: t.crewSize,
    languages: t.languages,
    verified: t.kycStatus === "APPROVED",
    showUpRate: rates.get(t.id) ?? null,
    trades: (t.trades.length ? t.trades : [...new Set(t.members.map((m) => m.worker.tradeId))]) as TradeSlug[],
  };
}

export async function createTeam(userId: string, input: TeamInput): Promise<{ teamId: string }> {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { phone: true } });
  const existing = await db.team.findUnique({ where: { leadId: userId }, select: { id: true } });
  if (existing) throw new UserError("You already have a team.");
  return db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { name: input.leadName } });
    const team = await tx.team.create({
      data: { leadId: userId, name: input.name, baseLat: input.baseLat, baseLng: input.baseLng, baseArea: input.baseArea, crewSize: input.crewSize, trades: input.trades },
    });
    // The lead is the first crew member, so a fresh team can bid and check in straight away.
    const worker = await tx.worker.create({
      data: { userId, name: input.leadName, phone: user.phone, tradeId: input.trades[0] },
    });
    await tx.teamMember.create({ data: { teamId: team.id, workerId: worker.id } });
    return { teamId: team.id };
  });
}

export async function listRoster(userId: string): Promise<RosterMember[]> {
  const team = await db.team.findUnique({ where: { leadId: userId }, select: { id: true } });
  if (!team) return [];
  const members = await db.teamMember.findMany({
    where: { teamId: team.id },
    include: { worker: { include: { faceProfile: { select: { enrolledAt: true } } } } },
    orderBy: { joinedAt: "asc" },
  });
  return members.map(({ worker: w }) => ({
    id: w.id,
    name: w.name,
    phone: w.phone,
    tradeId: w.tradeId as TradeSlug,
    yearsExp: w.yearsExp,
    available: w.available,
    idVerified: w.idVerified,
    athidhiVerified: w.athidhiVerified,
    isLead: w.userId === userId,
    face: w.faceProfile ? "enrolled" : w.faceOptOut ? "opted_out" : "none",
  }));
}

export async function ownMember(userId: string, workerId: string) {
  const team = await db.team.findUnique({ where: { leadId: userId }, select: { id: true } });
  if (!team) throw new UserError("Set up your team first.");
  const member = await db.teamMember.findUnique({
    where: { teamId_workerId: { teamId: team.id, workerId } },
    include: { worker: true },
  });
  if (!member) throw new UserError("That person is not on your team.");
  return { team, member };
}

export async function addWorker(userId: string, input: WorkerInput): Promise<{ workerId: string }> {
  const team = await db.team.findUnique({ where: { leadId: userId }, select: { id: true } });
  if (!team) throw new UserError("Set up your team first.");
  const phone = normalizePhone(input.phone);
  if (!phone) throw new UserError("Enter a valid 10-digit mobile number.");
  const dup = await db.teamMember.findFirst({ where: { teamId: team.id, worker: { phone } }, select: { workerId: true } });
  if (dup) throw new UserError("Someone with this number is already on your team.");
  const worker = await db.worker.create({
    data: { name: input.name, phone, tradeId: input.tradeId, yearsExp: input.yearsExp },
  });
  await db.teamMember.create({ data: { teamId: team.id, workerId: worker.id } });
  return { workerId: worker.id };
}

export async function setWorkerAvailable(userId: string, workerId: string, available: boolean) {
  await ownMember(userId, workerId);
  await db.worker.update({ where: { id: workerId }, data: { available } });
}

export async function removeWorker(userId: string, workerId: string) {
  const { team, member } = await ownMember(userId, workerId);
  if (member.worker.userId === userId) throw new UserError("You cannot remove yourself from your own team.");
  await db.$transaction(async (tx) => {
    await tx.teamMember.delete({ where: { teamId_workerId: { teamId: team.id, workerId } } });
    // Biometric data goes with the membership, even when the worker row stays for attendance history.
    await tx.faceProfile.deleteMany({ where: { workerId } });
    // Drop them from crews of work that has not started; history (presence rows) is kept.
    await tx.engagementWorker.deleteMany({ where: { workerId, engagement: { job: { status: "CONFIRMED" } } } });
    const used = await tx.engagementWorker.count({ where: { workerId } });
    const checked = await tx.presenceCheck.count({ where: { workerId } });
    if (used === 0 && checked === 0 && !member.worker.userId) await tx.worker.delete({ where: { id: workerId } });
  });
}
