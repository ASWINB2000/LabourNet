import { cn } from "@/lib/utils";

/** LabourNet mark: a hard-hat dome built from bricks, on a laterite tile. */
export function LogoMark({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      role="img"
      aria-label="LabourNet"
      className={cn("shrink-0", className)}
    >
      <defs>
        <linearGradient id="ln-tile" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D9500F" />
          <stop offset="1" stopColor="#B33A08" />
        </linearGradient>
        <clipPath id="ln-dome">
          <path d="M136 322a120 120 0 0 1 240 0z" />
        </clipPath>
      </defs>
      <rect width="512" height="512" rx="116" fill="url(#ln-tile)" />
      <path d="M136 322a120 120 0 0 1 240 0z" fill="#fff" />
      <g clipPath="url(#ln-dome)" stroke="#C2410C" strokeWidth="12">
        <path d="M120 272h272M120 220h272" />
        <path d="M196 272v50M316 272v50" />
        <path d="M256 220v52" />
        <path d="M196 168v52M316 168v52" />
      </g>
      <rect x="100" y="322" width="312" height="48" rx="24" fill="#fff" />
    </svg>
  );
}
