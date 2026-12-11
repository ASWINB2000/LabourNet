"use client";

import { useState } from "react";
import { BriefcaseBusiness, CalendarClock, CheckCheck, Plus } from "lucide-react";
import type { Job } from "@/lib/types";
import { builderJobHref, segmentOf, type JobSegment } from "@/lib/job-utils";
import { LargeTitleNav } from "@/components/ui/large-title-nav";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { EmptyState } from "@/components/ui/empty-state";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { JobCard } from "@/components/domain/job-card";
import { NotificationBell } from "@/components/shells/notification-bell";

const empty: Record<JobSegment, { icon: typeof BriefcaseBusiness; title: string; description: string }> = {
  active: { icon: BriefcaseBusiness, title: "No active jobs", description: "Jobs you have posted, and work in progress, show up here." },
  upcoming: { icon: CalendarClock, title: "Nothing upcoming", description: "Once you accept a team's bid, the job waits here until its start date." },
  completed: { icon: CheckCheck, title: "No completed jobs yet", description: "Finished jobs are kept here, and you can rebook a team you liked." },
};

export function JobsView({ jobs, today }: { jobs: Job[]; today: string }) {
  const [segment, setSegment] = useState<JobSegment>("active");
  const groups: Record<JobSegment, Job[]> = { active: [], upcoming: [], completed: [] };
  for (const j of jobs) groups[segmentOf(j, today)].push(j);
  const list = groups[segment];
  const E = empty[segment];

  return (
    <>
      <LargeTitleNav
        title="Jobs"
        subtitle={`${jobs.length} ${jobs.length === 1 ? "job" : "jobs"} in total`}
        right={
          <>
            <NotificationBell href="/b/notifications" />
            <Link href="/b/post" aria-label="Post a job" className="inline-flex size-11 items-center justify-center rounded-full text-primary-ink outline-none">
              <Plus className="size-6" strokeWidth={2} aria-hidden />
            </Link>
          </>
        }
      >
        <div className="max-w-md">
          <SegmentedControl<JobSegment>
            label="Job status"
            value={segment}
            onChange={setSegment}
            options={[
              { value: "active", label: `Active · ${groups.active.length}` },
              { value: "upcoming", label: `Upcoming · ${groups.upcoming.length}` },
              { value: "completed", label: `Completed · ${groups.completed.length}` },
            ]}
          />
        </div>
      </LargeTitleNav>
      <main className="gutter mx-auto w-full max-w-[1120px] pb-10 pt-1">
        {list.length === 0 ? (
          <EmptyState
            icon={E.icon}
            title={E.title}
            description={E.description}
            action={segment === "active" ? <Button href="/b/post">Post a job</Button> : undefined}
          />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label={`${segment} jobs`}>
            {list.map((j) => (
              <li key={j.id}>
                <JobCard job={j} href={builderJobHref(j)} />
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
