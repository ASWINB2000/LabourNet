import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { haversineKm } from "@/lib/geo/distance";
import { ForbiddenError, UserError } from "@/lib/errors";
import { headlineRate, paiseToRupees, rupeesToPaise, timeAgo } from "@/lib/job-utils";
import type { Bid, BidStatus, CrewMember, Job, MyBid, Review, TradeSlug } from "@/lib/types";
import type { BidInput } from "@/lib/validation";
import { jobInclude, toJob, type Client } from "./mappers";
import { notify } from "./notifications";
import { haversineKmSql } from "./feed";
import { showUpRates } from "./showup";

/** 0..100 ranking score for the "Match" sort: rating, closeness, price against the posted rate, and show-up rate. */
export function matchScore(p: { rating: number; distanceKm: number; rate: number; postedRate: number; showUpRate: number | null }): number {
  const rating = Math.min(1, Math.max(0, p.rating / 5));
  const dist = Math.max(0, 1 - p.distanceKm / 25);
  const price = p.rate <= p.postedRate ? 1 : Math.max(0, 1 - ((p.rate - p.postedRate) / p.postedRate) * 2);
  const show = p.showUpRate ?? 0.8;
  return Math.round(100 * (0.35 * rating + 0.25 * dist + 0.25 * price + 0.15 * show));
}

async function leadTeam(userId: string) {
  const team = await db.team.findUnique({ where: { leadId: userId } });
  if (!team) throw new ForbiddenError("Set up your team first.");
  return team;
}

/** A team applies at the posted rate or offers its own. One live bid per team and job; a pending bid can be revised. */
export async function submitBid(userId: string, input: BidInput): Promise<{ bidId: string; revised: boolean }> {
  const team = await leadTeam(userId);
  return db.$transaction(async (tx) => {
    const job = await tx.job.findUnique({ where: { id: input.jobId }, include: { company: true, requirements: true } });
    if (!job || !["OPEN", "BIDDING"].includes(job.status)) throw new UserError("This job is no longer taking bids.");
    if (job.invitedTeamId && job.invitedTeamId !== team.id) throw new ForbiddenError("This job is a direct invitation to another team.");
    const existing = await tx.bid.findUnique({ where: { jobId_teamId: { jobId: job.id, teamId: team.id } } });
    if (existing && existing.status !== "PENDING" && existing.status !== "WITHDRAWN") {
      throw new UserError(existing.status === "ACCEPTED" ? "Your bid was already accepted." : "Your bid on this job was not selected.");
    }
    const data = { kind: input.kind, amount: rupeesToPaise(input.rate), crewSize: input.crewSize, note: input.note || null };
    const bid = existing
      ? await tx.bid.update({ where: { id: existing.id }, data: { ...data, status: "PENDING" } })
      : await tx.bid.create({ data: { ...data, jobId: job.id, teamId: team.id } });
    if (job.status === "OPEN") await tx.job.update({ where: { id: job.id }, data: { status: "BIDDING" } });
    if (!existing) {
      await notify(tx, {
        userId: job.company.ownerId,
        type: "BID_RECEIVED",
        title: `New bid on ${job.title}`,
        body: `${team.name} ${input.kind === "OFFER" ? "offered" : "applied at"} ₹${input.rate.toLocaleString("en-IN")}/day for ${input.crewSize} ${input.crewSize === 1 ? "worker" : "workers"}.`,
        href: `/b/jobs/${job.id}/bids`,
      });
    }
    return { bidId: bid.id, revised: !!existing };
  });
}

const teamBidInclude = {
  team: {
    include: {
      lead: { select: { id: true, name: true } },
      members: { include: { worker: true }, orderBy: { joinedAt: "asc" } },
    },
  },
} as const;

/** Bids on one job for its owner, each with the team profile data the bid card and sheet need. */
export interface JobBids {
  job: Job;
  bids: Bid[];
  acceptedBidId: string | null;
  /** Teams based within 15 km of the site: who was notified */
  teamsNearby: number;
}

