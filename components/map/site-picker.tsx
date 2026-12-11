"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import { motion, useReducedMotion } from "motion/react";
import { LocateFixed, MapPin as MapPinIcon, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { formatDistance, haversineM, type LatLng } from "@/lib/geo/distance";
import { reversePlace, type Place } from "@/lib/geo/photon";
import { usePlaceSearch } from "@/lib/geo/use-place-search";
import { GeofenceCircle } from "./geofence-circle";
import { MapView } from "./map-view";
import { moveCamera } from "./map-motion";
import { PinGraphic } from "./map-pin";
import { UserLocationDot } from "./user-location-dot";

export interface SitePickerResult {
  lat: number;
  lng: number;
  address: string;
  radiusM: number;
}

interface Addr {
  title: string;
  detail: string;
  label: string;
}

const fmtCoords = (p: LatLng) => `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`;

/**
 * Uber-style site picker: the pin stays at the map centre while the map moves under it.
 * Reverse-geocodes on moveend, with Photon autocomplete search and a live geofence radius.
 */
export function SitePicker({
  initial,
  initialRadiusM = 200,
  confirmLabel = "Use this site",
  onConfirm,
}: {
  initial: LatLng;
  initialRadiusM?: number;
  confirmLabel?: string;
  onConfirm: (r: SitePickerResult) => void;
}) {
  const reduce = useReducedMotion();
  const mapRef = useRef<MapLibreMap | null>(null);
  const skipReverse = useRef<Addr | null>(null);
  const reverseCtrl = useRef<AbortController | null>(null);

  const [center, setCenter] = useState<LatLng>(initial);
  const [dragging, setDragging] = useState(false);
  const [addr, setAddr] = useState<Addr | null>(null);
  const [resolving, setResolving] = useState(true);
  const [radiusM, setRadiusM] = useState(initialRadiusM);
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [fix, setFix] = useState<(LatLng & { accuracyM: number }) | null>(null);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);
  const search = usePlaceSearch(query);

  const resolve = useCallback((p: LatLng) => {
    reverseCtrl.current?.abort();
    const ctrl = new AbortController();
    reverseCtrl.current = ctrl;
    setResolving(true);
    reversePlace(p, ctrl.signal)
      .then((place) => {
        setAddr(
          place
            ? { title: place.name, detail: place.detail || place.label, label: place.label }
            : { title: "Dropped pin", detail: fmtCoords(p), label: fmtCoords(p) },
        );
        setResolving(false);
      })
      .catch((e) => {
        if (e?.name === "AbortError") return;
        setAddr({ title: "Dropped pin", detail: fmtCoords(p), label: fmtCoords(p) });
        setResolving(false);
      });
  }, []);

  useEffect(() => () => reverseCtrl.current?.abort(), []);

  const onReady = useCallback(
    (map: MapLibreMap) => {
      mapRef.current = map;
      const sync = () => {
        const c = map.getCenter();
        setCenter({ lat: c.lat, lng: c.lng });
      };
      map.on("move", sync);
      map.on("movestart", () => setDragging(true));
      map.on("moveend", () => {
        setDragging(false);
        sync();
        const c = map.getCenter();
        if (skipReverse.current) {
          setAddr(skipReverse.current);
          setResolving(false);
          skipReverse.current = null;
        } else {
          resolve({ lat: c.lat, lng: c.lng });
        }
      });
      resolve(initial);
    },
    [initial, resolve],
  );

  const pickPlace = (p: Place) => {
    const map = mapRef.current;
    setQuery("");
    setFocused(false);
    if (!map) return;
    skipReverse.current = { title: p.name, detail: p.detail || p.label, label: p.label };
    moveCamera(map, { center: [p.lng, p.lat], zoom: 16.5, fly: true, duration: 1100 });
  };

  const locate = () => {
    setGeoMsg(null);
    if (!("geolocation" in navigator)) {
      setGeoMsg("Location is not available on this device.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracyM: pos.coords.accuracy };
        setFix(p);
        if (mapRef.current) moveCamera(mapRef.current, { center: [p.lng, p.lat], zoom: 16.5, fly: true, duration: 1000 });
      },
      (err) => setGeoMsg(err.code === 1 ? "Location permission is off. Allow it in your browser settings." : "Could not get your location."),
      { enableHighAccuracy: true, timeout: 12000 },
    );
  };

  const showResults = focused && query.trim().length >= 2;
  const busy = dragging || resolving;

  return (
    <div className="relative flex h-full min-h-[540px] flex-col bg-elevated lg:h-[min(680px,calc(86vh-72px))]">
      <div className="relative min-h-0 flex-1">
        <MapView center={initial} zoom={15.5} className="absolute inset-0" label="Pick the site location" onReady={onReady}>
          <GeofenceCircle lat={center.lat} lng={center.lng} radiusM={radiusM} inside />
          {fix && <UserLocationDot lat={fix.lat} lng={fix.lng} accuracyM={fix.accuracyM} />}
        </MapView>

        {/* Pin fixed at the centre: lifts while the map moves, drops with a shadow when idle. */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-[6]" aria-hidden>
          <motion.span
            className="absolute -left-2 -top-[3px] block h-[6px] w-4 rounded-full bg-black/40 blur-[2px]"
            animate={{ scale: dragging ? 0.6 : 1, opacity: dragging ? 0.35 : 0.85 }}
            transition={{ type: "spring", stiffness: 380, damping: 24 }}
          />
          <motion.div
            className="absolute -left-[18px] -top-[46px]"
            animate={{ y: dragging ? -16 : 0 }}
            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 520, damping: dragging ? 30 : 14 }}
          >
            <PinGraphic />
          </motion.div>
        </div>

        {/* Search */}
        <div className="absolute inset-x-3 top-3 z-10">
          <div className="glass flex h-11 items-center gap-2 rounded-[14px] px-3 shadow-float ring-1 ring-separator">
            <Search className="size-[18px] shrink-0 text-label-2" aria-hidden />
            <input
              type="search"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => window.setTimeout(() => setFocused(false), 150)}
              style={{ outline: "none" }}
              placeholder="Search for a site or area"
              aria-label="Search for a site or area"
              className="min-w-0 flex-1 bg-transparent text-body text-label outline-none placeholder:text-label-2 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="grid size-6 shrink-0 place-items-center rounded-full bg-label-3 text-white"
              >
                <X className="size-3.5" strokeWidth={3} aria-hidden />
              </button>
            )}
          </div>

          {showResults && (
            <ul
              role="listbox"
              aria-label="Search results"
              className="glass mt-2 max-h-[min(300px,45vh)] overflow-y-auto overscroll-contain rounded-[14px] shadow-float ring-1 ring-separator"
            >
              {search.results.map((p, i) => (
                <li key={p.id} role="option" aria-selected={false} className="relative">
                  <button
                    type="button"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => pickPlace(p)}
                    className="flex min-h-[56px] w-full cursor-pointer items-center gap-3 px-3 py-2 text-left outline-none active:bg-fill"
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-tint text-primary-ink">
                      <MapPinIcon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body font-medium">{p.name}</span>
                      {p.detail && <span className="block truncate text-footnote text-label-2">{p.detail}</span>}
                    </span>
                    <span className="shrink-0 text-footnote text-label-2">
                      {formatDistance(haversineM(initial, p))}
                    </span>
                  </button>
                  {i < search.results.length - 1 && (
                    <span className="absolute bottom-0 left-[56px] right-0 h-px bg-separator" aria-hidden />
                  )}
                </li>
              ))}
              {search.results.length === 0 && (
                <li className="px-4 py-4 text-subhead text-label-2">
                  {search.loading ? "Searching…" : search.error ? "Search is unavailable. Move the map instead." : "No places found."}
                </li>
              )}
            </ul>
          )}
        </div>

        <button
          type="button"
          onClick={locate}
          className="glass absolute bottom-6 left-3 z-10 inline-flex h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-subhead font-semibold text-label shadow-float ring-1 ring-separator outline-none active:scale-95"
        >
          <LocateFixed className="size-[18px] text-info-ink" aria-hidden />
          Use my location
        </button>
      </div>

      {/* Address + radius */}
      <div className="relative z-10 -mt-3 space-y-4 rounded-t-[20px] bg-elevated px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-4 shadow-[0_-6px_20px_rgba(0,0,0,0.12)]">
        <div className="flex min-h-[44px] items-start gap-3" aria-live="polite">
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-primary-tint text-primary-ink">
            <MapPinIcon className="size-[18px]" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            {busy && !addr ? (
              <div className="space-y-2 pt-1" aria-label="Finding address">
                <div className="ln-shimmer h-4 w-2/3 rounded bg-fill" />
                <div className="ln-shimmer h-3 w-1/2 rounded bg-fill" />
              </div>
            ) : (
              <div className={cn("transition-opacity", busy && "opacity-50")}>
                <div className="truncate text-headline">{addr?.title}</div>
                <div className="line-clamp-2 text-subhead text-label-2">{addr?.detail}</div>
              </div>
            )}
            {geoMsg && <p className="mt-1 text-footnote text-danger-ink">{geoMsg}</p>}
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="site-radius" className="text-subhead font-medium">
              Check-in radius
            </label>
            <span className="text-subhead font-semibold tabular-nums text-teal-ink">{radiusM} m</span>
          </div>
          <input
            id="site-radius"
            type="range"
            min={100}
            max={500}
            step={50}
            value={radiusM}
            onChange={(e) => setRadiusM(Number(e.target.value))}
            className="mt-1 h-11 w-full cursor-pointer accent-[var(--teal)]"
            aria-valuetext={`${radiusM} metres`}
          />
          <p className="-mt-1 text-footnote text-label-2">Workers can check in within this distance of the pin.</p>
        </div>

        <Button
          fullWidth
          disabled={busy || !addr}
          onClick={() =>
            addr &&
            onConfirm({ lat: center.lat, lng: center.lng, address: addr.label, radiusM })
          }
        >
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}
