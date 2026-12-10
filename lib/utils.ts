import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "large-title",
            "title-1",
            "title-2",
            "title-3",
            "headline",
            "body",
            "callout",
            "subhead",
            "footnote",
            "caption",
          ],
        },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** 1234567 -> "12,34,567" */
export function formatIndian(n: number): string {
  return inr.format(Math.round(n));
}

/** 1234567 -> "₹12,34,567" */
export function formatINR(n: number): string {
  return `₹${formatIndian(n)}`;
}

export function haptic(ms = 10) {
  if (typeof navigator !== "undefined") navigator.vibrate?.(ms);
}

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** "2026-12-14" -> "14 Dec" */
export function formatDay(iso: string): string {
  return dateFmt.format(new Date(iso + "T00:00:00Z"));
}

export function daysBetween(a: string, b: string): number {
  const ms = new Date(b + "T00:00:00Z").getTime() - new Date(a + "T00:00:00Z").getTime();
  return Math.max(1, Math.round(ms / 86_400_000) + 1);
}
