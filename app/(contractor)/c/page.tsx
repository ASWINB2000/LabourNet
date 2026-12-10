"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Bell, List, Map as MapIcon, Navigation, Wallet } from "lucide-react";
import type { Job } from "@/lib/types";
import { feedJobs, headlineRate, totalHeadcount, trades } from "@/lib/mock";
import { cn, formatINR } from "@/lib/utils";
import { LargeTitleNav } from "@/components/ui/large-title-nav";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { FilterChip } from "@/components/ui/chip";
import { IconButton, Button } from "@/components/ui/button";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { JobCard } from "@/components/domain/job-card";
import { StaticMap } from "@/components/domain/static-map";
import { BidForm, JobDetail, JobDetailFooter } from "@/components/domain/job-detail";
import { Search } from "lucide-react";

type View = "list" | "map";

export default function ContractorFeed() {
  const { toast } = useToast();
  const [view, setView] = useState<View>("list");
  const [tradeSel, setTradeSel] = useState<string[]>([]);
  const [near, setNear] = useState(false);
  const [highPay, setHighPay] = useState(false);

  const [job, setJob] = useState<Job | null>(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"detail" | "offer">("detail");
  const [rate, setRate] = useState(0);
  const [crew, setCrew] = useState(0);

  const jobs = useMemo(
    () =>
      feedJobs.filter(
        (j) =>
          (tradeSel.length === 0 || j.requirements.some((r) => tradeSel.includes(r.tradeId))) &&
          (!near || j.distanceKm <= 10) &&
          (!highPay || headlineRate(j) >= 1000),
      ),
    [tradeSel, near, highPay],
  );

  const toggleTrade = (id: string) =>
    setTradeSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const openJob = (j: Job) => {
    setJob(j);
    setMode("detail");
    setRate(headlineRate(j));
    setCrew(Math.min(totalHeadcount(j), 10));
    setOpen(true);
  };

  const chips = (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
      <FilterChip selected={near} onToggle={() => setNear((v) => !v)} icon={Navigation}>
        Under 10 km
      </FilterChip>
      <FilterChip selected={highPay} onToggle={() => setHighPay((v) => !v)} icon={Wallet}>
        ₹1,000+/day
      </FilterChip>
      <span className="mx-0.5 my-1.5 w-px shrink-0 bg-separator" aria-hidden />
      {trades.map((t) => (
        <FilterChip key={t.id} selected={tradeSel.includes(t.id)} onToggle={() => toggleTrade(t.id)}>
          {t.nameEn}
        </FilterChip>
      ))}
    </div>
  );

  const toggle = (
    <SegmentedControl<View>
      label="View mode"
      value={view}
      onChange={setView}
      options={[
        { value: "list", label: "List", icon: <List className="size-4" aria-hidden /> },
        { value: "map", label: "Map", icon: <MapIcon className="size-4" aria-hidden /> },
      ]}
    />
  );

  const empty = (
    <EmptyState
      icon={Search}
      title="No jobs match"
      description="Try removing a filter to see more work near you."
      action={
        <Button
          variant="tinted"
          onClick={() => {
            setTradeSel([]);
            setNear(false);
            setHighPay(false);
          }}
        >
          Clear filters
        </Button>
      }
    />
  );

  return (
    <>
      {view === "list" ? (
        <>
          <LargeTitleNav
            title="Jobs near you"
            subtitle={`Kochi · ${jobs.length} open ${jobs.length === 1 ? "job" : "jobs"}`}
            right={
              <IconButton label="Notifications">
                <Bell className="size-6" strokeWidth={1.75} aria-hidden />
              </IconButton>
            }
          >
            <div className="max-w-md">{toggle}</div>
            <div className="mt-2.5">{chips}</div>
          </LargeTitleNav>
          <main className="gutter mx-auto w-full max-w-[1120px] pb-10 pt-1">
            {jobs.length === 0 ? (
              empty
            ) : (
              <ul className="grid gap-3 lg:grid-cols-2">
                {jobs.map((j) => (
                  <li key={j.id}>
                    <JobCard job={j} variant="feed" onClick={() => openJob(j)} className="h-full" />
                  </li>
                ))}
              </ul>
            )}
          </main>
        </>
      ) : (
        <>
          <div className="fixed inset-0 z-0 lg:left-[var(--sidebar-w)]">
            <StaticMap
              className="size-full"
              labels
              pins={jobs.map((j) => ({
                id: j.id,
                x: j.site.map.x,
                y: j.site.map.y * 0.8 + 6,
                label: formatINR(headlineRate(j)),
                selected: open && job?.id === j.id,
              }))}
              onPinClick={(id) => {
                const j = jobs.find((x) => x.id === id);
                if (j) openJob(j);
              }}
            />
          </div>
          <div className="pointer-events-none fixed inset-x-0 top-0 z-20 pt-safe lg:left-auto lg:right-4 lg:w-[380px] lg:pt-4">
            <div className="pointer-events-auto gutter space-y-2 pt-2 lg:px-0">
              <div className="glass rounded-[14px] p-1.5 shadow-float ring-1 ring-separator">{toggle}</div>
              {chips}
            </div>
          </div>
          <BottomSheet
            open
            modal={false}
            title={`${jobs.length} jobs near you`}
            snaps={["peek", "half", "full"]}
            defaultSnap="peek"
            peekHeight={150}
            bottomOffset={49}
            desktop="panel"
          >
            <div className="space-y-3 px-4 pb-6 lg:px-6">
              {jobs.length === 0
                ? empty
                : jobs.map((j) => (
                    <JobCard key={j.id} job={j} variant="feed" onClick={() => openJob(j)} />
                  ))}
            </div>
          </BottomSheet>
        </>
      )}

      {job && (
        <BottomSheet
          open={open}
          onOpenChange={setOpen}
          title={mode === "offer" ? "Make an offer" : job.title}
          snaps={["half", "full"]}
          defaultSnap="full"
          desktop="side"
          footer={
            mode === "detail" ? (
              <JobDetailFooter
                rate={headlineRate(job)}
                onApply={() => {
                  setOpen(false);
                  toast(`Applied at ${formatINR(headlineRate(job))}/day`);
                }}
                onOffer={() => setMode("offer")}
              />
            ) : (
              <div className="flex gap-2">
                <Button
                  variant="gray"
                  className="w-[56px] px-0"
                  aria-label="Back to job"
                  onClick={() => setMode("detail")}
                >
                  <ArrowLeft className="size-5" aria-hidden />
                </Button>
                <Button
                  fullWidth
                  onClick={() => {
                    setOpen(false);
                    toast(`Offer sent at ${formatINR(rate)}/day`);
                  }}
                >
                  Send offer
                </Button>
              </div>
            )
          }
        >
          {mode === "detail" ? (
            <JobDetail job={job} />
          ) : (
            <BidForm job={job} rate={rate} onRate={setRate} crew={crew} onCrew={setCrew} />
          )}
        </BottomSheet>
      )}
      <span className={cn("sr-only")} aria-live="polite">
        {jobs.length} jobs shown
      </span>
    </>
  );
}
