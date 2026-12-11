"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TimelineStep {
  title: string;
  detail?: string;
  state: "done" | "current" | "upcoming";
}

export function Timeline({ steps, className }: { steps: TimelineStep[]; className?: string }) {
  return (
    <ol className={cn("relative", className)}>
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        return (
          <li key={s.title} className="relative flex gap-3.5 pb-5 last:pb-0" aria-current={s.state === "current" ? "step" : undefined}>
            {!last && (
              <span
                aria-hidden
                className={cn(
                  "absolute left-[11px] top-6 bottom-0 w-0.5 rounded-full",
                  s.state === "done" ? "bg-teal" : "bg-fill-strong",
                )}
              />
            )}
            <span className="relative mt-0.5 grid size-6 shrink-0 place-items-center">
              {s.state === "done" && (
                <span className="grid size-6 place-items-center rounded-full bg-teal text-white">
                  <Check className="size-3.5" strokeWidth={3} aria-hidden />
                </span>
              )}
              {s.state === "current" && (
                <>
                  <span className="ln-pulse-ring absolute size-6 rounded-full bg-primary/40" aria-hidden />
                  <span className="relative size-6 rounded-full border-[6px] border-primary bg-card" />
                </>
              )}
              {s.state === "upcoming" && (
                <span className="size-6 rounded-full border-2 border-fill-strong bg-card" />
              )}
            </span>
            <div className="min-w-0 pt-px">
              <div
                className={cn(
                  "text-body font-semibold",
                  s.state === "upcoming" ? "text-label-2" : "text-label",
                )}
              >
                {s.title}
              </div>
              {s.detail && <div className="text-footnote text-label-2">{s.detail}</div>}
            </div>
            <span className="sr-only">
              {s.state === "done" ? "Completed" : s.state === "current" ? "In progress" : "Upcoming"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
