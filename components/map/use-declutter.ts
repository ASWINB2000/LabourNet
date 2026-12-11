"use client";

import { useEffect, useMemo, useState } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";

export interface DeclutterPoint {
  id: string;
  lat: number;
  lng: number;
}

/** Marker footprint in CSS pixels (a price pill is about 70 x 40 including its tail). */
const W = 70;
const H = 40;

// Where to try putting a marker that collides, nearest first: sideways, then up and down.
const SLOTS: [number, number][] = [
  [0, 0],
  [W, 0],
  [-W, 0],
  [0, -H],
  [W / 2, -H],
  [-W / 2, -H],
  [W, -H],
  [-W, -H],
  [0, H],
  [W / 2, H],
  [-W / 2, H],
  [W * 1.5, 0],
  [-W * 1.5, 0],
];

/**
 * Pure placement: screen positions in, pixel offsets out. Markers are placed in the order given;
 * each takes the first slot around its own position that does not overlap one already placed.
 */
export function declutter(screen: { id: string; x: number; y: number }[]): Map<string, [number, number]> {
  const placed: { x: number; y: number }[] = [];
  const out = new Map<string, [number, number]>();
  for (const p of screen) {
    let chosen: [number, number] = [0, 0];
    for (const [dx, dy] of SLOTS) {
      const x = p.x + dx;
      const y = p.y + dy;
      if (!placed.some((q) => Math.abs(q.x - x) < W && Math.abs(q.y - y) < H)) {
        chosen = [dx, dy];
        break;
      }
    }
    placed.push({ x: p.x + chosen[0], y: p.y + chosen[1] });
    out.set(p.id, chosen);
  }
  return out;
}

/**
 * Pixel offsets that keep nearby markers from sitting on top of one another. Recomputed when the
 * zoom changes (collisions depend on zoom, not on panning) or the points change.
 */
export function useDeclutter(map: MapLibreMap, points: DeclutterPoint[]): Map<string, [number, number]> {
  const [zoomTick, setZoomTick] = useState(0);
  useEffect(() => {
    const bump = () => setZoomTick((n) => n + 1);
    map.on("zoomend", bump);
    map.on("resize", bump);
    return () => {
      map.off("zoomend", bump);
      map.off("resize", bump);
    };
  }, [map]);

  const key = points.map((p) => `${p.id}:${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join("|");
  return useMemo(() => {
    void zoomTick;
    // Top-most (northern) markers first, so the ones nearest the viewer stay put and the others fan out.
    const screen = points
      .map((p) => {
        const { x, y } = map.project([p.lng, p.lat]);
        return { id: p.id, x, y };
      })
      .sort((a, b) => a.y - b.y || a.x - b.x);
    return declutter(screen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key, zoomTick]);
}
