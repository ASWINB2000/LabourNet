"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Camera, CheckCircle2, Clock, FileText, Gavel, ImageIcon, MapPin, Paperclip, RefreshCcw, Users, Utensils, BedDouble, Hammer } from "lucide-react";
import { completeJobAction, rebookTeamAction } from "@/app/actions/jobs";
import type { BuilderJobDetail } from "@/lib/data/jobs";
import { daysBetween, formatDay } from "@/lib/utils";
import { tradeById } from "@/lib/trades";
import { LargeTitleNav } from "@/components/ui/large-title-nav";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Avatar } from "@/components/ui/avatar";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { InsetGroupedList } from "@/components/ui/list";
import { RatingStars } from "@/components/ui/rating-stars";
import { SectionHeader } from "@/components/ui/section-header";
import { StatusPill } from "@/components/ui/status-pill";
import { useToast } from "@/components/ui/toast";
import { Timeline, type TimelineStep } from "@/components/domain/timeline";
import { PriceText } from "@/components/domain/price-text";
import { TradeIcon } from "@/components/domain/trade-icon";
import { ShowUpBadge } from "@/components/domain/show-up-badge";
import { WorkerBadges } from "@/components/domain/worker-badges";
import { jobStatusPill } from "@/components/domain/job-card";
import { MapView } from "@/components/map/map-view";
import { MapPin as SiteMapPin } from "@/components/map/map-pin";
import { GeofenceCircle } from "@/components/map/geofence-circle";

