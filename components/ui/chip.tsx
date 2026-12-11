"use client";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { motion } from "motion/react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { pressSpring } from "./button";

export function Chip({
  icon: Icon,
  children,
  className,
}: {
  icon?: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-input bg-fill px-2.5 text-footnote font-medium text-label-2",
        className,
      )}
    >
      {Icon && <Icon className="size-3.5" aria-hidden />}
      {children}
    </span>
  );
}

export function FilterChip({
  selected,
  onToggle,
  children,
  icon: Icon,
  className,
}: {
  selected: boolean;
  onToggle: () => void;
  children: ReactNode;
  icon?: LucideIcon;
  className?: string;
}) {
  return (
    <motion.button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      whileTap={{ scale: 0.96 }}
      transition={pressSpring}
      className={cn(
        // 36px visual chip, 44px hit area
        "relative inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-subhead font-medium outline-none",
        "after:absolute after:inset-x-0 after:-inset-y-1 after:content-['']",
        selected
          ? "bg-primary text-on-primary"
          : "bg-card text-label shadow-card ring-1 ring-inset ring-separator",
        className,
      )}
    >
      {selected && !Icon && <Check className="size-4" strokeWidth={2.5} aria-hidden />}
      {Icon && <Icon className="size-4" aria-hidden />}
      {children}
    </motion.button>
  );
}
