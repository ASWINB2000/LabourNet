"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function InsetGroupedList({
  header,
  footer,
  children,
  className,
}: {
  header?: string;
  footer?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("w-full", className)}>
      {header && (
        <h3 className="px-4 pb-1.5 text-footnote font-medium uppercase tracking-wide text-label-2">
          {header}
        </h3>
      )}
      <div className="overflow-hidden rounded-card bg-card shadow-card">{children}</div>
      {footer && <p className="px-4 pt-1.5 text-footnote text-label-2">{footer}</p>}
    </section>
  );
}

export function ListRow({
  icon: Icon,
  iconColor = "#C2410C",
  title,
  subtitle,
  value,
  trailing,
  chevron,
  href,
  onClick,
  destructive,
  className,
}: {
  icon?: LucideIcon;
  iconColor?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  value?: ReactNode;
  trailing?: ReactNode;
  chevron?: boolean;
  href?: string;
  onClick?: () => void;
  destructive?: boolean;
  className?: string;
}) {
  const interactive = !!(href || onClick);
  const cls = cn(
    "relative flex w-full items-center gap-3 pl-4 pr-3 text-left outline-none",
    subtitle ? "min-h-[60px] py-2" : "min-h-[52px] py-1.5",
    interactive && "transition-colors active:bg-fill",
    // inset separator
    "after:absolute after:bottom-0 after:right-0 after:h-px after:bg-separator after:content-[''] last:after:hidden",
    Icon ? "after:left-[60px]" : "after:left-4",
    className,
  );
  const body = (
    <>
      {Icon && (
        <span
          className="grid size-8 shrink-0 place-items-center rounded-[8px] text-white"
          style={{ background: iconColor }}
        >
          <Icon className="size-[18px]" strokeWidth={2} aria-hidden />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block truncate text-body",
            destructive ? "text-danger-ink" : "text-label",
          )}
        >
          {title}
        </span>
        {subtitle && <span className="block truncate text-footnote text-label-2">{subtitle}</span>}
      </span>
      {value && <span className="shrink-0 text-body text-label-2">{value}</span>}
      {trailing}
      {(chevron ?? (href || onClick ? true : false)) && !trailing && (
        <ChevronRight className="size-5 shrink-0 text-label-3" strokeWidth={2.25} aria-hidden />
      )}
    </>
  );
  if (href) {
    return (
      <Link href={href} className={cls}>
        {body}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cls}>
        {body}
      </button>
    );
  }
  return <div className={cls}>{body}</div>;
}