export async function getJobBids(userId: string, jobId: string, now = new Date()): Promise<JobBids | null> {
  const company = await db.company.findFirst({ where: { ownerId: userId }, select: { id: true } });
  if (!company) return null;
  const jobRow = await db.job.findFirst({ where: { id: jobId, companyId: company.id }, include: jobInclude });
  if (!jobRow) return null;
  const job = toJob(jobRow, { now });
  const rows = await db.bid.findMany({
    where: { jobId, status: { not: "WITHDRAWN" } },
    include: teamBidInclude,
    orderBy: { createdAt: "desc" },
  });
  const teams = rows.filter((r) => r.team).map((r) => r.team!);
  const rates = await showUpRates(teams.map((t) => t.id), now);
  const ratings = await db.rating.findMany({
    where: { toUserId: { in: teams.map((t) => t.leadId) }, comment: { not: null } },
    include: { from: { select: { name: true, companies: { select: { name: true }, take: 1 } } } },
    orderBy: { createdAt: "desc" },
  });
  const reviewsByLead = new Map<string, Review[]>();
  for (const r of ratings) {
    const list = reviewsByLead.get(r.toUserId) ?? [];
    if (list.length < 3) {
      list.push({
        author: r.from.name ?? "Builder",
        company: r.from.companies[0]?.name ?? "",
        stars: r.stars,
        text: r.comment ?? "",
        when: r.createdAt.toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "Asia/Kolkata" }),
      });
    }
    reviewsByLead.set(r.toUserId, list);
  }
  const posted = headlineRate(job);

  const bids: Bid[] = rows.flatMap((b) => {
    const t = b.team;
    if (!t) return [];
    const distanceKm = Math.round(haversineKm({ lat: t.baseLat, lng: t.baseLng }, job.site) * 10) / 10;
    const rate = paiseToRupees(b.amount);
    const showUpRate = rates.get(t.id) ?? null;
    const crew: CrewMember[] = t.members.map(({ worker: w }) => ({
      id: w.id,
      name: w.name,
      tradeId: w.tradeId as TradeSlug,
      years: w.yearsExp ?? 0,
      idVerified: w.idVerified,
      athidhiVerified: w.athidhiVerified,
    }));
    return [
      {
        id: b.id,
        jobId: b.jobId,
        teamId: t.id,
        status: b.status as BidStatus,
        kind: b.kind,
        showUpRate,
        createdAgo: timeAgo(b.createdAt, now),
        teamName: t.name,
        lead: t.lead.name ?? "Team lead",
        verified: t.kycStatus === "APPROVED",
        rating: t.rating,
        reviewCount: t.ratingCount,
        jobsDone: t.jobsDone,
        yearsExp: t.yearsExp,
        distanceKm,
        rate,
        crewSize: b.crewSize,
        match: matchScore({ rating: t.rating, distanceKm, rate, postedRate: posted, showUpRate }),
        note: b.note ?? "",
        base: t.baseArea ?? "Kochi",
        languages: t.languages,
        crew,
        reviews: reviewsByLead.get(t.leadId) ?? [],
      },
    ];
  });
  const near = await db.$queryRaw<{ n: number }[]>(Prisma.sql`
    SELECT COUNT(*)::int AS n FROM "Team" t
    WHERE ${haversineKmSql(Prisma.sql`${job.site.lat}::float8`, Prisma.sql`${job.site.lng}::float8`, Prisma.sql`t."baseLat"`, Prisma.sql`t."baseLng"`)} <= 15`);
  return { job, bids, acceptedBidId: rows.find((r) => r.status === "ACCEPTED")?.id ?? null, teamsNearby: near[0]?.n ?? 0 };
}

/**
 * Picks who goes on site: available roster members, trades the job needs first, the lead first among equals,
 * up to the bid's crew size. Falls back to the whole roster when everyone is marked unavailable.
 */
export async function assignCrew(tx: Client, teamId: string, neededTrades: string[], crewSize: number): Promise<string[]> {
  const members = await tx.teamMember.findMany({ where: { teamId }, include: { worker: true, team: { select: { leadId: true } } }, orderBy: { joinedAt: "asc" } });
  const rank = (m: (typeof members)[number]) => (neededTrades.includes(m.worker.tradeId) ? 0 : 2) + (m.worker.userId === m.team.leadId ? 0 : 1);
  const pool = members.some((m) => m.worker.available) ? members.filter((m) => m.worker.available) : members;
  return [...pool].sort((a, b) => rank(a) - rank(b)).slice(0, crewSize).map((m) => m.workerId);
}

