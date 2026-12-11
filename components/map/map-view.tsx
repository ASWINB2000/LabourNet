"use client";

import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";
import type { MapViewProps } from "./types";

const Lazy = dynamic<MapViewProps>(() => import("./map-view-impl"), {
  ssr: false,
  loading: () => (
    <div aria-hidden className="absolute inset-0">
      <div className="ln-shimmer size-full bg-[var(--map-land)]" />
    </div>
  ),
});

/**
 * Base map (OpenFreeMap tiles, MapLibre GL). maplibre-gl and its CSS are loaded lazily,
 * only on screens that render a map. The outer box owns sizing and rounded corners.
 */
export function MapView({ className, ...props }: MapViewProps) {
  return (
    <div className={cn("relative isolate overflow-hidden bg-[var(--map-land)]", className)}>
      <Lazy {...props} />
    </div>
  );
}

export type { MapViewProps };
