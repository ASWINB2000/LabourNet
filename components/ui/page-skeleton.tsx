import { cn } from "@/lib/utils";
import { Skeleton, SkeletonCard } from "./skeleton";

/** Loading state for a large-title screen: title block plus a stack of card placeholders. */
export function PageSkeleton({ cards = 3, grid = false, className }: { cards?: number; grid?: boolean; className?: string }) {
  return (
    <div aria-busy="true" aria-label="Loading" role="status">
      <div className="gutter mx-auto w-full max-w-[1120px] pb-3 pt-[calc(env(safe-area-inset-top)+56px)]">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="mt-2 h-4 w-36" />
      </div>
      <div className={cn("gutter mx-auto w-full max-w-[1120px] pb-10 pt-2", grid ? "grid gap-3 lg:grid-cols-2" : "space-y-3", className)}>
        {Array.from({ length: cards }, (_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    </div>
  );
}
