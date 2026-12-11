"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import { ArrowLeft, Gavel, List, LocateFixed, Map as MapIcon, Navigation, RefreshCw, TriangleAlert, Wallet } from "lucide-react";
import { fetchFeedAction } from "@/app/actions/feed";
import { submitBidAction } from "@/app/actions/bids";
import type { FeedPage, Job, TeamSummary, TradeSlug } from "@/lib/types";
import { headlineRate, totalHeadcount } from "@/lib/job-utils";
import { trades } from "@/lib/trades";
import { useGeolocation } from "@/lib/geo/use-geolocation";
import { useIsDesktop } from "@/lib/hooks";
import { cn, formatINR } from "@/lib/utils";
import { LargeTitleNav } from "@/components/ui/large-title-nav";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { FilterChip } from "@/components/ui/chip";
import { Button } from "@/components/ui/button";
import { Skeleton, SkeletonCard } from "@/components/ui/skeleton";
import { NotificationBell } from "@/components/shells/notification-bell";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { JobCard } from "@/components/domain/job-card";
import { MapView } from "@/components/map/map-view";
import { MapFit } from "@/components/map/map-fit";
import { MapControls } from "@/components/map/map-controls";
import { PriceMarkerLayer } from "@/components/map/price-marker-layer";
import { UserLocationDot } from "@/components/map/user-location-dot";
import { moveCamera } from "@/components/map/map-motion";
import { BidForm, JobDetail, JobDetailFooter } from "@/components/domain/job-detail";
import { Search } from "lucide-react";

type View = "list" | "map";

