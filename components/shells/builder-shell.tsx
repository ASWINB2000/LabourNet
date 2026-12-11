"use client";

import type { ReactNode } from "react";
import { BriefcaseBusiness, House, Plus, UserRound, Wallet } from "lucide-react";
import { AppShell } from "@/components/ui/app-shell";
import type { TabItem } from "@/components/ui/tab-bar";

const items: TabItem[] = [
  { href: "/b", label: "Home", icon: House, exact: true },
  { href: "/b/jobs", label: "Jobs", icon: BriefcaseBusiness },
  { href: "/b/post", label: "Post", icon: Plus, emphasis: true },
  { href: "/b/payments", label: "Payments", icon: Wallet },
  { href: "/b/account", label: "Account", icon: UserRound },
];

export function BuilderShell({ children }: { children: ReactNode }) {
  return (
    <AppShell items={items} roleLabel="Builder" hideTabBarOn={["/b/post"]}>
      {children}
    </AppShell>
  );
}
