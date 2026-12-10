import type { CSSProperties } from "react";
import {
  BrickWall,
  Grid2x2,
  Hammer,
  HardHat,
  Layers,
  PaintRoller,
  Rows3,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { TradeSlug } from "@/lib/types";
import { tradeById } from "@/lib/trades";
import { cn } from "@/lib/utils";

export const tradeIcons: Record<TradeSlug, LucideIcon> = {
  mason: BrickWall,
  helper: HardHat,
  plasterer: Layers,
  tiler: Grid2x2,
  "bar-bender": Rows3,
  carpenter: Hammer,
  painter: PaintRoller,
  electrician: Zap,
  plumber: Wrench,
};

const sizes = {
  xs: { box: "size-7 rounded-[8px]", icon: "size-4" },
  sm: { box: "size-9 rounded-[10px]", icon: "size-5" },
  md: { box: "size-12 rounded-[14px]", icon: "size-6" },
  lg: { box: "size-14 rounded-[16px]", icon: "size-7" },
};

/** Soft tinted rounded square holding a trade icon. */
export function TradeIcon({
  trade,
  size = "md",
  className,
}: {
  trade: TradeSlug;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const Icon = tradeIcons[trade];
  const s = sizes[size];
  return (
    <span
      aria-hidden
      className={cn("inline-grid shrink-0 place-items-center", s.box, className)}
      style={
        {
          "--t": tradeById(trade).tint,
          background: "color-mix(in srgb, var(--t) 15%, transparent)",
          color: "var(--t)",
        } as CSSProperties
      }
    >
      <Icon className={s.icon} strokeWidth={1.9} />
    </span>
  );
}
