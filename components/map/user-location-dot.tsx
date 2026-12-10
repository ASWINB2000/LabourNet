"use client";

import { createPortal } from "react-dom";
import { useMapContext } from "./map-context";
import { useCircleLayer } from "./use-circle-layer";
import { useMarker } from "./use-marker";

const BLUE = "#0A84FF";

/** Apple-Maps-style blue dot: white ring, soft pulse, and an accuracy halo sized in metres. */
export function UserLocationDot({ lat, lng, accuracyM }: { lat: number; lng: number; accuracyM?: number }) {
  const el = useMarker({ lat, lng, anchor: "center", zIndex: 8, pointerEvents: false });
  const { scheme } = useMapContext();
  useCircleLayer("user-accuracy", { lat, lng }, Math.max(accuracyM ?? 0, 1), {
    fillColor: BLUE,
    fillOpacity: accuracyM ? (scheme === "dark" ? 0.2 : 0.13) : 0,
    lineColor: BLUE,
    lineOpacity: accuracyM ? 0.35 : 0,
    lineWidth: 1,
  });
  return createPortal(
    <div className="relative grid size-[22px] place-items-center" role="img" aria-label="Your location">
      <span className="ln-pulse-ring absolute inset-0 rounded-full" style={{ background: "rgba(10,132,255,0.45)" }} aria-hidden />
      <span className="absolute inset-0 rounded-full bg-white shadow-[0_1px_5px_rgba(0,0,0,0.38)]" aria-hidden />
      <span className="relative size-[14px] rounded-full" style={{ background: BLUE }} aria-hidden />
    </div>,
    el,
  );
}
