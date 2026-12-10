"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { Building2, Check, ChevronRight, HardHat, Users } from "lucide-react";
import { languages } from "@/lib/languages";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/ui/logo";
import { StatusPill } from "@/components/ui/status-pill";
import { pressSpring } from "@/components/ui/button";

const MotionLink = motion.create(Link);

const roles = [
  {
    id: "builder",
    title: "I need workers",
    desc: "Post a requirement and compare bids from verified teams.",
    href: "/b",
    icon: Building2,
    tint: "var(--primary)",
  },
  {
    id: "contractor",
    title: "I lead a team",
    desc: "Find jobs near you, bid, and check in on site.",
    href: "/c",
    icon: Users,
    tint: "var(--teal)",
  },
  {
    id: "worker",
    title: "I am a worker",
    desc: "Get job alerts and see your pay, all in one place.",
    href: undefined,
    icon: HardHat,
    tint: "#2563EB",
  },
];

export default function WelcomePage() {
  const [lang, setLang] = useState("en");

  return (
    <main className="relative min-h-dvh overflow-hidden px-safe pb-safe">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_50%_-10%,var(--primary-tint),transparent_70%)]"
      />
      <div className="relative mx-auto grid w-full max-w-[1000px] gap-10 px-5 pb-12 pt-[max(48px,env(safe-area-inset-top))] sm:px-8 lg:min-h-dvh lg:grid-cols-[1fr_1.05fr] lg:items-center lg:gap-16 lg:py-12">
        {/* Brand + language */}
        <section>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 200, damping: 24 }}
            className="flex flex-col items-center text-center lg:items-start lg:text-left"
          >
            <LogoMark size={76} className="drop-shadow-[0_10px_24px_rgba(194,65,12,0.35)]" />
            <h1 className="mt-6 text-large-title text-label lg:text-[44px] lg:leading-[50px]">
              Skilled hands,
              <br />
              for every site.
            </h1>
            <p className="mt-3 max-w-sm text-body text-label-2">
              Hire trusted construction teams across Kerala, or find your next job.
            </p>
          </motion.div>

          <div className="mt-9">
            <h2 className="mb-2.5 px-1 text-footnote font-medium uppercase tracking-wide text-label-2">
              Choose your language
            </h2>
            <div role="radiogroup" aria-label="Language" className="grid grid-cols-2 gap-2.5">
              {languages.map((l) => {
                const active = l.id === lang;
                return (
                  <motion.button
                    key={l.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setLang(l.id)}
                    whileTap={{ scale: 0.97 }}
                    transition={pressSpring}
                    className={cn(
                      "relative flex min-h-[60px] items-center gap-3 rounded-card bg-card px-3.5 text-left shadow-card outline-none transition-shadow",
                      active && "ring-2 ring-primary",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-full text-headline",
                        active ? "bg-primary text-on-primary" : "bg-fill text-label-2",
                      )}
                    >
                      {l.glyph}
                    </span>
                    <span className="min-w-0 leading-tight">
                      <span className="block truncate text-headline">{l.native}</span>
                      <span className="block text-footnote text-label-2">{l.label}</span>
                    </span>
                    {active && (
                      <Check className="absolute right-3 top-3 size-4 text-primary-ink" strokeWidth={3} aria-hidden />
                    )}
                  </motion.button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Role choice */}
        <section aria-labelledby="role-heading">
          <h2 id="role-heading" className="mb-3 px-1 text-title-2">
            How will you use LabourNet?
          </h2>
          <div className="space-y-3">
            {roles.map((r, i) => {
              const Icon = r.icon;
              const body = (
                <>
                  <span
                    className="grid size-14 shrink-0 place-items-center rounded-[16px] text-white"
                    style={{ background: r.tint }}
                  >
                    <Icon className="size-7" strokeWidth={1.8} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="text-title-3 text-label">{r.title}</span>
                      {!r.href && <StatusPill tone="neutral" dot={false}>Coming soon</StatusPill>}
                    </span>
                    <span className="mt-0.5 block text-subhead text-label-2">{r.desc}</span>
                  </span>
                  {r.href && <ChevronRight className="size-6 shrink-0 text-label-3" aria-hidden />}
                </>
              );
              const cls =
                "flex min-h-[96px] items-center gap-4 rounded-[18px] bg-card p-4 text-left shadow-card outline-none";
              return (
                <motion.div
                  key={r.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: "spring", stiffness: 220, damping: 26, delay: 0.08 + i * 0.07 }}
                >
                  {r.href ? (
                    <MotionLink href={r.href} className={cls} whileTap={{ scale: 0.98 }} transition={pressSpring}>
                      {body}
                    </MotionLink>
                  ) : (
                    <div className={cn(cls, "opacity-60")} aria-disabled="true">
                      {body}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
          <p className="mt-5 px-1 text-center text-footnote text-label-2 lg:text-left">
            Demo build with sample data. No sign-in needed.
          </p>
        </section>
      </div>
    </main>
  );
}
