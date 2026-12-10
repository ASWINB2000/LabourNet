"use client";

import { useMapContext } from "./map-context";
import { useCircleLayer } from "./use-circle-layer";

const COLORS = {
  light: { teal: "#0F766E", primary: "#C2410C" },
  dark: { teal: "#14B8A6", primary: "#EA580C" },
};

/** Translucent circle with a dashed outline: teal when inside the fence, laterite when outside. */
export function GeofenceCircle({
  lat,
  lng,
  radiusM,
  inside = true,
}: {
  lat: number;
  lng: number;
  radiusM: number;
  inside?: boolean;
}) {
  const { scheme } = useMapContext();
  const color = inside ? COLORS[scheme].teal : COLORS[scheme].primary;
  useCircleLayer("geofence", { lat, lng }, radiusM, {
    fillColor: color,
    fillOpacity: scheme === "dark" ? 0.2 : 0.16,
    lineColor: color,
    lineOpacity: 0.95,
    lineWidth: 2,
    dash: [2, 2],
  });
  return null;
}
