"use client";

import Link from "next/link";
import { motion } from "motion/react";
import type { Trade } from "@/lib/types";
import { trades } from "@/lib/trades";
import { cn } from "@/lib/utils";
import { pressSpring } from "@/components/ui/button";
import { TradeIcon } from "./trade-icon";

const MotionLink = motion.create(Link);

export function TradeTile({
  trade,
  href,
  selected,
  onClick,
  className,
}: {
  trade: Trade;
  href?: string;
  selected?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  const cls = cn(
    "flex min-h-[104px] flex-col items-center justify-center gap-2 rounded-card bg-card px-1 py-3 text-center shadow-card outline-none transition-shadow",
    selected && "ring-2 ring-primary",
    className,
  );
  const body = (
    <>
      <TradeIcon trade={trade.slug} size="md" />
      <span className="text-footnote font-semibold leading-tight text-label">{trade.nameEn}</span>
    </>
  );
  if (href) {
    return (
      <MotionLink href={href} className={cls} whileTap={{ scale: 0.97 }} transition={pressSpring}>
        {body}
      </MotionLink>
    );
  }
  return (
    <motion.button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cls}
      whileTap={{ scale: 0.97 }}
      transition={pressSpring}
    >
      {body}
    </motion.button>
  );
}

export function TradeGrid({
  hrefFor,
  onSelect,
  selected = [],
  className,
}: {
  hrefFor?: (t: Trade) => string;
  onSelect?: (t: Trade) => void;
  selected?: string[];
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-9", className)}>
      {trades.map((t) => (
        <TradeTile
          key={t.id}
          trade={t}
          href={hrefFor?.(t)}
          onClick={onSelect ? () => onSelect(t) : undefined}
          selected={selected.includes(t.id)}
        />
      ))}
    </div>
  );
}
