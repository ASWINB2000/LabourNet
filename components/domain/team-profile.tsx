"use client";

import { Briefcase, Calendar, MapPin, Star } from "lucide-react";
import type { Bid } from "@/lib/types";
import { tradeById } from "@/lib/trades";
import { Avatar } from "@/components/ui/avatar";
import { RatingStars } from "@/components/ui/rating-stars";
import { VerifiedBadge } from "@/components/ui/status-pill";
import { InsetGroupedList } from "@/components/ui/list";
import { TradeIcon } from "./trade-icon";
import { ShowUpBadge } from "./show-up-badge";
import { WorkerBadges } from "./worker-badges";

function Stat({ icon: Icon, value, label }: { icon: typeof Star; value: string; label: string }) {
  return (
    <div className="flex flex-1 flex-col items-center gap-0.5 py-3">
      <Icon className="size-4 text-label-2" aria-hidden />
      <div className="text-headline tabular-nums">{value}</div>
      <div className="text-caption text-label-2">{label}</div>
    </div>
  );
}

/** Team profile body (B6): used in the bottom sheet on phones and the side panel on desktop. */
export function TeamProfile({ bid }: { bid: Bid }) {
  return (
    <div className="space-y-5 px-4 pb-6 pt-1 lg:px-6">
      <div className="flex items-center gap-4">
        <Avatar name={bid.teamName} size="lg" />
        <div className="min-w-0">
          <h3 className="text-title-3 leading-tight">{bid.teamName}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <RatingStars value={bid.rating} size={14} showValue count={bid.reviewCount} />
            {bid.verified && <VerifiedBadge />}
          </div>
          <p className="mt-0.5 flex items-center gap-1 text-footnote text-label-2">
            <MapPin className="size-3.5" aria-hidden />
            {bid.base} · {bid.distanceKm.toFixed(1)} km from site
          </p>
        </div>
      </div>

      <div className="flex divide-x divide-separator rounded-card bg-fill">
        <Stat icon={Star} value={bid.rating.toFixed(1)} label="Rating" />
        <Stat icon={Briefcase} value={String(bid.jobsDone)} label="Jobs done" />
        <Stat icon={Calendar} value={`${bid.yearsExp} yrs`} label="Experience" />
      </div>
      {bid.showUpRate !== undefined && (
        <div className="-mt-2 flex items-center justify-between rounded-card bg-fill px-4 py-2.5 text-subhead">
          <span className="text-label-2">Show-up rate, last 90 days</span>
          <ShowUpBadge rate={bid.showUpRate} withLabel={false} />
        </div>
      )}

      <blockquote className="rounded-card bg-primary-tint p-3.5 text-subhead text-label">
        <span className="mb-0.5 block text-footnote font-semibold text-primary-ink">Note from {bid.lead.split(" ")[0]}</span>
        {bid.note || "No note."}
      </blockquote>

      <InsetGroupedList header={`Crew · ${bid.crewSize} workers`}>
        {bid.crew.map((m) => (
          <div
            key={m.id ?? m.name}
            className="relative flex min-h-[56px] items-center gap-3 py-2 pl-4 pr-4 after:absolute after:bottom-0 after:left-[64px] after:right-0 after:h-px after:bg-separator after:content-[''] last:after:hidden"
          >
            <TradeIcon trade={m.tradeId} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-body">{m.name}</div>
              <div className="text-footnote text-label-2">{tradeById(m.tradeId).nameEn}</div>
              <WorkerBadges idVerified={m.idVerified} athidhiVerified={m.athidhiVerified} />
            </div>
            <span className="text-footnote text-label-2">{m.years} yrs</span>
          </div>
        ))}
      </InsetGroupedList>

      <section>
        <h4 className="mb-2 px-1 text-footnote font-medium uppercase tracking-wide text-label-2">
          Reviews
        </h4>
        {bid.reviews.length === 0 && <p className="rounded-card bg-fill p-3.5 text-subhead text-label-2">No written reviews yet.</p>}
        <div className="space-y-2.5">
          {bid.reviews.map((r) => (
            <figure key={r.author} className="rounded-card bg-fill p-3.5">
              <div className="flex items-center justify-between gap-2">
                <figcaption className="min-w-0 truncate text-subhead font-semibold">
                  {r.author}
                  <span className="font-normal text-label-2"> · {r.company}</span>
                </figcaption>
                <RatingStars value={r.stars} size={12} />
              </div>
              <blockquote className="mt-1.5 text-subhead text-label">{r.text}</blockquote>
              <div className="mt-1 text-caption text-label-2">{r.when}</div>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}
