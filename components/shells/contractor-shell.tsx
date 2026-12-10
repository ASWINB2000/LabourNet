"use client";

import type { ReactNode } from "react";
import { CalendarCheck, CircleUserRound, Search, Users, Wallet } from "lucide-react";
import { AppShell } from "@/components/ui/app-shell";
import type { TabItem } from "@/components/ui/tab-bar";

export const contractorTabs: TabItem[] = [
  { href: "/c", label: "Jobs", icon: Search, exact: true, alsoActive: ["/c/bids", "/c/notifications"] },
  { href: "/c/today", label: "Today", icon: CalendarCheck },
  { href: "/c/team", label: "Team", icon: Users },
  { href: "/c/earnings", label: "Earnings", icon: Wallet },
  { href: "/c/profile", label: "Profile", icon: CircleUserRound },
];

export function ContractorShell({ children }: { children: ReactNode }) {
  return (
    <AppShell items={contractorTabs} roleLabel="Team lead">
      {children}
    </AppShell>
  );
}
