"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Six-box one-time-code field. A single transparent input sits over the boxes, so SMS autofill
 * (`autocomplete="one-time-code"`), paste and the numeric keypad all work as one control.
 */
export function OtpInput({
  value,
  onChange,
  onComplete,
  disabled,
  error,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  onComplete?: (v: string) => void;
  disabled?: boolean;
  error?: boolean;
  autoFocus?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);

  return (
    <div className="relative">
      <div className="grid grid-cols-6 gap-2" aria-hidden>
        {Array.from({ length: 6 }, (_, i) => {
          const active = focused && i === Math.min(value.length, 5);
          return (
            <div
              key={i}
              className={cn(
                "grid h-14 place-items-center rounded-[12px] bg-card text-title-2 tabular-nums ring-1 ring-inset transition-shadow",
                error ? "ring-danger" : active ? "ring-2 ring-primary" : "ring-separator",
              )}
            >
              {value[i] ?? (active ? <span className="h-6 w-px animate-pulse bg-primary" /> : "")}
            </div>
          );
        })}
      </div>
      <input
        ref={ref}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, "").slice(0, 6);
          onChange(v);
          if (v.length === 6) onComplete?.(v);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={6}
        aria-label="6-digit code"
        aria-invalid={error || undefined}
        className="absolute inset-0 size-full cursor-text opacity-0"
      />
    </div>
  );
}
