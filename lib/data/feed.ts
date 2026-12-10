import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { dayToDate, istDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { ForbiddenError } from "@/lib/errors";
import { paiseToRupees, rupeesToPaise } from "@/lib/job-utils";
import type { BidStatus, FeedFilters, FeedPage } from "@/lib/types";
import { jobInclude, toJob } from "./mappers";

export const FEED_PAGE_SIZE = 20;

/** Great-circle distance in km between two lat/lng pairs, as SQL (portable: no PostGIS). */
export const haversineKmSql = (lat: Prisma.Sql, lng: Prisma.Sql, otherLat: Prisma.Sql, otherLng: Prisma.Sql) =>
  Prisma.sql`(2 * 6371.0088 * asin(sqrt(least(1,
    power(sin(radians(${otherLat} - ${lat}) / 2), 2) +
    cos(radians(${lat})) * cos(radians(${otherLat})) * power(sin(radians(${otherLng} - ${lng}) / 2), 2)))))`;

interface Row {
  id: string;
  dist_km: number;
  invited: boolean;
  total: number;
}

/**
 * Open jobs near a point. Filters: max distance, minimum daily rate of the best-paid trade, trades.
 * Sorted invited-first (rebook invitations), then nearest. Paginated by 20.
 */
export async function nearbyJobs(
  userId: string,
  filters: FeedFilters = {},
  now = new Date(),
): Promise<FeedPage> {
  const team = await db.team.findUnique({ where: { leadId: userId }, select: { id: true, baseLat: true, baseLng: true } });
  if (!team) throw new ForbiddenError("Set up your team first.");
  const origin = filters.origin ?? { lat: team.baseLat, lng: team.baseLng };
  const page = Math.max(1, Math.floor(filters.page ?? 1));
  const lat = Prisma.sql`${origin.lat}::float8`;
  const lng = Prisma.sql`${origin.lng}::float8`;
  const dist = haversineKmSql(lat, lng, Prisma.sql`s."lat"`, Prisma.sql`s."lng"`);

  const conditions: Prisma.Sql[] = [
    Prisma.sql`j."status" IN ('OPEN', 'BIDDING')`,
    Prisma.sql`(j."invitedTeamId" IS NULL OR j."invitedTeamId" = ${team.id})`,
    Prisma.sql`j."endDate" >= ${dayToDate(istDay(now))}`,
  ];
  if (filters.minRate && filters.minRate > 0) {
    conditions.push(Prisma.sql`EXISTS (SELECT 1 FROM "JobRequirement" r WHERE r."jobId" = j."id" AND r."rate" >= ${rupeesToPaise(filters.minRate)})`);
  }
  if (filters.trades?.length) {
    conditions.push(Prisma.sql`EXISTS (SELECT 1 FROM "JobRequirement" r WHERE r."jobId" = j."id" AND r."tradeId" IN (${Prisma.join(filters.trades)}))`);
  }
  if (filters.maxKm && filters.maxKm > 0) conditions.push(Prisma.sql`${dist} <= ${filters.maxKm}`);

  const rows = await db.$queryRaw<Row[]>(Prisma.sql`
    SELECT j."id", ${dist} AS dist_km, (j."invitedTeamId" = ${team.id}) AS invited, COUNT(*) OVER ()::int AS total
    FROM "Job" j
    JOIN "Site" s ON s."id" = j."siteId"
    WHERE ${Prisma.join(conditions, " AND ")}
    ORDER BY (j."invitedTeamId" = ${team.id}) DESC NULLS LAST, ${dist} ASC, j."createdAt" DESC
    LIMIT ${FEED_PAGE_SIZE} OFFSET ${(page - 1) * FEED_PAGE_SIZE}`);

  const total = rows[0]?.total ?? 0;
  const jobRows = rows.length
    ? await db.job.findMany({ where: { id: { in: rows.map((r) => r.id) } }, include: jobInclude })
    : [];
  const byId = new Map(jobRows.map((j) => [j.id, j]));
  const myBids = rows.length
    ? await db.bid.findMany({ where: { teamId: team.id, jobId: { in: rows.map((r) => r.id) }, status: { not: "WITHDRAWN" } } })
    : [];
  const bidByJob = new Map(myBids.map((b) => [b.jobId, b]));

  const jobs = rows.flatMap((r) => {
    const row = byId.get(r.id);
    if (!row) return [];
    const b = bidByJob.get(r.id);
    return [
      toJob(row, {
        now,
        distanceKm: Math.round(r.dist_km * 10) / 10,
        invited: r.invited === true,
        myBid: b ? { id: b.id, status: b.status as BidStatus, rate: paiseToRupees(b.amount) } : undefined,
      }),
    ];
  });
  return {
    jobs,
    total,
    page,
    pageSize: FEED_PAGE_SIZE,
    hasMore: page * FEED_PAGE_SIZE < total,
    origin: { ...origin, fromTeamBase: !filters.origin },
  };
}
