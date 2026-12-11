"use client";

import { BedDouble, CalendarDays, Clock, FileText, Hammer, ImageIcon, MapPin, Navigation, Paperclip, Utensils } from "lucide-react";
import type { Job } from "@/lib/types";
import { headlineRate } from "@/lib/job-utils";
import { tradeById } from "@/lib/trades";
import { daysBetween, formatDay, formatINR } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { InsetGroupedList } from "@/components/ui/list";
import { RatingStars } from "@/components/ui/rating-stars";
import { Stepper } from "@/components/ui/stepper";
import { TextField } from "@/components/ui/text-field";
import { VerifiedBadge } from "@/components/ui/status-pill";
import { PriceText } from "./price-text";
import { MapView } from "@/components/map/map-view";
import { MapPin as SiteMapPin } from "@/components/map/map-pin";
import { PulseRing } from "@/components/map/pulse-ring";
import { TradeIcon } from "./trade-icon";

export const PLATFORM_FEE = 0.05;

/** C3: job detail body. */
export function JobDetail({ job }: { job: Job }) {
  const days = daysBetween(job.startDate, job.endDate);
  return (
    <div className="space-y-5 px-4 pb-6 pt-1 lg:px-6">
      <div>
        <PriceText amount={headlineRate(job)} unit="/day per worker" size="xl" tone="teal" />
        <div className="mt-2 flex flex-wrap items-center gap-x-2 text-subhead text-label-2">
          <span className="font-medium text-label">{job.builder.name}</span>
          <RatingStars value={job.builder.rating} size={13} showValue />
          {job.builder.verified && <VerifiedBadge />}
        </div>
      </div>

      <div className="overflow-hidden rounded-card ring-1 ring-separator">
        <MapView interactive={false} center={job.site} zoom={15} className="h-36" label={`Map of ${job.site.name}`}>
          <PulseRing lat={job.site.lat} lng={job.site.lng} size={60} />
          <SiteMapPin lat={job.site.lat} lng={job.site.lng} label={job.site.area} />
        </MapView>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Fact icon={CalendarDays} value={`${formatDay(job.startDate)} – ${formatDay(job.endDate)}`} label={`${days} days`} />
        <Fact icon={Clock} value={`${job.hoursPerDay} hours`} label="per day" />
        <Fact icon={Navigation} value={`${job.distanceKm.toFixed(1)} km`} label="from you" />
      </div>

      <InsetGroupedList header="Who is needed">
        {job.requirements.map((r) => (
          <div
            key={r.tradeId}
            className="relative flex min-h-[60px] items-center gap-3 py-2 pl-4 pr-4 after:absolute after:bottom-0 after:left-[64px] after:right-0 after:h-px after:bg-separator after:content-[''] last:after:hidden"
          >
            <TradeIcon trade={r.tradeId} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="text-body font-medium">{tradeById(r.tradeId).nameEn}</div>
              <div className="text-footnote text-label-2">{r.headcount} needed</div>
            </div>
            <PriceText amount={r.rate} unit="/day" size="md" tone="teal" />
          </div>
        ))}
      </InsetGroupedList>

      <div className="flex flex-wrap gap-1.5">
        <Chip icon={MapPin}>{job.site.name}</Chip>
        {job.food && <Chip icon={Utensils}>Food provided</Chip>}
        {job.stay && <Chip icon={BedDouble}>Stay provided</Chip>}
        {job.tools && <Chip icon={Hammer}>Tools provided</Chip>}
      </div>
      {job.notes && <p className="rounded-card bg-fill p-3.5 text-subhead text-label-2">{job.notes}</p>}
      {(job.attachments?.length ?? 0) > 0 && (
        <InsetGroupedList header="Drawings and BOQ">
          {job.attachments!.map((a) => (
            <a
              key={a.id}
              href={a.url}
              target="_blank"
              rel="noopener noreferrer"
              className="relative flex min-h-[52px] items-center gap-3 py-2 pl-4 pr-4 outline-none after:absolute after:bottom-0 after:left-[60px] after:right-0 after:h-px after:bg-separator last:after:hidden active:bg-fill"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-[8px] bg-primary-tint text-primary-ink">
                {a.mimeType === "application/pdf" ? <FileText className="size-4" aria-hidden /> : <ImageIcon className="size-4" aria-hidden />}
              </span>
              <span className="min-w-0 flex-1 truncate text-body">{a.filename}</span>
              <Paperclip className="size-4 text-label-3" aria-hidden />
            </a>
          ))}
        </InsetGroupedList>
      )}
    </div>
  );
}

