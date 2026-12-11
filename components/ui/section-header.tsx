import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function SectionHeader({
  title,
  action,
  className,
}: {
  title: string;
  action?: { label: string; href: string };
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={cn("mb-3 flex items-baseline justify-between gap-3", className)}>
      <h2 className="text-title-2 text-label">{title}</h2>
      {action && (
        <Link href={action.href} className="text-callout font-medium text-primary-ink">
          {action.label}
        </Link>
      )}
    </div>
  );
}