/** Accepts one bid atomically: others rejected, job confirmed, engagement and crew created, teams notified. */
export async function acceptBid(userId: string, bidId: string): Promise<{ engagementId: string; jobId: string }> {
  const company = await db.company.findFirst({ where: { ownerId: userId }, select: { id: true, name: true } });
  if (!company) throw new ForbiddenError("Only builders can accept bids.");
  return db.$transaction(async (tx) => {
    const bid = await tx.bid.findUnique({ where: { id: bidId }, include: { job: { include: { requirements: true } }, team: true } });
    if (!bid || bid.job.companyId !== company.id) throw new ForbiddenError("You can only accept bids on your own jobs.");
    if (!bid.team) throw new UserError("This bid has no team.");

    // Compare-and-set: of two simultaneous accepts, exactly one flips PENDING -> ACCEPTED.
    const won = await tx.bid.updateMany({ where: { id: bidId, status: "PENDING" }, data: { status: "ACCEPTED" } });
    if (won.count === 0) throw new UserError("This bid was already decided.");
    // The job can be confirmed once. A second accept on another bid waits on this row, then finds it CONFIRMED.
    const confirmed = await tx.job.updateMany({ where: { id: bid.jobId, status: { in: ["OPEN", "BIDDING"] } }, data: { status: "CONFIRMED" } });
    if (confirmed.count === 0) throw new UserError("This job already has a team.");

    const others = await tx.bid.findMany({ where: { jobId: bid.jobId, id: { not: bidId }, status: "PENDING" }, include: { team: true } });
    await tx.bid.updateMany({ where: { jobId: bid.jobId, id: { not: bidId }, status: "PENDING" }, data: { status: "REJECTED" } });

    const crewIds = await assignCrew(tx, bid.team.id, bid.job.requirements.map((r) => r.tradeId), bid.crewSize);
    const engagement = await tx.engagement.create({
      data: {
        jobId: bid.jobId,
        teamId: bid.team.id,
        agreedAmount: bid.amount,
        crewSize: crewIds.length || bid.crewSize,
        crew: { create: crewIds.map((workerId) => ({ workerId })) },
      },
    });

    await notify(tx, {
      userId: bid.team.leadId,
      type: "BID_ACCEPTED",
      title: "Your bid was accepted",
      body: `${company.name} confirmed you for ${bid.job.title} at ₹${paiseToRupees(bid.amount).toLocaleString("en-IN")}/day.`,
      href: "/c/today",
    });
    for (const o of others) {
      if (!o.team) continue;
      await notify(tx, {
        userId: o.team.leadId,
        type: "BID_REJECTED",
        title: "Bid not selected",
        body: `${company.name} chose another team for ${bid.job.title}.`,
        href: "/c/bids",
      });
    }
    return { engagementId: engagement.id, jobId: bid.jobId };
  });
}

/** The contractor's own bids with the job each one is for. */
export async function listMyBids(userId: string, now = new Date()): Promise<MyBid[]> {
  const team = await db.team.findUnique({ where: { leadId: userId }, select: { id: true } });
  if (!team) return [];
  const rows = await db.bid.findMany({
    where: { teamId: team.id, status: { not: "WITHDRAWN" } },
    include: { job: { include: { ...jobInclude, engagement: { select: { id: true } } } } },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((b) => ({
    id: b.id,
    status: b.status as BidStatus,
    kind: b.kind,
    rate: paiseToRupees(b.amount),
    crewSize: b.crewSize,
    note: b.note,
    createdAgo: timeAgo(b.createdAt, now),
    job: toJob(b.job, { now }),
    engagementId: b.status === "ACCEPTED" ? b.job.engagement?.id : undefined,
  }));
}

export async function withdrawBid(userId: string, bidId: string) {
  const team = await leadTeam(userId);
  const res = await db.bid.updateMany({ where: { id: bidId, teamId: team.id, status: "PENDING" }, data: { status: "WITHDRAWN" } });
  if (res.count === 0) throw new UserError("This bid can no longer be withdrawn.");
}


export interface RecentBid {
  id: string;
  jobId: string;
  jobTitle: string;
  teamName: string;
  rating: number;
  verified: boolean;
  rate: number;
  crewSize: number;
  ago: string;
}

/** Newest pending bids across the builder's own jobs (home screen). */
export async function listRecentBids(userId: string, limit = 3, now = new Date()): Promise<RecentBid[]> {
  const company = await db.company.findFirst({ where: { ownerId: userId }, select: { id: true } });
  if (!company) return [];
  const rows = await db.bid.findMany({
    where: { status: "PENDING", job: { companyId: company.id, status: { in: ["OPEN", "BIDDING"] } } },
    include: { team: true, job: { select: { title: true } } },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return rows.flatMap((b) =>
    b.team
      ? [{ id: b.id, jobId: b.jobId, jobTitle: b.job.title, teamName: b.team.name, rating: b.team.rating, verified: b.team.kycStatus === "APPROVED", rate: paiseToRupees(b.amount), crewSize: b.crewSize, ago: timeAgo(b.createdAt, now) }]
      : [],
  );
}
