"use client";

import Link from "next/link";
import { useEffect } from "react";
import { BadgeCheck, Bell, Briefcase, CheckCircle2, Gavel, MapPinCheck, XCircle, type LucideIcon } from "lucide-react";
import { markNotificationsReadAction } from "@/app/actions/notifications";
import type { NotificationView } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";
import { InsetGroupedList } from "@/components/ui/list";

const icons: Record<string, { icon: LucideIcon; color: string }> = {
  BID_RECEIVED: { icon: Gavel, color: "#C2410C" },
  BID_ACCEPTED: { icon: CheckCircle2, color: "#0F766E" },
  BID_REJECTED: { icon: XCircle, color: "#64748B" },
  CREW_CHECKED_IN: { icon: MapPinCheck, color: "#16A34A" },
  JOB_INVITED: { icon: BadgeCheck, color: "#7C3AED" },
  JOB_COMPLETED: { icon: Briefcase, color: "#2563EB" },
};

/** Marks everything read once the list has been shown (the rows keep their unread dot for this visit). */
export function NotificationList({ items }: { items: NotificationView[] }) {
  useEffect(() => {
    if (items.some((n) => !n.read)) void markNotificationsReadAction();
  }, [items]);

  if (items.length === 0) {
    return <EmptyState icon={Bell} title="Nothing yet" description="Bids, check-ins and updates about your jobs show up here." />;
  }
  return (
    <InsetGroupedList>
      {items.map((n) => {
        const { icon: Icon, color } = icons[n.type] ?? { icon: Bell, color: "#64748B" };
        const body = (
          <>
            <span className="grid size-9 shrink-0 place-items-center rounded-full text-white" style={{ background: color }}>
              <Icon className="size-[18px]" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn("block text-body", !n.read && "font-semibold")}>{n.title}</span>
              <span className="block text-subhead text-label-2">{n.body}</span>
              <span className="mt-0.5 block text-caption text-label-3">{n.ago}</span>
            </span>
            {!n.read && <span className="mt-2 size-2.5 shrink-0 self-start rounded-full bg-primary" aria-label="Unread" />}
          </>
        );
        const cls = "relative flex w-full items-start gap-3 px-4 py-3 text-left outline-none after:absolute after:bottom-0 after:left-[64px] after:right-0 after:h-px after:bg-separator last:after:hidden active:bg-fill";
        return n.href ? (
          <Link key={n.id} href={n.href} className={cls}>
            {body}
          </Link>
        ) : (
          <div key={n.id} className={cls}>
            {body}
          </div>
        );
      })}
    </InsetGroupedList>
  );
}
