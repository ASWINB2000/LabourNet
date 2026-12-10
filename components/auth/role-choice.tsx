"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Building2, ChevronRight, HardHat, Loader2, Users } from "lucide-react";
import { chooseRoleAction } from "@/app/actions/auth";
import { StatusPill } from "@/components/ui/status-pill";
import { pressSpring } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const roles = [
  { id: "BUILDER" as const, title: "I need workers", desc: "Post a requirement and compare bids from verified teams.", icon: Building2, tint: "var(--primary)" },
  { id: "CONTRACTOR" as const, title: "I lead a team", desc: "Find jobs near you, bid, and check in on site.", icon: Users, tint: "var(--teal)" },
];

export function RoleChoice() {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [choice, setChoice] = useState<string>();
  const [pending, start] = useTransition();

  const pick = (role: "BUILDER" | "CONTRACTOR") => {
    setChoice(role);
    setError(undefined);
    start(async () => {
      const res = await chooseRoleAction(role);
      if (!res.ok) {
        setChoice(undefined);
        return setError(res.error);
      }
      router.replace(res.data.to);
      router.refresh();
    });
  };

  return (
    <div className="space-y-3">
      {roles.map((r) => {
        const Icon = r.icon;
        return (
          <motion.button
            key={r.id}
            type="button"
            disabled={pending}
            onClick={() => pick(r.id)}
            whileTap={{ scale: 0.98 }}
            transition={pressSpring}
            className={cn("flex min-h-[96px] w-full items-center gap-4 rounded-[18px] bg-card p-4 text-left shadow-card outline-none disabled:opacity-60", choice === r.id && "ring-2 ring-primary")}
          >
            <span className="grid size-14 shrink-0 place-items-center rounded-[16px] text-white" style={{ background: r.tint }}>
              <Icon className="size-7" strokeWidth={1.8} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-title-3 text-label">{r.title}</span>
              <span className="mt-0.5 block text-subhead text-label-2">{r.desc}</span>
            </span>
            {choice === r.id && pending ? <Loader2 className="ln-spin size-6 text-label-3" aria-hidden /> : <ChevronRight className="size-6 shrink-0 text-label-3" aria-hidden />}
          </motion.button>
        );
      })}
      <div className="flex min-h-[88px] items-center gap-4 rounded-[18px] bg-card p-4 opacity-60 shadow-card" aria-disabled="true">
        <span className="grid size-14 shrink-0 place-items-center rounded-[16px] bg-[#2563EB] text-white">
          <HardHat className="size-7" strokeWidth={1.8} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="text-title-3 text-label">I am a worker</span>
            <StatusPill tone="neutral" dot={false}>Coming soon</StatusPill>
          </span>
          <span className="mt-0.5 block text-subhead text-label-2">Your team lead adds you for now.</span>
        </span>
      </div>
      {error && <p role="alert" className="px-1 text-footnote text-danger-ink">{error}</p>}
    </div>
  );
}
