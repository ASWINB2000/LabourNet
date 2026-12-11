"use client";

import { LocateFixed } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * One floating "locate" button (44px, top-right, safe-area aware). Render inside <MapView>.
 * The caller decides what it does: recentre on the user's position when it is known, otherwise
 * on the site or the main feature of the map.
 */
export function MapControls({
  onLocate,
  locating,
  label = "Show my location",
  className,
}: {
  onLocate: () => void;
  locating?: boolean;
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "absolute right-[max(12px,env(safe-area-inset-right))] top-[max(12px,env(safe-area-inset-top))] z-10 flex flex-col gap-2",
        className,
      )}
    >
      <button
        type="button"
        aria-label={label}
        onClick={onLocate}
        className={cn(
          "glass grid size-11 cursor-pointer place-items-center rounded-[14px] shadow-float ring-1 ring-separator outline-none transition-transform active:scale-95",
          locating ? "text-info-ink" : "text-label",
        )}
      >
        <LocateFixed className="size-[22px]" strokeWidth={1.75} aria-hidden />
      </button>
    </div>
  );
}
