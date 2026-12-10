"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";

/** Bell with an unread badge. Polls the unread count every 30 s (no websockets). */
export function NotificationBell({ href }: { href: string }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const res = await fetch("/api/notifications/unread", { cache: "no-store" });
        if (res.ok && live) setCount((await res.json()).count ?? 0);
      } catch {
        // offline: keep the last count
      }
    };
    load();
    const t = window.setInterval(load, 30_000);
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      live = false;
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return (
    <Link
      href={href}
      aria-label={count > 0 ? `Notifications, ${count} unread` : "Notifications"}
      className="relative inline-flex size-11 items-center justify-center rounded-full text-primary-ink outline-none"
    >
      <Bell className="size-6" strokeWidth={1.75} aria-hidden />
      {count > 0 && (
        <span
          data-testid="unread-badge"
          className="absolute right-1 top-1 grid min-w-[18px] place-items-center rounded-full bg-danger px-1 text-[11px] font-bold leading-[18px] text-white ring-2 ring-bg"
        >
          {count > 9 ? "9+" : count}
        </span>
      )}
    </Link>
  );
}
