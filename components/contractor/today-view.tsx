"use client";

import Link from "next/link";
import { useCallback, useMemo, useRef } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import { CalendarClock, ExternalLink, Loader2, MapPin as MapPinGlyph, MapPinOff, RefreshCw, SignalLow } from "lucide-react";
import type { TodayEngagement } from "@/lib/data/presence";
import { LargeTitleNav } from "@/components/ui/large-title-nav";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/ui/status-pill";
import { SectionHeader } from "@/components/ui/section-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Kiosk } from "./kiosk";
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
  const { site, crew } = data;
  const geo = useGeolocation(true);
  const pos = geo.fix;
  const mapRef = useRef<MapLibreMap | null>(null);

  const distanceM = pos ? haversineM(pos, site) : null;
  const inside = distanceM !== null && distanceM <= site.radiusM;
  const weak = !!pos && pos.accuracyM > MAX_ACCURACY_M;
  const blocked = geo.status === "denied" || geo.status === "unavailable";
  const locating = !pos && !blocked;
  const locationOk = inside && !weak;
  const locationHint = blocked
    ? "Turn on location to check in."
    : locating
      ? "Waiting for your location…"
      : weak
        ? `GPS is too weak (±${Math.round(pos?.accuracyM ?? 0)} m). We need ${MAX_ACCURACY_M} m or better.`
        : `It unlocks when you are within ${site.radiusM} m of the site.`;

  const fitPoints = useMemo(() => [...circleExtent(site, site.radiusM), ...(pos && !inside ? [pos] : [])], [site, pos, inside]);
  const locate = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    if (pos) return moveCamera(map, { center: [pos.lng, pos.lat], zoom: 17, fly: true, duration: 800 });
    moveCamera(map, { center: [site.lng, site.lat], zoom: 17, fly: true, duration: 800 });
    geo.retry();
  }, [pos, site, geo]);

  const anyIn = crew.some((c) => c.checkedIn);
  const steps: TimelineStep[] = [
    { title: "Job confirmed", detail: data.job.title, state: "done" },
    { title: "On site", detail: anyIn ? `${crew.filter((c) => c.checkedIn).length} of ${crew.length} checked in today` : `Starts ${fmtDay(data.job.startDate)}`, state: anyIn ? "done" : "current" },
    { title: "Work in progress", detail: `Until ${fmtDay(data.job.endDate)}`, state: anyIn ? "current" : "upcoming" },
    { title: "Completed", detail: "Builder marks the job done", state: "upcoming" },
  ];
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${site.lat},${site.lng}`;

  return (
    <>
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

          <Kiosk data={data} fix={pos} locationOk={locationOk} locationHint={locationHint} />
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
