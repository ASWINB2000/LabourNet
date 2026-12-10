"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface MapPin {
  id: string;
  x: number; // percent
  y: number; // percent
  label?: string;
  tone?: "primary" | "teal" | "gray";
  selected?: boolean;
  /** Pulsing ring (e.g. a job that's notifying teams) */
  pulse?: boolean;
}

/**
 * A stylised static map: no tiles, no network. Soft street grid, a river band, parks,
 * labelled areas and tappable pins.
 */
export function StaticMap({
  pins = [],
  onPinClick,
  className,
  labels = true,
  children,
}: {
  pins?: MapPin[];
  onPinClick?: (id: string) => void;
  className?: string;
  labels?: boolean;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn("relative isolate overflow-hidden bg-[var(--map-land)]", className)}
      role="img"
      aria-label="Map of Kochi"
    >
      <svg
        className="absolute inset-0 size-full"
        viewBox="0 0 800 600"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden
      >
        <rect width="800" height="600" fill="var(--map-land)" />
        {/* city blocks tint */}
        <g fill="var(--map-land-2)">
          <rect x="40" y="40" width="140" height="90" rx="10" />
          <rect x="230" y="60" width="110" height="70" rx="10" />
          <rect x="450" y="40" width="160" height="100" rx="10" />
          <rect x="640" y="70" width="120" height="110" rx="10" />
          <rect x="70" y="300" width="130" height="110" rx="10" />
          <rect x="520" y="330" width="170" height="120" rx="10" />
          <rect x="300" y="440" width="150" height="100" rx="10" />
        </g>
        {/* parks */}
        <g fill="var(--map-park)">
          <rect x="250" y="200" width="120" height="80" rx="22" />
          <rect x="560" y="210" width="90" height="70" rx="20" />
          <rect x="90" y="470" width="110" height="70" rx="22" />
        </g>
        {/* river / backwater */}
        <path
          d="M-20 430 C 120 400, 210 330, 330 350 S 520 470, 640 400 S 760 300, 830 330 L 830 410 C 770 380, 700 480, 620 490 S 440 560, 320 440 S 140 480, -20 510 Z"
          fill="var(--map-water)"
        />
        {/* minor streets */}
        <g stroke="var(--map-road)" strokeWidth="9" strokeLinecap="round" fill="none">
          {[100, 190, 280, 370].map((y) => (
            <path key={`h${y}`} d={`M-20 ${y} L 820 ${y + 14}`} />
          ))}
          {[60, 170, 290, 410, 530, 650, 740].map((x) => (
            <path key={`v${x}`} d={`M${x} -20 L ${x + 22} 620`} />
          ))}
        </g>
        {/* major roads */}
        <g stroke="var(--map-road-edge)" strokeWidth="19" strokeLinecap="round" fill="none">
          <path d="M-20 250 C 200 230, 380 300, 820 200" />
          <path d="M480 -20 C 470 200, 520 380, 470 620" />
        </g>
        <g stroke="var(--map-road-major)" strokeWidth="15" strokeLinecap="round" fill="none">
          <path d="M-20 250 C 200 230, 380 300, 820 200" />
          <path d="M480 -20 C 470 200, 520 380, 470 620" />
        </g>
        {labels && (
          <g
            fill="var(--map-label)"
            fontSize="17"
            fontWeight="600"
            letterSpacing="1.5"
            fontFamily="inherit"
          >
            <text x="400" y="172">KAKKANAD</text>
            <text x="290" y="392">EDAPPALLY</text>
            <text x="90" y="262" fontSize="13" fontWeight="500" letterSpacing="1">NH 66</text>
            <text x="500" y="560" fontSize="13" fontWeight="500" letterSpacing="1" fill="var(--map-label)">VYTTILA</text>
            <text x="590" y="448" fontSize="14" fontStyle="italic" fontWeight="500" letterSpacing="3" opacity="0.8">BACKWATER</text>
          </g>
        )}
      </svg>

      {pins.map((p) => (
        <MapPinMarker key={p.id} pin={p} onClick={onPinClick} />
      ))}
      {children}
    </div>
  );
}

function MapPinMarker({ pin, onClick }: { pin: MapPin; onClick?: (id: string) => void }) {
  const tone = pin.tone ?? "primary";
  const color = tone === "teal" ? "bg-teal" : tone === "gray" ? "bg-label-2" : "bg-primary";
  const ring = tone === "teal" ? "bg-teal/40" : "bg-primary/40";
  const inner = (
    <>
      {pin.pulse && (
        <>
          <span className={cn("ln-pulse-ring absolute left-[18px] top-0 -ml-10 -mt-10 size-20 rounded-full", ring)} aria-hidden />
          <span
            className={cn("ln-pulse-ring absolute left-[18px] top-0 -ml-10 -mt-10 size-20 rounded-full", ring)}
            style={{ animationDelay: "1.1s" }}
            aria-hidden
          />
        </>
      )}
      <span
        className={cn(
          "relative grid size-9 place-items-center rounded-full rounded-br-none text-white shadow-[0_3px_8px_rgba(0,0,0,0.3)] ring-2 ring-white transition-transform",
          color,
          pin.selected && "scale-125",
        )}
        style={{ transform: `translateY(-121%) rotate(45deg) ${pin.selected ? "scale(1.2)" : ""}` }}
      >
        <span className="size-3 -rotate-45 rounded-full bg-white" />
      </span>
      {pin.label && (
        <span className="absolute left-[18px] top-1.5 -translate-x-1/2 whitespace-nowrap rounded-full bg-card px-2 py-0.5 text-caption font-semibold text-label shadow-card ring-1 ring-separator">
          {pin.label}
        </span>
      )}
    </>
  );
  const style = { left: `${pin.x}%`, top: `${pin.y}%` };
  const base = "absolute z-10 -ml-[18px] size-0";
  if (onClick) {
    return (
      <button
        type="button"
        aria-label={pin.label ?? "Map pin"}
        onClick={() => onClick(pin.id)}
        className={cn(base, "cursor-pointer outline-none")}
        style={style}
      >
        {inner}
      </button>
    );
  }
  return (
    <span className={base} style={style}>
      {inner}
    </span>
  );
}
