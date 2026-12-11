"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { LogoMark } from "./logo";

export interface TabItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Render as a filled "+" style action on phones */
  emphasis?: boolean;
  /** Match only the exact path (for index tabs) */
  exact?: boolean;
  /** Extra path prefixes that keep this tab highlighted (e.g. a sub-page reached from the tab) */
  alsoActive?: string[];
}

function isActive(pathname: string, item: TabItem) {
  if (item.alsoActive?.some((p) => pathname === p || pathname.startsWith(p + "/"))) return true;
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(item.href + "/");
}

/**
 * Bottom tab bar on phones/tablets, left sidebar from 1024px.
 */
export function TabBar({
  items,
  roleLabel,
  hiddenOnMobile,
}: {
  items: TabItem[];
  roleLabel: string;
  hiddenOnMobile?: boolean;
}) {
  const pathname = usePathname();
  return (
    <>
      {/* Phone / tablet: bottom bar */}
      <nav
        aria-label="Primary"
        className={cn(
          "glass fixed inset-x-0 bottom-0 z-40 border-t border-separator pb-safe px-safe lg:hidden",
          hiddenOnMobile && "hidden",
        )}
      >
        <ul className="mx-auto flex h-[var(--tabbar-h)] max-w-xl items-stretch">
          {items.map((item) => {
            const active = isActive(pathname, item);
            const Icon = item.icon;
            return (
              <li key={item.href} className="flex-1">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className="flex h-full min-w-11 flex-col items-center justify-center gap-0.5 outline-none"
                >
                  {item.emphasis ? (
                    <motion.span
                      whileTap={{ scale: 0.92 }}
                      className="grid size-8 place-items-center rounded-full bg-primary text-on-primary shadow-[0_2px_6px_rgba(194,65,12,0.4)]"
                    >
                      <Icon className="size-5" strokeWidth={2.5} aria-hidden />
                    </motion.span>
                  ) : (
                    <Icon
                      className={cn("size-[25px]", active ? "text-primary-ink" : "text-label-2")}
                      strokeWidth={active ? 2.25 : 1.75}
                      aria-hidden
                    />
                  )}
                  <span
                    className={cn(
                      "text-[10px] font-medium leading-3 tracking-normal",
                      active || item.emphasis ? "text-primary-ink" : "text-label-2",
                    )}
                  >
                    {item.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Desktop: sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[var(--sidebar-w)] flex-col border-r border-separator bg-card lg:flex">
        <div className="flex items-center gap-3 px-5 pb-6 pt-7">
          <LogoMark size={40} />
          <div className="leading-tight">
            <div className="text-headline">LabourNet</div>
            <div className="text-footnote text-label-2">{roleLabel}</div>
          </div>
        </div>
        <nav aria-label="Primary" className="flex-1 px-3">
          <ul className="space-y-1">
            {items.map((item) => {
              const active = isActive(pathname, item);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-11 items-center gap-3 rounded-[10px] px-3 text-callout font-medium outline-none transition-colors",
                      active
                        ? "bg-primary-tint text-primary-ink"
                        : "text-label hover:bg-fill",
                    )}
                  >
                    <Icon className="size-[22px]" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="px-5 pb-6 text-footnote text-label-3">Kochi pilot · v0.1</div>
      </aside>
    </>
  );
}
