import { BadgeCheck, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/** ID verified (checked by ops) and Athidhi Kerala registered, shown on crew rows. */
export function WorkerBadges({ idVerified, athidhiVerified, className }: { idVerified?: boolean; athidhiVerified?: boolean; className?: string }) {
  if (!idVerified && !athidhiVerified) return null;
  return (
    <span className={cn("flex flex-wrap items-center gap-x-2 gap-y-0.5", className)}>
      {idVerified && (
        <span className="inline-flex items-center gap-0.5 text-caption font-semibold text-teal-ink">
          <BadgeCheck className="size-3.5" aria-hidden /> ID verified
        </span>
      )}
      {athidhiVerified && (
        <span className="inline-flex items-center gap-0.5 text-caption font-semibold text-info-ink">
          <ShieldCheck className="size-3.5" aria-hidden /> Athidhi registered
        </span>
      )}
    </span>
  );
}
