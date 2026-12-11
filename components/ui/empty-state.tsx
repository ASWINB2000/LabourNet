import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-8 py-14 text-center", className)}>
      <div className="mb-5 grid size-20 place-items-center rounded-full bg-primary-tint text-primary-ink">
        <Icon className="size-9" strokeWidth={1.6} aria-hidden />
      </div>
      <h2 className="text-title-3 text-label">{title}</h2>
      {description && <p className="mt-2 max-w-xs text-callout text-label-2">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
