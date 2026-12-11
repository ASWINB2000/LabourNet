"use client";

import { useEffect, useRef } from "react";
import type { PaddingOptions } from "maplibre-gl";
import type { LatLng } from "@/lib/geo/distance";
import { useMapContext } from "./map-context";
import { moveCamera } from "./map-motion";

/** Fits the camera around a set of points. The first fit jumps, later ones animate. */
export function MapFit({
  points,
  padding = 48,
  maxZoom = 16.5,
}: {
  points: LatLng[];
  padding?: number | PaddingOptions;
  maxZoom?: number;
}) {
  const { map } = useMapContext();
  const latest = useRef({ points, padding, maxZoom });
  useEffect(() => {
    latest.current = { points, padding, maxZoom };
  });
  const first = useRef(true);
  const key = `${points.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join("|")}#${JSON.stringify(padding)}`;

  useEffect(() => {
    const { points: pts, padding: pad, maxZoom: mz } = latest.current;
    if (!pts.length) return;
    const lngs = pts.map((p) => p.lng);
    const lats = pts.map((p) => p.lat);
    const bounds: [[number, number], [number, number]] = [
      [Math.min(...lngs), Math.min(...lats)],
      [Math.max(...lngs), Math.max(...lats)],
    ];
    const cam = map.cameraForBounds(bounds, { padding: pad, maxZoom: mz });
    if (!cam) return;
    moveCamera(map, {
      center: cam.center,
      zoom: cam.zoom,
      duration: first.current ? 0 : 700,
    });
    first.current = false;
  }, [map, key]);

  return null;
}