export function FeedView({ initial, team, openJobId }: { initial: FeedPage; team: TeamSummary; openJobId?: string }) {
  const { toast } = useToast();
  const base = useMemo(() => ({ lat: team.baseLat, lng: team.baseLng }), [team.baseLat, team.baseLng]);
  const [view, setView] = useState<View>("list");
  const [tradeSel, setTradeSel] = useState<TradeSlug[]>([]);
  const [near, setNear] = useState(false);
  const [highPay, setHighPay] = useState(false);
  const [nearMe, setNearMe] = useState(false);

  const desktop = useIsDesktop();
  const geo = useGeolocation(true);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);

  // Deep link from a "you were invited" notification: /c?job=<id>
  const [deepJob] = useState(() => (openJobId ? initial.jobs.find((x) => x.id === openJobId) ?? null : null));
  const [job, setJob] = useState<Job | null>(deepJob);
  const [open, setOpen] = useState(deepJob !== null);
  const [mode, setMode] = useState<"detail" | "offer">("detail");
  const [rate, setRate] = useState(deepJob ? (deepJob.myBid?.rate ?? headlineRate(deepJob)) : 0);
  const [crew, setCrew] = useState(deepJob ? Math.max(1, Math.min(totalHeadcount(deepJob), team.crewSize)) : 1);
  const [note, setNote] = useState("");
  const [applying, startApply] = useTransition();

  // Results: the server-rendered first page, replaced whenever the filters change.
  const [jobs, setJobs] = useState<Job[]>(initial.jobs);
  const [page, setPage] = useState(initial.page);
  const [hasMore, setHasMore] = useState(initial.hasMore);
  const [total, setTotal] = useState(initial.total);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  // Position rounded to ~100 m so GPS jitter does not refetch the feed.
  const oLat = nearMe && geo.fix ? Math.round(geo.fix.lat * 1000) / 1000 : undefined;
  const oLng = nearMe && geo.fix ? Math.round(geo.fix.lng * 1000) / 1000 : undefined;
  const origin = useMemo(() => (oLat !== undefined && oLng !== undefined ? { lat: oLat, lng: oLng } : undefined), [oLat, oLng]);
  const filtersKey = JSON.stringify([tradeSel, near, highPay, origin ?? null]);
  const loadedKey = useRef(filtersKey);
  const reqId = useRef(0);

  const load = useCallback(
    async (p: number, append: boolean) => {
      const id = ++reqId.current;
      setLoading(true);
      setError(undefined);
      const res = await fetchFeedAction({
        trades: tradeSel.length ? tradeSel : undefined,
        maxKm: near ? 10 : undefined,
        minRate: highPay ? 1000 : undefined,
        origin,
        page: p,
      });
      if (id !== reqId.current) return;
      setLoading(false);
      if (!res.ok) return setError(res.error);
      setJobs((cur) => (append ? [...cur, ...res.data.jobs] : res.data.jobs));
      setPage(res.data.page);
      setHasMore(res.data.hasMore);
      setTotal(res.data.total);
    },
    [tradeSel, near, highPay, origin],
  );

  useEffect(() => {
    if (loadedKey.current === filtersKey) return;
    loadedKey.current = filtersKey;
    void load(1, false);
  }, [filtersKey, load]);

  const toggleTrade = (id: TradeSlug) =>
    setTradeSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const openJob = (j: Job) => {
    setJob(j);
    setMode("detail");
    setRate(j.myBid?.rate ?? headlineRate(j));
    setCrew(Math.max(1, Math.min(totalHeadcount(j), team.crewSize)));
    setNote("");
    setOpen(true);
  };

  const send = (kind: "APPLY" | "OFFER") => {
    if (!job) return;
    const useRate = kind === "APPLY" ? headlineRate(job) : rate;
    const useCrew = kind === "APPLY" ? Math.max(1, Math.min(totalHeadcount(job), team.crewSize)) : crew;
    startApply(async () => {
      const res = await submitBidAction({ jobId: job.id, kind, rate: useRate, crewSize: useCrew, note: kind === "OFFER" ? note.trim() || undefined : undefined });
      if (!res.ok) return toast(res.error, "danger");
      const myBid = { id: job.myBid?.id ?? "pending", status: "PENDING" as const, rate: useRate };
      setJobs((cur) => cur.map((j) => (j.id === job.id ? { ...j, myBid, bidsCount: j.bidsCount + (res.data.revised ? 0 : 1) } : j)));
      setJob((j) => (j ? { ...j, myBid } : j));
      setOpen(false);
      toast(kind === "APPLY" ? `Applied at ₹${useRate.toLocaleString("en-IN")}/day` : `Offer sent at ₹${useRate.toLocaleString("en-IN")}/day`);
    });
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

  const userPos = geo.fix;
  const fitPoints = useMemo(
    () => [userPos ? { lat: userPos.lat, lng: userPos.lng } : base, ...jobs.map((j) => ({ lat: j.site.lat, lng: j.site.lng }))],
    [jobs, userPos, base],
  );
  const fitPadding = useMemo(
    () =>
      desktop
        ? { top: 160, bottom: 64, left: 460, right: 110 }
        : { top: 176, bottom: 260, left: 56, right: 104 },
    [desktop],
  );
  /** One locate button: your position when we have it, otherwise your team base. */
  const locate = () => {
    const map = mapRef.current;
    if (!map) return;
    const at = userPos ?? base;
    moveCamera(map, { center: [at.lng, at.lat], zoom: 14, fly: true, duration: 900 });
    if (!userPos && geo.status === "denied") toast("Location is off, centred on your team base", "info");
  };

  const chips = (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
      <FilterChip selected={near} onToggle={() => setNear((v) => !v)} icon={Navigation}>
        Under 10 km
      </FilterChip>
      <FilterChip selected={highPay} onToggle={() => setHighPay((v) => !v)} icon={Wallet}>
        ₹1,000+/day
      </FilterChip>
      <FilterChip
        selected={nearMe}
        onToggle={() => {
          if (!nearMe && !geo.fix) return toast("Waiting for your location. Allow location access and try again.", "info");
          setNearMe((v) => !v);
        }}
        icon={LocateFixed}
      >
        Near me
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

  const filtered = tradeSel.length > 0 || near || highPay || nearMe;
  const empty = (
    <EmptyState
      icon={Search}
      title={filtered ? "No jobs match" : "No open jobs right now"}
      description={filtered ? "Try removing a filter to see more work near you." : "New jobs near your base appear here as builders post them. We will notify you."}
      action={
        filtered && <Button
          variant="tinted"
          onClick={() => {
            setTradeSel([]);
            setNear(false);
            setHighPay(false);
            setNearMe(false);
          }}
        >
          Clear filters
        </Button>
      }
    />
  );

  const subtitle = `${team.baseArea} · ${total} open ${total === 1 ? "job" : "jobs"}`;

  /** Shared by the list and the map sheet: skeletons while loading, an error card, the cards, "load more". */
  const results = (variant: "list" | "sheet") => {
    if (error) {
      return (
        <EmptyState
          icon={TriangleAlert}
          title="Could not load jobs"
          description={error}
          action={
            <Button variant="tinted" onClick={() => load(1, false)} leading={<RefreshCw className="size-4" aria-hidden />}>
              Try again
            </Button>
          }
        />
      );
    }
    if (loading && (variant === "list" || jobs.length === 0) && !(page > 1)) {
      return (
        <div className={variant === "list" ? "grid gap-3 lg:grid-cols-2" : "space-y-3"} aria-busy="true" aria-label="Loading jobs">
          {Array.from({ length: variant === "list" ? 4 : 2 }, (_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      );
    }
    if (jobs.length === 0) return empty;
    return (
      <>
        <ul className={variant === "list" ? "grid gap-3 lg:grid-cols-2" : "space-y-3"} data-testid="feed-list">
          {jobs.map((j) =>
            variant === "list" ? (
              <li key={j.id}>
                <JobCard job={j} variant="feed" onClick={() => openJob(j)} className="h-full" />
              </li>
            ) : (
              <li key={j.id} onMouseEnter={() => setHoverId(j.id)} onMouseLeave={() => setHoverId(null)}>
                <JobCard job={j} variant="feed" onClick={() => selectJob(j)} className={cn(activeId === j.id && "ring-2 ring-primary")} />
              </li>
            ),
          )}
        </ul>
        {hasMore && (
          <div className="mt-4 flex justify-center">
            <Button variant="gray" loading={loading} onClick={() => load(page + 1, true)}>
              Show more jobs
            </Button>
          </div>
        )}
        {loading && page === 1 && <Skeleton className="mt-3 h-1 w-full" />}
      </>
    );
  };

  return (
    <>
      {view === "list" ? (
        <>
          <LargeTitleNav
            title="Jobs near you"
            subtitle={subtitle}
            right={
              <>
                <Link href="/c/bids" aria-label="My bids" className="inline-flex size-11 items-center justify-center rounded-full text-primary-ink outline-none">
                  <Gavel className="size-6" strokeWidth={1.75} aria-hidden />
                </Link>
                <NotificationBell href="/c/notifications" />
              </>
            }
          >
            <div className="max-w-md">{toggle}</div>
            <div className="mt-2.5">{chips}</div>
          </LargeTitleNav>
          <main className="gutter mx-auto w-full max-w-[1120px] pb-10 pt-1">{results("list")}</main>
        </>
      ) : (
        <>
          <div className="fixed inset-0 z-0 lg:left-[var(--sidebar-w)]">
            <MapView
              className="size-full [--attr-b:calc(206px+env(safe-area-inset-bottom))] lg:[--attr-b:0px]"
              center={userPos ?? base}
              zoom={11.5}
              label="Map of jobs near you"
              onReady={(m) => {
                mapRef.current = m;
              }}
            >
              <MapFit points={fitPoints} padding={fitPadding} maxZoom={14} />
              {userPos && <UserLocationDot lat={userPos.lat} lng={userPos.lng} accuracyM={userPos.accuracyM} />}
              <PriceMarkerLayer
                items={jobs.map((j) => ({
                  id: j.id,
                  lat: j.site.lat,
                  lng: j.site.lng,
                  label: formatINR(headlineRate(j)),
                  ariaLabel: `${j.title}, ${formatINR(headlineRate(j))} per day`,
                }))}
                selectedId={activeId}
                hoverId={hoverId}
                onSelect={(id) => {
                  const j = jobs.find((x) => x.id === id);
                  if (j) selectJob(j);
                }}
              />
              <MapControls
                onLocate={locate}
                label={userPos ? "Show my location" : "Centre on my team base"}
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
            title={`${total} ${total === 1 ? "job" : "jobs"} near you`}
            snaps={["peek", "half", "full"]}
            defaultSnap="peek"
            peekHeight={150}
            bottomOffset={49}
            desktop="panel"
          >
            <div className="px-4 pb-6 lg:px-6">{results("sheet")}</div>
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
                applying={applying}
                existing={job.myBid ? { status: job.myBid.status, rate: job.myBid.rate } : undefined}
                onApply={() => send("APPLY")}
                onOffer={() => setMode("offer")}
              />
            ) : (
              <div className="flex gap-2">
                <Button variant="gray" className="w-[56px] px-0" aria-label="Back to job" onClick={() => setMode("detail")}>
                  <ArrowLeft className="size-5" aria-hidden />
                </Button>
                <Button fullWidth loading={applying} onClick={() => send("OFFER")}>
                  {job.myBid ? "Update offer" : "Send offer"}
                </Button>
              </div>
            )
          }
        >
          {mode === "detail" ? (
            <JobDetail job={job} />
          ) : (
            <BidForm job={job} rate={rate} onRate={setRate} crew={crew} onCrew={setCrew} note={note} onNote={setNote} />
          )}
        </BottomSheet>
      )}
      <span className="sr-only" aria-live="polite">
        {jobs.length} jobs shown
      </span>
    </>
  );
}
