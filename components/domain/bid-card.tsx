"use client";

import { MapPin, Briefcase, Check } from "lucide-react";
import type { Bid } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { StatusPill, VerifiedBadge } from "@/components/ui/status-pill";
import { RatingStars } from "@/components/ui/rating-stars";
import { PriceText } from "./price-text";
import { ShowUpBadge } from "./show-up-badge";

export function BidCard({
  bid,
  selected,
  accepted,
  best,
  decided,
  onOpen,
  onAccept,
}: {
  bid: Bid;
  selected?: boolean;
  accepted?: boolean;
  /** Another bid on this job was accepted: hide the Accept button */
  decided?: boolean;
  best?: string;
  onOpen: () => void;
  onAccept: () => void;
}) {
  return (
    <article
      className={cn(
        "overflow-hidden rounded-card bg-card shadow-card transition-shadow",
        selected && "ring-2 ring-primary",
        accepted && "ring-2 ring-teal",
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={`View profile of ${bid.teamName}`}
        className="block w-full p-4 pb-3 text-left outline-none active:bg-fill"
      >
        <div className="flex items-start gap-3">
          <Avatar name={bid.teamName} size="md" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-headline text-label">{bid.teamName}</h3>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <RatingStars value={bid.rating} size={13} showValue count={bid.reviewCount} />
              {bid.verified && <VerifiedBadge />}
            </div>
          </div>
          {best && <StatusPill tone="primary" dot={false}>{best}</StatusPill>}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-footnote text-label-2">
          <span className="inline-flex items-center gap-1">
            <Briefcase className="size-3.5" aria-hidden />
            {bid.jobsDone} jobs done
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5" aria-hidden />
            {bid.distanceKm.toFixed(1)} km away
          </span>
          {bid.showUpRate !== undefined && <ShowUpBadge rate={bid.showUpRate} />}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <AvatarStack names={bid.crew.map((c) => c.name)} max={5} size="sm" />
          <span className="text-footnote text-label-2">Crew of {bid.crewSize}</span>
        </div>
      </button>
      <div className="flex items-center justify-between gap-3 border-t border-separator px-4 py-3">
        <PriceText amount={bid.rate} unit="/day" size="lg" />
        {accepted ? (
          <StatusPill tone="teal" dot={false}>
            <Check className="size-3" strokeWidth={3} aria-hidden />
            Accepted
          </StatusPill>
        ) : decided ? (
          <StatusPill tone="neutral" dot={false}>
            {bid.status === "REJECTED" ? "Not selected" : "Closed"}
          </StatusPill>
        ) : (
          <Button size="sm" onClick={onAccept} aria-label={`Accept bid from ${bid.teamName}`}>
            Accept
          </Button>
        )}
      </div>
    </article>
  );
}
