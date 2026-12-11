"use client";

import { createContext, useContext } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import type { Scheme } from "@/lib/geo/map-style";

export interface MapContextValue {
  map: MapLibreMap;
  /** The maplibre-gl module, handed down so marker components never import it themselves. */
  maplibregl: typeof import("maplibre-gl");
  /** Bumps every time the style is (re)loaded, e.g. on a light/dark switch. Layers re-add themselves. */
  styleVersion: number;
  scheme: Scheme;
}

export const MapContext = createContext<MapContextValue | null>(null);

export function useMapContext(): MapContextValue {
  const ctx = useContext(MapContext);
  if (!ctx) throw new Error("Map components must be rendered inside <MapView>");
  return ctx;
}

/** The live maplibre instance (inside <MapView> children). */
export const useMap = () => useMapContext().map;
