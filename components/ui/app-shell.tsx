"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { TabBar, type TabItem } from "./tab-bar";

/** Role layout wrapper: tab bar / sidebar plus correctly padded content area. */
export function AppShell({
  items,
  roleLabel,
  hideTabBarOn = [],
  children,
}: {
  items: TabItem[];
  roleLabel: string;
  /** Path prefixes where the phone tab bar is hidden (full-screen flows) */
  hideTabBarOn?: string[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const hidden = hideTabBarOn.some((p) => pathname === p || pathname.startsWith(p + "/"));
  return (
    <>
      <TabBar items={items} roleLabel={roleLabel} hiddenOnMobile={hidden} />
      <div
        className={cn(
          "min-h-dvh lg:pl-[var(--sidebar-w)]",
          !hidden && "pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] lg:pb-0",
        )}
      >
        {children}
      </div>
    </>
  );
}
