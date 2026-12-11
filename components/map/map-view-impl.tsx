"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibregl from "maplibre-gl";
import type { Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/lib/hooks";
import { ATTRIBUTION, loadBrandStyle, type Scheme } from "@/lib/geo/map-style";
import { StaticMap } from "@/components/domain/static-map";
import { MapContext, type MapContextValue } from "./map-context";
import { moveCamera } from "./map-motion";
import type { MapViewProps } from "./types";

// maplibre-gl v6 resolves its worker relative to the library file; serve a copy from /public instead.
maplibregl.setWorkerUrl(`${window.location.origin}/vendor/maplibre/maplibre-gl-worker.mjs`);

let webglOk: boolean | undefined;
function supportsWebGL(): boolean {
  if (webglOk === undefined) {
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl2") ?? c.getContext("webgl");
      webglOk = !!gl;
      (gl as WebGLRenderingContext | null)?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      webglOk = false;
    }
  }
  return webglOk;
}

type MapState = "loading" | "busy" | "idle" | "fallback";

export default function MapViewImpl({
  center,
  zoom = 14,
  interactive = true,
  cooperativeGestures = false,
  label = "Map of Kochi",
  onReady,
  fallback,
  children,
}: MapViewProps) {
  const dark = useMediaQuery("(prefers-color-scheme: dark)");
  const scheme: Scheme = dark ? "dark" : "light";
  const webgl = useMemo(() => supportsWebGL(), []);

  const wrapRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [styleVersion, setStyleVersion] = useState(0);

  // Latest props/values for the one-time map creation.
  const init = useRef({ center, zoom, interactive, cooperativeGestures, scheme, onReady });
  useEffect(() => {
    init.current = { center, zoom, interactive, cooperativeGestures, scheme, onReady };
  });

  const setState = (s: MapState) => {
    if (wrapRef.current) wrapRef.current.dataset.mapState = s;
  };

  useEffect(() => {
    if (!webgl) return;
    let cancelled = false;
    let created: MapLibreMap | null = null;
    let timeout = 0;

    loadBrandStyle(init.current.scheme)
      .then((style) => {
        if (cancelled || !hostRef.current) return;
        const o = init.current;
        const m = new maplibregl.Map({
          container: hostRef.current,
          style,
          center: [o.center.lng, o.center.lat],
          zoom: o.zoom,
          interactive: o.interactive,
          cooperativeGestures: o.cooperativeGestures,
          attributionControl: false,
          maxPitch: 0,
          dragRotate: false,
          fadeDuration: 150,
        });
        created = m;
        m.touchZoomRotate?.disableRotation();
        m.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: ATTRIBUTION }), "bottom-right");

        // Phones and small previews start with the compact "i" button; wide, tall maps show the
        // text until the first gesture (MapLibre collapses it then).
        const collapseAttribution = () => {
          const el = hostRef.current?.querySelector(".maplibregl-ctrl-attrib");
          const box = hostRef.current;
          if (!el || !box || (box.clientHeight >= 320 && box.clientWidth > 640)) return;
          el.classList.remove("maplibregl-compact-show");
          el.removeAttribute("open");
        };
        m.once("idle", collapseAttribution);

        m.on("load", () => {
          collapseAttribution();
          window.clearTimeout(timeout);
          setReady(true);
          o.onReady?.(m);
        });
        m.on("idle", () => setState("idle"));
        for (const ev of ["movestart", "zoomstart", "dataloading"] as const) m.on(ev, () => setState("busy"));
        // Tile errors (offline) must not hide a map that did load, so only treat style failures as fatal.
        m.on("error", (e) => {
          if (!m.loaded() && /style|sprite|glyph/i.test(String(e?.error?.message ?? ""))) setFailed(true);
        });
        timeout = window.setTimeout(() => {
          if (!m.loaded()) setFailed(true);
        }, 20000);
        setMap(m);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      created?.remove();
      setMap(null);
      setReady(false);
    };
  }, [webgl]);

  // Light/dark switch: recolour the same style. Layers added by children re-add on styleVersion.
  const appliedScheme = useRef(scheme);
  useEffect(() => {
    if (!map || appliedScheme.current === scheme) return;
    appliedScheme.current = scheme;
    let live = true;
    loadBrandStyle(scheme)
      .then((style) => {
        if (!live) return;
        map.once("style.load", () => setStyleVersion((v) => v + 1));
        map.setStyle(style, { diff: false });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [map, scheme]);

  // Follow the `center` prop after the first render.
  const lat = center.lat;
  const lng = center.lng;
  const lastCenter = useRef(`${lat},${lng}`);
  useEffect(() => {
    if (!map || !ready) return;
    const k = `${lat},${lng}`;
    if (k === lastCenter.current) return;
    lastCenter.current = k;
    moveCamera(map, { center: [lng, lat], fly: true, duration: 900 });
  }, [map, ready, lat, lng]);

  const ctx = useMemo<MapContextValue | null>(
    () => (map && ready ? { map, maplibregl, styleVersion, scheme } : null),
    [map, ready, styleVersion, scheme],
  );

  if (!webgl || failed) {
    return (
      <div className="absolute inset-0" data-map-state="fallback">
        {fallback ?? <StaticMap className="absolute inset-0" />}
      </div>
    );
  }

  return (
    <div
      ref={wrapRef}
      className="ln-map absolute inset-0"
      data-map-state="loading"
      role="group"
      aria-label={label}
    >
      <div className="absolute inset-0">
        <div ref={hostRef} className="size-full" />
      </div>
      {ctx && <MapContext.Provider value={ctx}>{children}</MapContext.Provider>}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 z-[5] transition-opacity duration-500",
          ready ? "opacity-0" : "opacity-100",
        )}
      >
        <div className="ln-shimmer size-full bg-[var(--map-land)]" />
      </div>
    </div>
  );
}
