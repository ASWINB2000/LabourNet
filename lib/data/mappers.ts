import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { dateToDay } from "@/lib/dates";
import { paiseToRupees, timeAgo } from "@/lib/job-utils";
import type { Attachment, Job, JobStatus, Site, TradeSlug } from "@/lib/types";

export type Client = Prisma.TransactionClient;

export const jobInclude = {
  company: true,
  site: true,
  requirements: true,
  attachments: { orderBy: { createdAt: "asc" } },
  _count: { select: { bids: { where: { status: { not: "WITHDRAWN" } } } } },
} satisfies Prisma.JobInclude;

export type JobRow = Prisma.JobGetPayload<{ include: typeof jobInclude }>;

export const fileUrl = (key: string) => `/api/files/${key.split("/").map(encodeURIComponent).join("/")}`;

export function toSite(s: { id: string; name: string; area: string | null; address: string; lat: number; lng: number; radiusM: number }): Site {
  return { id: s.id, name: s.name, area: s.area ?? "", address: s.address, lat: s.lat, lng: s.lng, radiusM: s.radiusM };
}

export function toAttachment(a: { id: string; key: string; filename: string; mimeType: string; sizeBytes: number }): Attachment {
  return { id: a.id, filename: a.filename, mimeType: a.mimeType, sizeBytes: a.sizeBytes, url: fileUrl(a.key) };
}

export function toJob(
  row: JobRow,
  extra: { distanceKm?: number; myBid?: Job["myBid"]; invited?: boolean; attendance?: Job["attendance"]; progress?: number; now?: Date } = {},
): Job {
  return {
    id: row.id,
    title: row.title,
    companyId: row.companyId,
    builder: { name: row.company.name, rating: row.company.rating, verified: row.company.verified },
    site: toSite(row.site),
    distanceKm: extra.distanceKm ?? 0,
    requirements: row.requirements.map((r) => ({ tradeId: r.tradeId as TradeSlug, headcount: r.headcount, rate: paiseToRupees(r.rate) })),
    startDate: dateToDay(row.startDate),
    endDate: dateToDay(row.endDate),
    hoursPerDay: row.hoursPerDay,
    payModel: row.payModel,
    status: row.status as JobStatus,
    food: row.foodProvided,
    stay: row.stayProvided,
    tools: row.toolsProvided,
    notes: row.description ?? undefined,
    bidsCount: row._count.bids,
    postedAgo: timeAgo(row.createdAt, extra.now),
    createdAt: row.createdAt.toISOString(),
    invited: extra.invited,
    myBid: extra.myBid,
    attendance: extra.attendance,
    progress: extra.progress,
    attachments: row.attachments.map(toAttachment),
  };
}
