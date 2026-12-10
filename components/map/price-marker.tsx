"use client";

import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { useMarker } from "./use-marker";

/** Rounded price pill. Selected = filled laterite, scaled up and raised above its neighbours. */
export function PriceMarker({
  lat,
  lng,
  label,
  selected = false,
  highlighted = false,
  onSelect,
  ariaLabel,
  offset,
}: {
  lat: number;
  lng: number;
  label: string;
  selected?: boolean;
  /** Hover highlight (desktop list) */
  highlighted?: boolean;
  onSelect?: () => void;
  ariaLabel?: string;
  /** Pixel offset that fans the marker out of a cluster (see PriceMarkerLayer) */
  offset?: [number, number];
}) {
  // Stacking: selected above hovered above the rest. The user dot sits at 0, below every marker.
  const el = useMarker({ lat, lng, anchor: "bottom", zIndex: selected ? 40 : highlighted ? 20 : 10, offset });
  const reduce = useReducedMotion();
  const hot = selected || highlighted;
  return createPortal(
    <motion.button
      type="button"
      aria-label={ariaLabel ?? label}
      aria-pressed={selected}
      onClick={(e) => {
        e.stopPropagation();
        onSelect?.();
      }}
      initial={reduce ? false : { scale: 0.6, opacity: 0 }}
      animate={{ scale: selected ? 1.16 : highlighted ? 1.08 : 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 480, damping: 26 }}
      style={{ transformOrigin: "50% 100%" }}
      className="relative block cursor-pointer outline-none"
    >
      <span
        className={cn(
          "block h-8 min-w-[56px] whitespace-nowrap rounded-full px-3 text-center text-[15px] font-bold leading-8 tabular-nums tracking-tight shadow-[0_2px_8px_rgba(0,0,0,0.28)] ring-1 transition-colors duration-150",
          selected
            ? "bg-primary text-on-primary ring-white/90"
            : hot
              ? "bg-white text-primary-pressed ring-primary"
              : "bg-white text-black ring-black/10",
        )}
      >
        {label}
      </span>
      <span
        aria-hidden
        className={cn(
          "absolute left-1/2 top-[27px] size-[10px] -translate-x-1/2 rotate-45 rounded-[2px] transition-colors duration-150",
          selected ? "bg-primary" : "bg-white",
        )}
      />
    </motion.button>,
    el,
  );
}
