"use client";

import { CalendarDays, MapPin, Navigation, Users, Utensils, BedDouble } from "lucide-react";
import type { Job, JobStatus } from "@/lib/types";
import { headlineRate, totalHeadcount } from "@/lib/job-utils";
import { tradeById } from "@/lib/trades";
import { cn, formatDay } from "@/lib/utils";
import { CardButton } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { StatusPill, VerifiedBadge, type Tone } from "@/components/ui/status-pill";
import { RatingStars } from "@/components/ui/rating-stars";
import { PriceText } from "./price-text";
import { TradeIcon } from "./trade-icon";

const statusMap: Record<JobStatus, { label: string; tone: Tone }> = {
  OPEN: { label: "Open", tone: "info" },
  BIDDING: { label: "Bidding", tone: "primary" },
  CONFIRMED: { label: "Team confirmed", tone: "teal" },
  IN_PROGRESS: { label: "In progress", tone: "success" },
  COMPLETED: { label: "Completed", tone: "neutral" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
};

export function jobStatusPill(status: JobStatus) {
  const s = statusMap[status];
  return <StatusPill tone={s.tone}>{s.label}</StatusPill>;
}

function TradeIconCluster({ job }: { job: Job }) {
  const extra = job.requirements.length - 1;
  return (
    <span className="relative shrink-0">
      <TradeIcon trade={job.requirements[0].tradeId} size="lg" />
      {extra > 0 && (
        <span className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full bg-fill-strong text-caption font-bold text-label ring-2 ring-card">
          +{extra}
        </span>
      )}
    </span>
  );
}

export function JobCard({
  job,
  variant = "builder",
  onClick,
  href,
  className,
}: {
  job: Job;
  variant?: "builder" | "feed";
  onClick?: () => void;
  href?: string;
  className?: string;
}) {
  if (variant === "feed") {
    return (
      <CardButton onClick={onClick} href={href} className={cn("flex flex-col gap-3", className)}>
        <div className="flex items-start gap-3">
          <TradeIconCluster job={job} />
          <div className="min-w-0 flex-1">
            {(job.invited || job.myBid) && (
              <div className="mb-1 flex flex-wrap gap-1.5">
                {job.invited && <StatusPill tone="info" dot={false}>Invited</StatusPill>}
                {job.myBid && (
                  <StatusPill tone={job.myBid.status === "ACCEPTED" ? "teal" : job.myBid.status === "REJECTED" ? "neutral" : "primary"} dot={false}>
                    {job.myBid.status === "ACCEPTED" ? "Accepted" : job.myBid.status === "REJECTED" ? "Not selected" : `Applied · ₹${job.myBid.rate.toLocaleString("en-IN")}`}
                  </StatusPill>
                )}
              </div>
            )}
            <h3 className="line-clamp-2 text-headline text-label">{job.title}</h3>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-footnote text-label-2">
              <span className="truncate">{job.builder.name}</span>
              <RatingStars value={job.builder.rating} size={12} showValue className="gap-0.5 [&>span:last-child]:text-footnote" />
              {job.builder.verified && <VerifiedBadge label="" className="[&>svg]:size-3.5" />}
            </div>
          </div>
        </div>

        <div className="flex items-end justify-between gap-3">
          <div>
            <PriceText amount={headlineRate(job)} unit="/day" size="xl" tone="teal" />
            <div className="text-footnote text-label-2">
              per worker
              {job.requirements.length > 1 ? " · highest trade" : ""}
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-fill px-2.5 py-1 text-footnote font-semibold text-label">
            <Navigation className="size-3.5 text-primary-ink" aria-hidden />
            {job.distanceKm.toFixed(1)} km
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {job.requirements.map((r) => (
            <Chip key={r.tradeId}>
              {r.headcount} × {tradeById(r.tradeId).nameEn}
            </Chip>
          ))}
          <Chip icon={CalendarDays}>
            {formatDay(job.startDate)} – {formatDay(job.endDate)}
          </Chip>
          {job.food && <Chip icon={Utensils}>Food</Chip>}
          {job.stay && <Chip icon={BedDouble}>Stay</Chip>}
        </div>
      </CardButton>
    );
  }

  // Builder variant (home carousel)
  const att = job.attendance;
  const status = job.status;
  return (
    <CardButton onClick={onClick} href={href} className={cn("flex h-full flex-col gap-3", className)}>
      <div className="flex items-center justify-between gap-2">
        {jobStatusPill(status)}
        <span className="text-footnote text-label-2">{job.postedAgo}</span>
      </div>
      <div>
        <h3 className="line-clamp-2 min-h-[44px] text-headline text-label">{job.title}</h3>
        <p className="mt-1 flex items-center gap-1 text-footnote text-label-2">
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{job.site.area}</span>
          <span aria-hidden>·</span>
          <span className="truncate">
            {formatDay(job.startDate)} – {formatDay(job.endDate)}
          </span>
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span className="flex -space-x-1.5">
          {job.requirements.map((r) => (
            <TradeIcon key={r.tradeId} trade={r.tradeId} size="xs" className="ring-2 ring-card" />
          ))}
        </span>
        <span className="inline-flex items-center gap-1 text-footnote font-medium text-label-2">
          <Users className="size-3.5" aria-hidden />
          {totalHeadcount(job)} workers
        </span>
      </div>
      <div className="mt-auto border-t border-separator pt-3">
        {att ? (
          <>
            <div className="mb-1.5 flex items-center justify-between text-footnote">
              <span className="font-semibold text-teal-ink">
                {att.present}/{att.total} checked in today
              </span>
              <span className="text-label-2">{Math.round((job.progress ?? 0) * 100)}% done</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-fill-strong">
              <div
                className="h-full rounded-full bg-teal"
                style={{ width: `${(att.present / att.total) * 100}%` }}
              />
            </div>
          </>
        ) : status === "BIDDING" ? (
          <div className="flex items-center justify-between text-footnote">
            <span className="font-semibold text-primary-ink">{job.bidsCount} bids received</span>
            <span className="text-label-2">Compare →</span>
          </div>
        ) : (
          <div className="flex items-center justify-between text-footnote">
            <span className="font-semibold text-teal-ink">Starts {formatDay(job.startDate)}</span>
            <span className="text-label-2">{job.bidsCount} bids</span>
          </div>
        )}
      </div>
    </CardButton>
  );
}
