"use client";

import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { useMarker } from "./use-marker";

/** Teardrop pin body, tip at the bottom centre. Shared with the SitePicker's fixed centre pin. */
export function PinGraphic({ tone = "primary", className }: { tone?: "primary" | "teal"; className?: string }) {
  const fill = tone === "teal" ? "var(--teal)" : "var(--primary)";
  return (
    <svg
      viewBox="0 0 36 46"
      className={cn("block h-[46px] w-9 drop-shadow-[0_2px_3px_rgba(0,0,0,0.32)]", className)}
      aria-hidden
    >
      <path
        d="M18 45C18 45 3 30 3 17.5a15 15 0 0 1 30 0C33 30 18 45 18 45Z"
        fill={fill}
        stroke="#fff"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="17.5" r="5.5" fill="#fff" />
    </svg>
  );
}

/** Brand laterite pin with an optional label pill below the tip. Drops in with a spring. */
export function MapPin({
  lat,
  lng,
  label,
  tone = "primary",
  size = "md",
  zIndex = 5,
}: {
  lat: number;
  lng: number;
  label?: string;
  tone?: "primary" | "teal";
  /** sm = thumbnails */
  size?: "md" | "sm";
  zIndex?: number;
}) {
  const el = useMarker({ lat, lng, anchor: "bottom", zIndex });
  const reduce = useReducedMotion();
  return createPortal(
    <motion.div
      className="relative"
      initial={reduce ? false : { y: -36, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: "spring", stiffness: 420, damping: 18, mass: 0.8 }}
    >
      <PinGraphic tone={tone} className={size === "sm" ? "h-[34px] w-[27px]" : undefined} />
      {label && (
        <span className="absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap rounded-full bg-card px-2.5 py-1 text-caption font-semibold text-label shadow-float ring-1 ring-separator">
          {label}
        </span>
      )}
    </motion.div>,
    el,
  );
}
