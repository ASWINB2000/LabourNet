import { UserCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/** "96% show-up": checked-in worker-days over assigned worker-days, last 90 days. */
export function ShowUpBadge({ rate, className, withLabel = true }: { rate: number | null | undefined; className?: string; withLabel?: boolean }) {
  if (rate === null || rate === undefined) {
    return (
      <span className={cn("inline-flex items-center gap-1 text-caption font-semibold text-label-2", className)} title="Show-up rate appears after a team's first completed days on site">
        <UserCheck className="size-4" aria-hidden />
        New on LabourNet
      </span>
    );
  }
  const pct = Math.round(rate * 100);
  const tone = pct >= 90 ? "text-teal-ink" : pct >= 75 ? "text-warning-ink" : "text-danger-ink";
  return (
    <span
      className={cn("inline-flex items-center gap-1 text-caption font-semibold", tone, className)}
      title="Share of assigned worker-days the team turned up for, last 90 days"
      data-testid="show-up-rate"
    >
      <UserCheck className="size-4" aria-hidden />
      {pct}%{withLabel && " show-up"}
    </span>
  );
}
