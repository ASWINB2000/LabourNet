"use client";

import { motion } from "motion/react";
import { Camera, Check, Lock, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

export type CheckInState = "idle" | "locating" | "done";

/** The giant circular check-in control (C7). */
export function CheckInButton({
  state,
  disabled,
  label = "Check in",
  onPress,
}: {
  state: CheckInState;
  disabled?: boolean;
  label?: string;
  onPress: () => void;
}) {
  const locating = state === "locating";
  const done = state === "done";
  return (
    <div className="relative grid size-[216px] place-items-center">
      {/* animated rings */}
      {locating && (
        <>
          <span className="ln-pulse-ring absolute inset-4 rounded-full bg-primary/30" aria-hidden />
          <span
            className="ln-pulse-ring absolute inset-4 rounded-full bg-primary/30"
            style={{ animationDelay: "0.7s" }}
            aria-hidden
          />
        </>
      )}
      <svg className="absolute inset-0 -rotate-90" viewBox="0 0 216 216" aria-hidden>
        <circle cx="108" cy="108" r="102" fill="none" strokeWidth="6" className="stroke-fill-strong" />
        <motion.circle
          cx="108"
          cy="108"
          r="102"
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          className={done ? "stroke-teal" : "stroke-primary"}
          strokeDasharray={641}
          initial={{ strokeDashoffset: 641 }}
          animate={{ strokeDashoffset: done ? 0 : locating ? 120 : 641 }}
          transition={locating ? { duration: 1.3, ease: "easeInOut" } : { duration: 0.6, ease: "easeOut" }}
        />
      </svg>
      <motion.button
        type="button"
        onClick={onPress}
        disabled={disabled || done}
        aria-label={disabled ? `${label} (unavailable: you are not at the site)` : label}
        whileTap={{ scale: 0.95 }}
        animate={done ? { scale: [1, 1.08, 1] } : undefined}
        transition={{ type: "spring", stiffness: 400, damping: 22 }}
        className={cn(
          "relative z-10 flex size-[176px] flex-col items-center justify-center gap-1.5 rounded-full text-white outline-none transition-colors",
          "shadow-[0_12px_32px_rgba(194,65,12,0.35),inset_0_1px_0_rgba(255,255,255,0.25)]",
          done
            ? "bg-teal shadow-[0_12px_32px_rgba(15,118,110,0.35)]"
            : disabled
              ? "bg-fill-strong text-label-2 shadow-none"
              : "bg-gradient-to-b from-[#D9500F] to-[#B33A08]",
        )}
      >
        {done ? (
          <Check className="size-14" strokeWidth={2.5} aria-hidden />
        ) : disabled ? (
          <Lock className="size-10" strokeWidth={1.75} aria-hidden />
        ) : locating ? (
          <MapPin className="size-12 animate-bounce" strokeWidth={1.75} aria-hidden />
        ) : (
          <Camera className="size-11" strokeWidth={1.75} aria-hidden />
        )}
        <span className="text-title-3">
          {done ? "Checked in" : locating ? "Locating…" : disabled ? "Too far" : label}
        </span>
      </motion.button>
    </div>
  );
}
