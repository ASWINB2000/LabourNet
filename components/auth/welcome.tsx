"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { ArrowRight, Building2, Check, HardHat, Users } from "lucide-react";
import { languages } from "@/lib/languages";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/ui/logo";
import { StatusPill } from "@/components/ui/status-pill";
import { Button, pressSpring } from "@/components/ui/button";

const audiences = [
  { id: "builder", title: "I need workers", desc: "Post a requirement and compare bids from verified teams.", icon: Building2, tint: "var(--primary)", soon: false },
  { id: "contractor", title: "I lead a team", desc: "Find jobs near you, bid, and check in on site.", icon: Users, tint: "var(--teal)", soon: false },
  { id: "worker", title: "I am a worker", desc: "Get job alerts and see your pay, all in one place.", icon: HardHat, tint: "#2563EB", soon: true },
];

export function Welcome() {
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

        {/* Sign in */}
        <section aria-labelledby="start-heading">
          <h2 id="start-heading" className="mb-3 px-1 text-title-2">
            Get started
          </h2>
          <div className="space-y-3">
            {audiences.map((r, i) => {
              const Icon = r.icon;
              return (
                <motion.div
                  key={r.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: "spring", stiffness: 220, damping: 26, delay: 0.08 + i * 0.07 }}
                  className="flex min-h-[88px] items-center gap-4 rounded-[18px] bg-card p-4 shadow-card"
                >
                  <span className="grid size-14 shrink-0 place-items-center rounded-[16px] text-white" style={{ background: r.tint }}>
                    <Icon className="size-7" strokeWidth={1.8} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="text-title-3 text-label">{r.title}</span>
                      {r.soon && <StatusPill tone="neutral" dot={false}>Coming soon</StatusPill>}
                    </span>
                    <span className="mt-0.5 block text-subhead text-label-2">{r.desc}</span>
                  </span>
                </motion.div>
              );
            })}
          </div>
          <Button href="/login" size="lg" fullWidth className="mt-5" trailing={<ArrowRight className="size-5" aria-hidden />}>
            Continue with phone number
          </Button>
          <p className="mt-4 px-1 text-center text-footnote text-label-2 lg:text-left">
            You choose whether you hire or lead a team after signing in.
          </p>
        </section>
      </div>
    </main>
  );
}
