"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { ArrowRight, Bell, ChevronRight, Search } from "lucide-react";
import { bids, company, myJobs, trades } from "@/lib/mock";
import { LargeTitleNav } from "@/components/ui/large-title-nav";
import { IconButton, pressSpring } from "@/components/ui/button";
import { SectionHeader } from "@/components/ui/section-header";
import { InsetGroupedList } from "@/components/ui/list";
import { Avatar } from "@/components/ui/avatar";
import { RatingStars } from "@/components/ui/rating-stars";
import { VerifiedBadge } from "@/components/ui/status-pill";
import { EmptyState } from "@/components/ui/empty-state";
import { TradeGrid } from "@/components/domain/trade-tile";
import { JobCard } from "@/components/domain/job-card";
import { PriceText } from "@/components/domain/price-text";

const MotionLink = motion.create(Link);

export default function BuilderHome() {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = q ? trades.filter((t) => t.nameEn.toLowerCase().includes(q)) : trades;

  return (
    <>
      <LargeTitleNav
        title="Good morning"
        subtitle={`${company.name} · ${company.city}`}
        right={
          <IconButton label="Notifications">
            <Bell className="size-6" strokeWidth={1.75} aria-hidden />
          </IconButton>
        }
      >
        <label className="relative block">
          <span className="sr-only">Search trades</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-label-2"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search trades"
            className="h-11 w-full rounded-[11px] bg-fill pl-10 pr-3 text-[17px] outline-none placeholder:text-label-2 focus:ring-2 focus:ring-primary"
          />
        </label>
      </LargeTitleNav>

      <main className="gutter mx-auto w-full max-w-[1120px] space-y-8 pb-10 pt-2">
        <MotionLink
          href="/b/post"
          whileTap={{ scale: 0.98 }}
          transition={pressSpring}
          className="relative flex items-center justify-between gap-4 overflow-hidden rounded-[20px] bg-gradient-to-br from-[#D9500F] to-[#9A3412] p-5 text-white shadow-[0_10px_30px_rgba(194,65,12,0.28)] outline-none"
        >
          <span
            aria-hidden
            className="absolute -right-8 -top-10 size-44 rounded-full bg-white/10"
          />
          <span
            aria-hidden
            className="absolute -bottom-16 right-16 size-40 rounded-full bg-white/[0.07]"
          />
          <span className="relative">
            <span className="block text-title-2">Post a job</span>
            <span className="mt-1 block max-w-[220px] text-subhead text-white/85">
              Tell us who you need. Get bids from verified teams in minutes.
            </span>
          </span>
          <span className="relative grid size-12 shrink-0 place-items-center rounded-full bg-white text-[#B33A08]">
            <ArrowRight className="size-6" strokeWidth={2.25} aria-hidden />
          </span>
        </MotionLink>

        <section aria-labelledby="trades-h">
          <SectionHeader title="Hire by trade" />
          <span id="trades-h" className="sr-only">Hire by trade</span>
          {shown.length ? (
            <TradeGrid hrefFor={(t) => `/b/post?trade=${t.slug}`} />
          ) : (
            <EmptyState icon={Search} title="No trades found" description={`Nothing matches “${query}”.`} />
          )}
        </section>

        <section aria-label="Active jobs">
          <SectionHeader title="Active jobs" action={{ label: "See all", href: "/b/jobs" }} />
          <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0">
            {myJobs.map((job) => (
              <div key={job.id} className="w-[286px] shrink-0 snap-start sm:w-[320px] lg:w-auto">
                <JobCard job={job} href={`/b/jobs/${job.id}/bids`} />
              </div>
            ))}
          </div>
        </section>

        <section aria-label="Recent bids">
          <SectionHeader title="Recent bids" action={{ label: "View all", href: "/b/jobs/j1/bids" }} />
          <InsetGroupedList>
            {bids.slice(0, 3).map((b) => (
              <Link
                key={b.id}
                href="/b/jobs/j1/bids"
                className="relative flex min-h-[68px] items-center gap-3 py-2 pl-4 pr-3 outline-none transition-colors after:absolute after:bottom-0 after:left-[72px] after:right-0 after:h-px after:bg-separator last:after:hidden active:bg-fill"
              >
                <Avatar name={b.teamName} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-body font-medium">{b.teamName}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <RatingStars value={b.rating} size={12} showValue />
                    {b.verified && <VerifiedBadge label="" />}
                  </span>
                </span>
                <PriceText amount={b.rate} unit="/day" size="md" />
                <ChevronRight className="size-5 shrink-0 text-label-3" aria-hidden />
              </Link>
            ))}
          </InsetGroupedList>
        </section>
      </main>
    </>
  );
}
