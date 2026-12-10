"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Map as MapLibreMap } from "maplibre-gl";
import { AnimatePresence, motion } from "motion/react";
import { CalendarClock, Camera, Check, ExternalLink, Loader2, MapPin as MapPinGlyph, MapPinOff, RefreshCw, ShieldCheck, SignalLow, TriangleAlert } from "lucide-react";
import { checkInAction, checkOutAction } from "@/app/actions/presence";
import type { TodayEngagement } from "@/lib/data/presence";
import { cn } from "@/lib/utils";
import { LargeTitleNav } from "@/components/ui/large-title-nav";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/ui/status-pill";
import { Avatar } from "@/components/ui/avatar";
import { SectionHeader } from "@/components/ui/section-header";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { CheckInButton } from "@/components/domain/check-in-button";
import { MapView } from "@/components/map/map-view";
import { MapPin } from "@/components/map/map-pin";
import { MapFit } from "@/components/map/map-fit";
import { MapControls } from "@/components/map/map-controls";
import { GeofenceCircle } from "@/components/map/geofence-circle";
import { UserLocationDot } from "@/components/map/user-location-dot";
import { moveCamera } from "@/components/map/map-motion";
import { circleExtent } from "@/lib/geo/circle";
import { formatDistance, haversineM } from "@/lib/geo/distance";
import { MAX_ACCURACY_M } from "@/lib/geo/geofence";
import { useGeolocation } from "@/lib/geo/use-geolocation";
import { Timeline, type TimelineStep } from "@/components/domain/timeline";
import { tradeById } from "@/lib/trades";
import type { TradeSlug } from "@/lib/types";

type Stage = "idle" | "select";