function Fact({ icon: Icon, value, label }: { icon: typeof Clock; value: string; label: string }) {
  return (
    <div className="rounded-[12px] bg-fill px-2.5 py-2.5">
      <Icon className="size-4 text-label-2" aria-hidden />
      <div className="mt-1 text-subhead font-semibold leading-tight">{value}</div>
      <div className="text-caption text-label-2">{label}</div>
    </div>
  );
}

/** C4: bid form body. */
export function BidForm({
  job,
  rate,
  onRate,
  crew,
  onCrew,
  note,
  onNote,
}: {
  job: Job;
  rate: number;
  onRate: (v: number) => void;
  crew: number;
  onCrew: (v: number) => void;
  note: string;
  onNote: (v: string) => void;
}) {
  const days = daysBetween(job.startDate, job.endDate);
  const gross = rate * crew;
  const fee = Math.round(gross * PLATFORM_FEE);
  const net = gross - fee;
  return (
    <div className="space-y-5 px-4 pb-6 pt-1 lg:px-6">
      <Card className="space-y-4 p-4">
        <Row label="Your rate" sub="per worker, per day">
          <Stepper label="rate" value={rate} min={500} max={3000} step={50} onChange={onRate} format={(v) => formatINR(v)} />
        </Row>
        <hr className="border-separator" />
        <Row label="Crew size" sub={`${job.requirements.reduce((n, r) => n + r.headcount, 0)} needed`}>
          <Stepper label="crew size" value={crew} min={1} max={40} onChange={onCrew} />
        </Row>
      </Card>

      <TextField
        label="Note to the builder (optional)"
        multiline
        rows={3}
        value={note}
        maxLength={500}
        onChange={(e) => onNote(e.target.value)}
        placeholder="Experience, tools you bring, start date…"
      />

      <Card className="border border-teal/30 bg-teal-tint p-4 shadow-none">
        <dl className="space-y-1.5 text-callout">
          <div className="flex justify-between">
            <dt className="text-label-2">{crew} × {formatINR(rate)}</dt>
            <dd className="tabular-nums">{formatINR(gross)}/day</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-label-2">Platform fee (5%)</dt>
            <dd className="tabular-nums">− {formatINR(fee)}</dd>
          </div>
        </dl>
        <hr className="my-3 border-separator" />
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-headline">You&apos;ll receive {formatINR(net)}/day</span>
        </div>
        <p className="mt-0.5 text-footnote text-label-2">
          after 5% fee · about {formatINR(net * days)} over {days} days
        </p>
      </Card>
    </div>
  );
}

function Row({ label, sub, children }: { label: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <div className="text-body font-medium">{label}</div>
        <div className="text-footnote text-label-2">{sub}</div>
      </div>
      {children}
    </div>
  );
}

export function JobDetailFooter({
  rate,
  onApply,
  onOffer,
  applying,
  existing,
}: {
  rate: number;
  onApply: () => void;
  onOffer: () => void;
  applying?: boolean;
  /** The team's own bid on this job, if any */
  existing?: { status: "PENDING" | "ACCEPTED" | "REJECTED" | "WITHDRAWN"; rate: number };
}) {
  if (existing?.status === "ACCEPTED") {
    return <Button fullWidth variant="tinted" href="/c/today">You are confirmed for this job · open Today</Button>;
  }
  if (existing?.status === "REJECTED") {
    return <Button fullWidth variant="gray" disabled>The builder chose another team</Button>;
  }
  if (existing?.status === "PENDING") {
    return (
      <div className="flex flex-col gap-2">
        <Button fullWidth variant="tinted" disabled>
          Applied at {formatINR(existing.rate)}/day · waiting
        </Button>
        <Button fullWidth variant="gray" onClick={onOffer}>
          Change my offer
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <Button fullWidth loading={applying} onClick={onApply}>
        Apply at {formatINR(rate)}/day
      </Button>
      <Button fullWidth variant="tinted" onClick={onOffer}>
        Make an offer
      </Button>
    </div>
  );
}
