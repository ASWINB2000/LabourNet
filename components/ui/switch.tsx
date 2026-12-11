"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/utils";

export function Switch({
  checked,
  onCheckedChange,
  label,
  disabled,
  className,
}: {
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => {
        haptic(8);
        onCheckedChange(!checked);
      }}
      className={cn(
        "relative inline-flex h-11 w-[51px] shrink-0 items-center outline-none disabled:opacity-40",
        className,
      )}
    >
      <span
        className={cn(
          "absolute inset-x-0 top-1/2 h-[31px] -translate-y-1/2 rounded-full transition-colors duration-200",
          checked ? "bg-teal" : "bg-fill-strong",
        )}
      />
      <motion.span
        className="absolute left-0.5 top-1/2 -mt-[13.5px] size-[27px] rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,0.25)]"
        animate={{ x: checked ? 20 : 0 }}
        whileTap={{ width: 33 }}
        transition={{ type: "spring", stiffness: 500, damping: 32 }}
      />
    </button>
  );
}