function fmtDay(day: string) {
  return new Date(`${day}T00:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

export function TodayView({ data }: { data: TodayEngagement | null }) {
  const todayLabel = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  if (!data) {
    return (
      <>
        <LargeTitleNav title="Today" subtitle={todayLabel} />
        <main className="gutter mx-auto w-full max-w-[1000px] pb-10">
          <EmptyState
            icon={CalendarClock}
            title="No job today"
            description="When a builder accepts your bid, the site and your check-in will show up here."
            action={
              <Link href="/c" className="inline-flex h-11 items-center rounded-full bg-primary px-5 text-subhead font-semibold text-white">
                Find jobs nearby
              </Link>
            }
          />
        </main>
      </>
    );
  }
  return <Active data={data} todayLabel={todayLabel} />;
}

function Active({ data, todayLabel }: { data: TodayEngagement; todayLabel: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const { site, crew } = data;
  const geo = useGeolocation(true);
  const pos = geo.fix;
  const mapRef = useRef<MapLibreMap | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, startSave] = useTransition();
  const [stage, setStage] = useState<Stage>("idle");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string>();

  const upcoming = data.state === "upcoming";
  const toCheckIn = crew.filter((c) => !c.checkedIn);
  const toCheckOut = crew.filter((c) => c.checkedIn && !c.checkedOut);
  const mode: "in" | "out" | "done" = toCheckIn.length > 0 ? "in" : toCheckOut.length > 0 ? "out" : "done";
  const candidates = mode === "in" ? toCheckIn : toCheckOut;
  const [picked, setPicked] = useState<Set<string>>(new Set());

  useEffect(() => {
    return () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    };
  }, [photoUrl]);

  const distanceM = pos ? haversineM(pos, site) : null;
  const inside = distanceM !== null && distanceM <= site.radiusM;
  const weak = !!pos && pos.accuracyM > MAX_ACCURACY_M;
  const blocked = geo.status === "denied" || geo.status === "unavailable";
  const locating = !pos && !blocked;

  const fitPoints = useMemo(() => [...circleExtent(site, site.radiusM), ...(pos && !inside ? [pos] : [])], [site, pos, inside]);
  const locate = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    if (pos) return moveCamera(map, { center: [pos.lng, pos.lat], zoom: 17, fly: true, duration: 800 });
    moveCamera(map, { center: [site.lng, site.lat], zoom: 17, fly: true, duration: 800 });
    geo.retry();
  }, [pos, site, geo]);

  const start = () => {
    setError(undefined);
    setPicked(new Set(candidates.map((c) => c.workerId)));
    setStage("select");
  };
  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      setPhoto(f);
      setPhotoUrl(URL.createObjectURL(f));
    }
    e.target.value = "";
  };
  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const confirm = () => {
    if (!pos) return setError("We could not read your location yet. Wait a moment and try again.");
    const fd = new FormData();
    fd.set(
      "payload",
      JSON.stringify({ engagementId: data.engagementId, workerIds: [...picked], lat: pos.lat, lng: pos.lng, accuracyM: pos.accuracyM }),
    );
    if (photo && mode === "in") fd.set("photo", photo);
    setError(undefined);
    startSave(async () => {
      const res = await (mode === "in" ? checkInAction(fd) : checkOutAction(fd));
      if (!res.ok) return setError(res.error);
      toast(mode === "in" ? `Checked in ${res.data.recorded} on site` : `Checked out ${res.data.recorded}`);
      setStage("idle");
      setPhoto(null);
      setPhotoUrl(null);
      router.refresh();
    });
  };

  const anyIn = crew.some((c) => c.checkedIn);
  const steps: TimelineStep[] = [
    { title: "Job confirmed", detail: data.job.title, state: "done" },
    { title: "On site", detail: anyIn ? `${crew.filter((c) => c.checkedIn).length} of ${crew.length} checked in today` : `Starts ${fmtDay(data.job.startDate)}`, state: anyIn ? "done" : "current" },
    { title: "Work in progress", detail: `Until ${fmtDay(data.job.endDate)}`, state: anyIn ? "current" : "upcoming" },
    { title: "Completed", detail: "Builder marks the job done", state: "upcoming" },
  ];
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${site.lat},${site.lng}`;
  const inCount = crew.filter((c) => c.checkedIn).length;

  return (
    <>
      <input ref={inputRef} type="file" accept="image/*" capture="environment" onChange={onFile} className="sr-only" tabIndex={-1} aria-hidden />
      <LargeTitleNav title="Today" subtitle={todayLabel} />
      <main className="gutter mx-auto w-full max-w-[1000px] pb-10 pt-1 lg:grid lg:grid-cols-[1fr_340px] lg:items-start lg:gap-6">
        <div className="space-y-5">
          <Card className="overflow-hidden p-0">
            <MapView
              className="h-56"
              center={site}
              zoom={16}
              cooperativeGestures
              label={`Map of ${site.name} with its check-in area`}
              onReady={(m) => {
                mapRef.current = m;
              }}
            >
              <MapFit points={fitPoints} padding={{ top: 72, bottom: 40, left: 36, right: 36 }} maxZoom={17} />
              <GeofenceCircle lat={site.lat} lng={site.lng} radiusM={site.radiusM} inside={inside} />
              <MapPin lat={site.lat} lng={site.lng} label="Your site" />
              {pos && <UserLocationDot lat={pos.lat} lng={pos.lng} accuracyM={pos.accuracyM} />}
              <MapControls onLocate={locate} />
            </MapView>
            <div className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-headline">{site.name}</h2>
                  <p className="text-subhead text-label-2">{site.address}</p>
                  <p className="mt-0.5 text-footnote text-label-2">{data.job.title}</p>
                </div>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-primary-tint px-3.5 text-subhead font-semibold text-primary-ink outline-none"
                >
                  Open in Maps
                  <ExternalLink className="size-4" aria-hidden />
                </a>
              </div>
              {blocked ? (
                <div className="rounded-card bg-warning/10 p-3.5 ring-1 ring-warning/30" role="alert">
                  <div className="flex items-start gap-3">
                    <MapPinOff className="mt-0.5 size-5 shrink-0 text-warning-ink" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="text-subhead font-semibold">Location is turned off</p>
                      <p className="mt-0.5 text-footnote text-label-2">
                        {geo.status === "unavailable"
                          ? "This device cannot share its location, so we cannot confirm you are at the site."
                          : "We need your location once to confirm you are at the site. Allow location for LabourNet in your browser or phone settings, then try again."}
                      </p>
                      <Button variant="tinted" size="sm" className="mt-2.5" onClick={geo.retry}>
                        <RefreshCw className="size-4" aria-hidden /> Try again
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2" aria-live="polite">
                  {locating ? (
                    <StatusPill tone="neutral" dot={false}>
                      <Loader2 className="ln-spin size-3.5" aria-hidden />
                      Finding your location…
                    </StatusPill>
                  ) : inside ? (
                    <StatusPill tone="teal">
                      <MapPinGlyph className="size-3.5" aria-hidden />
                      You&apos;re at the site · {formatDistance(distanceM ?? 0)} away
                    </StatusPill>
                  ) : (
                    <StatusPill tone="warning">
                      <MapPinOff className="size-3.5" aria-hidden />
                      You&apos;re {formatDistance(distanceM ?? 0)} from the site
                    </StatusPill>
                  )}
                  {weak && (
                    <StatusPill tone="warning" dot={false}>
                      <SignalLow className="size-3.5" aria-hidden />
                      Weak GPS signal — move to open sky
                    </StatusPill>
                  )}
                </div>
              )}
            </div>
          </Card>

          <Card className="px-4 py-6">
            <AnimatePresence mode="wait" initial={false}>
              {upcoming ? (
                <motion.div key="up" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center text-center">
                  <div className="grid size-16 place-items-center rounded-full bg-primary-tint text-primary-ink">
                    <CalendarClock className="size-8" aria-hidden />
                  </div>
                  <h2 className="mt-4 text-title-3">Starts {fmtDay(data.job.startDate)}</h2>
                  <p className="mt-1 max-w-xs text-subhead text-label-2">Check-in opens on the first day of the job, at the site.</p>
                </motion.div>
              ) : stage === "idle" && mode !== "done" ? (
                <motion.div key="btn" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} className="flex flex-col items-center text-center">
                  <CheckInButton state="idle" disabled={!inside || weak} label={mode === "in" ? "Check in" : "Check out"} onPress={start} />
                  <h2 className="mt-5 text-title-3">{mode === "in" ? `Check in at ${site.area || site.name}` : "Check out for the day"}</h2>
                  <p className="mt-1 max-w-xs text-subhead text-label-2">
                    {inside && !weak
                      ? mode === "in"
                        ? "Tap to choose who is here and add a group photo. We check your location once, never in the background."
                        : "Tap when the crew leaves the site."
                      : blocked
                        ? "Turn on location to check in."
                        : locating
                          ? "Waiting for your location…"
                          : weak
                            ? `GPS is too weak (±${Math.round(pos?.accuracyM ?? 0)} m). We need ${MAX_ACCURACY_M} m or better.`
                            : `It unlocks when you are within ${site.radiusM} m of the site.`}
                  </p>
                  {inCount > 0 && <p className="mt-3 text-footnote text-label-2">{inCount} of {crew.length} already checked in today</p>}
                </motion.div>
              ) : stage === "select" ? (
                <motion.div key="select" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-5">
                  <div className="flex items-center gap-2 text-subhead font-medium text-teal-ink">
                    <ShieldCheck className="size-5" aria-hidden />
                    Location looks good · the server confirms it
                  </div>
                  {mode === "in" && (
                    <div>
                      <h2 className="mb-2 text-headline">Group photo <span className="text-footnote font-normal text-label-2">(optional)</span></h2>
                      <button type="button" onClick={() => inputRef.current?.click()} className="relative block w-full cursor-pointer overflow-hidden rounded-card text-left outline-none focus-visible:ring-2 focus-visible:ring-primary">
                        {photoUrl ? (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={photoUrl} alt="Group photo at the site" className="h-48 w-full object-cover" />
                            <span className="glass absolute bottom-2 right-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-footnote font-semibold">
                              <RefreshCw className="size-3.5" aria-hidden /> Retake
                            </span>
                          </>
                        ) : (
                          <span className="flex h-32 flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-separator bg-fill text-label-2">
                            <Camera className="size-7" strokeWidth={1.5} aria-hidden />
                            <span className="text-subhead font-semibold text-label">Take a group photo</span>
                          </span>
                        )}
                      </button>
                    </div>
                  )}
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <h2 className="text-headline">{mode === "in" ? "Who is here?" : "Who is leaving?"}</h2>
                      <button
                        type="button"
                        className="h-11 px-1 text-subhead font-medium text-primary-ink"
                        onClick={() => setPicked(picked.size === candidates.length ? new Set() : new Set(candidates.map((c) => c.workerId)))}
                      >
                        {picked.size === candidates.length ? "Clear all" : "Select all"}
                      </button>
                    </div>
                    <ul className="overflow-hidden rounded-card bg-fill/60 ring-1 ring-separator">
                      {candidates.map((c) => {
                        const on = picked.has(c.workerId);
                        return (
                          <li key={c.workerId} className="border-b border-separator last:border-0">
                            <button type="button" role="checkbox" aria-checked={on} onClick={() => toggle(c.workerId)} className="flex min-h-[56px] w-full items-center gap-3 px-3 py-2 text-left outline-none active:bg-fill">
                              <Avatar name={c.name} size="sm" />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-body">{c.name}</span>
                                <span className="block text-footnote text-label-2">{c.isLead ? "Team lead · " : ""}{tradeById(c.tradeId as TradeSlug).nameEn}</span>
                              </span>
                              <span className={cn("grid size-[26px] place-items-center rounded-full border-2 transition-colors", on ? "border-teal bg-teal text-white" : "border-label-3")}>
                                {on && <Check className="size-4" strokeWidth={3.5} aria-hidden />}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                  {error && (
                    <div role="alert" className="flex items-start gap-2 rounded-card bg-danger/10 p-3 text-subhead text-danger-ink ring-1 ring-danger/25">
                      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                      <span data-testid="presence-error">{error}</span>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <Button variant="tinted" onClick={() => setStage("idle")} disabled={pending}>Cancel</Button>
                    <Button fullWidth disabled={picked.size === 0 || pending} onClick={confirm}>
                      {pending ? "Saving…" : `Confirm ${mode === "in" ? "check-in" : "check-out"} · ${picked.size}`}
                    </Button>
                  </div>
                </motion.div>
              ) : (
                <motion.div key="done" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center text-center">
                  <div className="grid size-20 place-items-center rounded-full bg-teal text-white shadow-[0_12px_32px_rgba(15,118,110,0.35)]">
                    <Check className="size-10" strokeWidth={3} aria-hidden />
                  </div>
                  <h2 className="mt-5 text-title-2">All done for today</h2>
                  <p className="mt-1 text-callout text-label-2">{crew.length} of {crew.length} checked in and out · {site.name}</p>
                  <div className="mt-3"><StatusPill tone="teal">GPS verified</StatusPill></div>
                </motion.div>
              )}
            </AnimatePresence>
            {stage === "idle" && !upcoming && error && <p role="alert" className="mt-3 text-center text-footnote text-danger-ink">{error}</p>}
          </Card>

          <div>
            <SectionHeader title="Crew today" />
            <Card className="p-0">
              <ul>
                {crew.map((c) => (
                  <li key={c.workerId} className="flex items-center gap-3 border-b border-separator px-4 py-3 last:border-0">
                    <Avatar name={c.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-body">{c.name}</div>
                      <div className="text-footnote text-label-2">{tradeById(c.tradeId as TradeSlug).nameEn}</div>
                    </div>
                    <StatusPill tone={c.checkedOut ? "neutral" : c.checkedIn ? "teal" : "neutral"} dot={c.checkedIn && !c.checkedOut}>
                      {c.checkedOut ? "Left" : c.checkedIn ? "On site" : "Not yet"}
                    </StatusPill>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>

        <aside className="mt-6 lg:mt-0">
          <SectionHeader title="Job progress" />
          <Card className="p-5">
            <p className="mb-4 text-footnote font-medium uppercase tracking-wide text-label-2">{data.job.title}</p>
            <Timeline steps={steps} />
          </Card>
        </aside>
      </main>
    </>
  );
}
