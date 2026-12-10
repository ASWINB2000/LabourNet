"use client";

import type { ReactNode } from "react";
import { Crosshair, LocateFixed } from "lucide-react";
import { cn } from "@/lib/utils";

function GlassButton({
  label,
  onClick,
  active,
  children,
}: {
  label: string;
  onClick?: () => void;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        "glass grid size-11 cursor-pointer place-items-center rounded-[14px] shadow-float ring-1 ring-separator outline-none transition-transform active:scale-95",
        active ? "text-info-ink" : "text-label",
      )}
    >
      {children}
    </button>
  );
}

/** Floating glass buttons, 44px, top-right and safe-area aware. Render inside <MapView>. */
export function MapControls({
  onRecenter,
  onLocate,
  locating,
  className,
}: {
  onRecenter?: () => void;
  onLocate?: () => void;
  locating?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "absolute right-[max(12px,env(safe-area-inset-right))] top-[max(12px,env(safe-area-inset-top))] z-10 flex flex-col gap-2",
        className,
      )}
    >
      {onRecenter && (
        <GlassButton label="Recenter map" onClick={onRecenter}>
          <Crosshair className="size-[22px]" strokeWidth={1.75} aria-hidden />
        </GlassButton>
      )}
      {onLocate && (
        <GlassButton label="Show my location" onClick={onLocate} active={locating}>
          <LocateFixed className="size-[22px]" strokeWidth={1.75} aria-hidden />
        </GlassButton>
      )}
    </div>
  );
}
