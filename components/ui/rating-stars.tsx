"use client";

import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export function RatingStars({
  value,
  size = 16,
  showValue,
  count,
  onChange,
  className,
}: {
  value: number;
  size?: number;
  showValue?: boolean;
  count?: number;
  onChange?: (v: number) => void;
  className?: string;
}) {
  const stars = [1, 2, 3, 4, 5];
  return (
    <span
      className={cn("inline-flex items-center gap-1", className)}
      role={onChange ? "radiogroup" : "img"}
      aria-label={`Rated ${value.toFixed(1)} out of 5`}
    >
      <span className="inline-flex">
        {stars.map((i) => {
          const fill = Math.max(0, Math.min(1, value - (i - 1)));
          const star = (
            <span className="relative inline-block" style={{ width: size, height: size }}>
              <Star
                width={size}
                height={size}
                className="absolute inset-0 text-label-3"
                strokeWidth={1.75}
                aria-hidden
              />
              <span
                className="absolute inset-0 overflow-hidden"
                style={{ width: `${fill * 100}%` }}
              >
                <Star
                  width={size}
                  height={size}
                  className="text-[#F59E0B]"
                  fill="#F59E0B"
                  strokeWidth={1.75}
                  aria-hidden
                />
              </span>
            </span>
          );
          return onChange ? (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={Math.round(value) === i}
              aria-label={`${i} star${i > 1 ? "s" : ""}`}
              onClick={() => onChange(i)}
              className="grid size-11 place-items-center"
            >
              {star}
            </button>
          ) : (
            <span key={i}>{star}</span>
          );
        })}
      </span>
      {showValue && <span className="text-subhead font-semibold tabular-nums text-label">{value.toFixed(1)}</span>}
      {count !== undefined && <span className="text-footnote text-label-2">({count})</span>}
    </span>
  );
}
