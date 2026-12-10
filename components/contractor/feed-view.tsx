"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import { ArrowLeft, Bell, List, Map as MapIcon, Navigation, Wallet } from "lucide-react";
import type { Job } from "@/lib/types";
import { contractorLocation, feedJobs, headlineRate, totalHeadcount, trades } from "@/lib/mock";
import { useIsDesktop } from "@/lib/hooks";
import { cn, formatINR } from "@/lib/utils";
import { LargeTitleNav } from "@/components/ui/large-title-nav";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { FilterChip } from "@/components/ui/chip";
import { IconButton, Button } from "@/components/ui/button";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { JobCard } from "@/components/domain/job-card";
import { MapView } from "@/components/map/map-view";
import { MapFit } from "@/components/map/map-fit";
import { MapControls } from "@/components/map/map-controls";
import { PriceMarker } from "@/components/map/price-marker";
import { UserLocationDot } from "@/components/map/user-location-dot";
import { moveCamera } from "@/components/map/map-motion";
import { BidForm, JobDetail, JobDetailFooter } from "@/components/domain/job-detail";
import { Search } from "lucide-react";

type View = "list" | "map";

export default function ContractorFeed() {
  const { toast } = useToast();
  const [view, setView] = useState<View>("list");
  const [tradeSel, setTradeSel] = useState<string[]>([]);
  const [near, setNear] = useState(false);
  const [highPay, setHighPay] = useState(false);

  const desktop = useIsDesktop();
  const mapRef = useRef<MapLibreMap | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);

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

  const activeId = selectedId && jobs.some((j) => j.id === selectedId) ? selectedId : null;

  /** Select a job from the map or the list: highlight its marker, pan to it, show its sheet. */
  const selectJob = (j: Job) => {
    setSelectedId(j.id);
    const map = mapRef.current;
    if (map) {
      const h = window.innerHeight;
      // Keep the marker in the part of the map the sheet leaves free.
      const offset: [number, number] = desktop ? [-14, 0] : [0, Math.round(h * 0.27 - h / 2)];
      moveCamera(map, { center: [j.site.lng, j.site.lat], offset, duration: 650 });
    }
    openJob(j);
  };

  const fitPoints = useMemo(
    () => [contractorLocation, ...jobs.map((j) => ({ lat: j.site.lat, lng: j.site.lng }))],
    [jobs],
  );
  const fitPadding = useMemo(
    () =>
      desktop
        ? { top: 160, bottom: 64, left: 460, right: 110 }
        : { top: 176, bottom: 260, left: 56, right: 104 },
    [desktop],
  );
  const recenter = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const lngs = fitPoints.map((p) => p.lng);
    const lats = fitPoints.map((p) => p.lat);
    const cam = map.cameraForBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: fitPadding, maxZoom: 14 },
    );
    if (cam) moveCamera(map, { center: cam.center, zoom: cam.zoom, fly: true, duration: 900 });
  }, [fitPoints, fitPadding]);
  const locateMe = () => {
    const map = mapRef.current;
    if (map) moveCamera(map, { center: [contractorLocation.lng, contractorLocation.lat], zoom: 14.5, fly: true, duration: 900 });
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
            <MapView
              className="size-full [--attr-b:calc(206px+env(safe-area-inset-bottom))] lg:[--attr-b:0px]"
              center={contractorLocation}
              zoom={11.5}
              label="Map of jobs near you"
              onReady={(m) => {
                mapRef.current = m;
              }}
            >
              <MapFit points={fitPoints} padding={fitPadding} maxZoom={14} />
              <UserLocationDot
                lat={contractorLocation.lat}
                lng={contractorLocation.lng}
                accuracyM={contractorLocation.accuracyM}
              />
              {jobs.map((j) => (
                <PriceMarker
                  key={j.id}
                  lat={j.site.lat}
                  lng={j.site.lng}
                  label={formatINR(headlineRate(j))}
                  ariaLabel={`${j.title}, ${formatINR(headlineRate(j))} per day`}
                  selected={activeId === j.id}
                  highlighted={hoverId === j.id}
                  onSelect={() => selectJob(j)}
                />
              ))}
              <MapControls
                onRecenter={recenter}
                onLocate={locateMe}
                className="top-[calc(max(12px,env(safe-area-inset-top))+116px)] lg:top-[136px]"
              />
            </MapView>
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
                    <div key={j.id} onMouseEnter={() => setHoverId(j.id)} onMouseLeave={() => setHoverId(null)}>
                      <JobCard
                        job={j}
                        variant="feed"
                        onClick={() => selectJob(j)}
                        className={cn(activeId === j.id && "ring-2 ring-primary")}
                      />
                    </div>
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
          defaultSnap={view === "map" ? "half" : "full"}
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
