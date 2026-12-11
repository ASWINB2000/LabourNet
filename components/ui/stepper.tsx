"use client";

import { Minus, Plus } from "lucide-react";
import { motion } from "motion/react";
import { cn, haptic } from "@/lib/utils";
import { pressSpring } from "./button";

export function Stepper({
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  label,
  format,
  className,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  format?: (v: number) => string;
  className?: string;
}) {
  const set = (v: number) => {
    const next = Math.min(max, Math.max(min, v));
    if (next !== value) {
      haptic(10);
      onChange(next);
    }
  };
  const btn =
    "grid size-11 place-items-center rounded-full bg-fill text-label outline-none disabled:opacity-30";
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("inline-flex items-center gap-1", className)}
    >
      <motion.button
        type="button"
        aria-label={`Decrease ${label}`}
        className={btn}
        disabled={value <= min}
        onClick={() => set(value - step)}
        whileTap={{ scale: 0.92 }}
        transition={pressSpring}
      >
        <Minus className="size-5" strokeWidth={2.25} aria-hidden />
      </motion.button>
      <output
        aria-live="polite"
        className="min-w-14 text-center text-title-3 font-semibold tabular-nums"
      >
        {format ? format(value) : value}
      </output>
      <motion.button
        type="button"
        aria-label={`Increase ${label}`}
        className={cn(btn, "bg-primary-tint text-primary-ink")}
        disabled={value >= max}
        onClick={() => set(value + step)}
        whileTap={{ scale: 0.92 }}
        transition={pressSpring}
      >
        <Plus className="size-5" strokeWidth={2.25} aria-hidden />
      </motion.button>
    </div>
  );
}
