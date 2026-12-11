import type { Job } from "./types";

/** The headline rate of a job: the highest-paid trade. */
export function headlineRate(job: Pick<Job, "requirements">): number {
  return Math.max(0, ...job.requirements.map((r) => r.rate));
}

export function totalHeadcount(job: Pick<Job, "requirements">): number {
  return job.requirements.reduce((n, r) => n + r.headcount, 0);
}

/** Paise (database) to whole rupees (UI). Rates are always whole rupees in practice. */
export const paiseToRupees = (paise: number) => Math.round(paise / 100);
export const rupeesToPaise = (rupees: number) => Math.round(rupees * 100);

/** "12 min ago", "3 hrs ago", "Yesterday", "5 days ago" */
export function timeAgo(from: Date, now: Date = new Date()): string {
  const s = Math.max(0, Math.round((now.getTime() - from.getTime()) / 1000));
  if (s < 60) return "Just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} ${h === 1 ? "hr" : "hrs"} ago`;
  const d = Math.round(h / 24);
  if (d === 1) return "Yesterday";
  return `${d} days ago`;
}

export type JobSegment = "active" | "upcoming" | "completed";

/** Jobs tab grouping: finished work, confirmed work that has not started, and everything else. */
export function segmentOf(job: Pick<Job, "status" | "startDate">, today: string): JobSegment {
  if (job.status === "COMPLETED" || job.status === "CANCELLED") return "completed";
  if (job.status === "CONFIRMED" && job.startDate > today) return "upcoming";
  return "active";
}

/** Where a builder lands when opening a job: bids while it is still being staffed, the detail page after. */
export function builderJobHref(job: Pick<Job, "id" | "status">): string {
  return job.status === "OPEN" || job.status === "BIDDING" ? `/b/jobs/${job.id}/bids` : `/b/jobs/${job.id}`;
}
