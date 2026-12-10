"use client";

import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { useMarker } from "./use-marker";

/** Animated rings centred on a point, e.g. under a pin while "Notifying teams nearby…". */
export function PulseRing({
  lat,
  lng,
  size = 96,
  tone = "primary",
}: {
  lat: number;
  lng: number;
  size?: number;
  tone?: "primary" | "teal";
}) {
  const el = useMarker({ lat, lng, anchor: "center", zIndex: 2, pointerEvents: false });
  const color = tone === "teal" ? "bg-teal/30" : "bg-primary/30";
  return createPortal(
    <div className="relative" style={{ width: 0, height: 0 }} aria-hidden>
      {[0, 0.75, 1.5].map((delay) => (
        <span
          key={delay}
          className={cn("ln-pulse-ring absolute rounded-full", color)}
          style={{ width: size, height: size, left: -size / 2, top: -size / 2, animationDelay: `${delay}s` }}
        />
      ))}
    </div>,
    el,
  );
}