const time = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const dayTime = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export function JobDetailView({ detail }: { detail: BuilderJobDetail }) {
  const { job, engagement: eng, events } = detail;
  const router = useRouter();
  const { toast } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const days = daysBetween(job.startDate, job.endDate);
  const canComplete = !!eng && (job.status === "CONFIRMED" || job.status === "IN_PROGRESS");
  const biddingOpen = job.status === "OPEN" || job.status === "BIDDING";

  const steps: TimelineStep[] = [
    { title: "Posted", detail: dayTime.format(new Date(events.posted)), state: "done" },
    {
      title: "Team confirmed",
      detail: events.confirmed ? `${eng?.team.name} · ${dayTime.format(new Date(events.confirmed))}` : `${job.bidsCount} ${job.bidsCount === 1 ? "bid" : "bids"} so far`,
      state: events.confirmed ? "done" : "current",
    },
    {
      title: "On site",
      detail: events.started ? `First check-in ${dayTime.format(new Date(events.started))}` : events.confirmed ? `Starts ${formatDay(job.startDate)}` : undefined,
      state: events.started ? "done" : events.confirmed ? "current" : "upcoming",
    },
    {
      title: "Completed",
      detail: events.completed ? dayTime.format(new Date(events.completed)) : `Due ${formatDay(job.endDate)}`,
      state: events.completed ? "done" : events.started ? "current" : "upcoming",
    },
  ];

  const complete = () =>
    start(async () => {
      setError(undefined);
      const res = await completeJobAction(job.id);
      if (!res.ok) return setError(res.error);
      setConfirmOpen(false);
      toast("Job marked completed");
      router.refresh();
    });

  const rebook = () =>
    start(async () => {
      setError(undefined);
      const res = await rebookTeamAction(job.id);
      if (!res.ok) {
        setError(res.error);
        return toast(res.error, "danger");
      }
      toast(`Invitation sent to ${res.data.teamName}`);
      router.push(`/b/jobs/${res.data.jobId}/bids`);
    });

  return (
    <>
      <LargeTitleNav title={job.title} back={{ href: "/b/jobs", label: "Jobs" }} large={false} />
      <main className="gutter mx-auto w-full max-w-[1120px] space-y-5 pb-10 pt-2 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-6 lg:space-y-0">
        <div className="space-y-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {jobStatusPill(job.status)}
              {job.invited && <StatusPill tone="info" dot={false}>Direct invite</StatusPill>}
            </div>
            <h1 className="mt-2 text-title-1" data-testid="job-title">{job.title}</h1>
            <p className="mt-1 flex items-center gap-1.5 text-callout text-label-2">
              <MapPin className="size-4" aria-hidden /> {job.site.name}, {job.site.area}
            </p>
          </div>

          {biddingOpen && (
            <Link
              href={`/b/jobs/${job.id}/bids`}
              className="flex items-center justify-between gap-3 rounded-card bg-primary-tint p-4 text-primary-ink outline-none active:opacity-80"
            >
              <span className="flex items-center gap-3">
                <Gavel className="size-6" aria-hidden />
                <span>
                  <span className="block text-headline">{job.bidsCount} {job.bidsCount === 1 ? "bid" : "bids"} received</span>
                  <span className="block text-footnote">Compare teams and accept one</span>
                </span>
              </span>
              <span className="text-subhead font-semibold">View</span>
            </Link>
          )}

          <Card className="overflow-hidden p-0">
            <MapView interactive={false} center={job.site} zoom={16} className="h-40" label={`Map of ${job.site.name}`}>
              <GeofenceCircle lat={job.site.lat} lng={job.site.lng} radiusM={job.site.radiusM} inside />
              <SiteMapPin lat={job.site.lat} lng={job.site.lng} label={job.site.area} />
            </MapView>
            <div className="grid grid-cols-3 gap-2 p-3">
              <Fact icon={CalendarDays} value={`${formatDay(job.startDate)} – ${formatDay(job.endDate)}`} label={`${days} days`} />
              <Fact icon={Clock} value={`${job.hoursPerDay} hours`} label="per day" />
              <Fact icon={Users} value={`${job.requirements.reduce((n, r) => n + r.headcount, 0)} workers`} label="needed" />
            </div>
          </Card>

          <InsetGroupedList header="Who is needed">
            {job.requirements.map((r) => (
              <div key={r.tradeId} className="relative flex min-h-[60px] items-center gap-3 py-2 pl-4 pr-4 after:absolute after:bottom-0 after:left-[64px] after:right-0 after:h-px after:bg-separator after:content-[''] last:after:hidden">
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
            {job.food && <Chip icon={Utensils}>Food provided</Chip>}
            {job.stay && <Chip icon={BedDouble}>Stay provided</Chip>}
            {job.tools && <Chip icon={Hammer}>Tools provided</Chip>}
          </div>
          {job.notes && <p className="rounded-card bg-fill p-3.5 text-subhead text-label-2">{job.notes}</p>}

          {(job.attachments?.length ?? 0) > 0 && (
            <section aria-label="Attachments">
              <SectionHeader title="Drawings and BOQ" />
              <InsetGroupedList>
                {job.attachments!.map((a) => (
                  <a
                    key={a.id}
                    href={a.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative flex min-h-[56px] items-center gap-3 py-2 pl-4 pr-4 outline-none after:absolute after:bottom-0 after:left-[60px] after:right-0 after:h-px after:bg-separator last:after:hidden active:bg-fill"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-primary-tint text-primary-ink">
                      {a.mimeType === "application/pdf" ? <FileText className="size-5" aria-hidden /> : <ImageIcon className="size-5" aria-hidden />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body">{a.filename}</span>
                      <span className="block text-footnote text-label-2">{(a.sizeBytes / 1024 / 1024).toFixed(1)} MB</span>
                    </span>
                    <Paperclip className="size-4 text-label-3" aria-hidden />
                  </a>
                ))}
              </InsetGroupedList>
            </section>
          )}
        </div>

        <aside className="space-y-5">
          <Card className="p-5">
            <p className="mb-4 text-footnote font-medium uppercase tracking-wide text-label-2">Progress</p>
            <Timeline steps={steps} />
          </Card>

          {eng && (
            <>
              <Card className="space-y-3 p-4">
                <div className="flex items-center gap-3">
                  <Avatar name={eng.team.name} size="md" />
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-headline">{eng.team.name}</h2>
                    <div className="flex flex-wrap items-center gap-x-2 text-footnote text-label-2">
                      <RatingStars value={eng.team.rating} size={12} showValue />
                      <span>{eng.team.jobsDone} jobs</span>
                    </div>
                  </div>
                  <PriceText amount={eng.rate} unit="/day" size="md" />
                </div>
                <ShowUpBadge rate={eng.team.showUpRate} />
              </Card>

              <section aria-label="Today's attendance">
                <SectionHeader title="Today" />
                <Card className="mb-3 flex items-center justify-between p-4">
                  <div>
                    <div className="text-title-2 tabular-nums" data-testid="attendance-count">
                      {eng.today.present} of {eng.today.total}
                    </div>
                    <div className="text-footnote text-label-2">checked in today</div>
                  </div>
                  <div className="h-2 w-28 overflow-hidden rounded-full bg-fill-strong" aria-hidden>
                    <div className="h-full rounded-full bg-teal" style={{ width: `${eng.today.total ? (eng.today.present / eng.today.total) * 100 : 0}%` }} />
                  </div>
                </Card>
                <InsetGroupedList header={`Crew · ${eng.crew.length}`}>
                  {eng.crew.map((w) => (
                    <div key={w.workerId} className="relative flex min-h-[60px] items-center gap-3 py-2 pl-4 pr-4 after:absolute after:bottom-0 after:left-[64px] after:right-0 after:h-px after:bg-separator after:content-[''] last:after:hidden" data-testid="crew-row">
                      <TradeIcon trade={w.tradeId} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-body">{w.name}</div>
                        <WorkerBadges idVerified={w.idVerified} athidhiVerified={w.athidhiVerified} />
                      </div>
                      {w.checkedInAt ? (
                        <div className="shrink-0 text-right">
                          <StatusPill tone="teal" dot={false}>
                            <CheckCircle2 className="size-3" aria-hidden /> {time.format(new Date(w.checkedInAt))}
                          </StatusPill>
                          {w.checkedOutAt && <div className="mt-0.5 text-caption text-label-2">out {time.format(new Date(w.checkedOutAt))}</div>}
                        </div>
                      ) : (
                        <StatusPill tone="neutral" dot={false}>Not yet</StatusPill>
                      )}
                      {w.photoUrl && (
                        <a href={w.photoUrl} target="_blank" rel="noopener noreferrer" aria-label={`Check-in photo of ${w.name}`} className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-fill text-label-2">
                          <Camera className="size-4" aria-hidden />
                        </a>
                      )}
                    </div>
                  ))}
                </InsetGroupedList>
              </section>
            </>
          )}

          {error && <p role="alert" className="px-1 text-footnote text-danger-ink">{error}</p>}
          {canComplete && (
            <Button fullWidth size="lg" onClick={() => setConfirmOpen(true)} leading={<CheckCircle2 className="size-5" aria-hidden />}>
              Mark completed
            </Button>
          )}
          {job.status === "COMPLETED" && eng && (
            <Button fullWidth size="lg" variant="tinted" loading={pending} onClick={rebook} leading={<RefreshCcw className="size-5" aria-hidden />}>
              Rebook this team
            </Button>
          )}
        </aside>
      </main>

      <BottomSheet
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Mark this job completed?"
        snaps={["half"]}
        defaultSnap="half"
        footer={
          <div className="flex flex-col gap-2">
            <Button fullWidth loading={pending} onClick={complete}>
              Yes, mark completed
            </Button>
            <Button fullWidth variant="gray" onClick={() => setConfirmOpen(false)}>
              Not yet
            </Button>
          </div>
        }
      >
        <div className="space-y-2 px-4 pb-4 text-callout text-label-2">
          <p>
            {eng?.team.name} will be told the work is finished. After that you can rebook the team for your next job.
          </p>
          {error && <p role="alert" className="text-danger-ink">{error}</p>}
        </div>
      </BottomSheet>
    </>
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
