"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Gavel } from "lucide-react";
import { withdrawBidAction } from "@/app/actions/bids";
import type { MyBid } from "@/lib/types";
import { formatINR } from "@/lib/utils";
import { LargeTitleNav } from "@/components/ui/large-title-nav";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/ui/status-pill";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";

const pill = {
  PENDING: { tone: "primary", label: "Waiting for builder" },
  ACCEPTED: { tone: "teal", label: "Accepted" },
  REJECTED: { tone: "neutral", label: "Not selected" },
  WITHDRAWN: { tone: "neutral", label: "Withdrawn" },
} as const;

export function MyBidsView({ bids }: { bids: MyBid[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState<string>();
  const [, start] = useTransition();

  const withdraw = (id: string) => {
    setBusy(id);
    start(async () => {
      const res = await withdrawBidAction(id);
      setBusy(undefined);
      if (!res.ok) return toast(res.error, "danger");
      toast("Bid withdrawn");
      router.refresh();
    });
  };

  return (
    <>
      <LargeTitleNav title="My bids" back={{ href: "/c", label: "Jobs" }} containerClassName="max-w-2xl" />
      <main className="gutter mx-auto w-full max-w-2xl space-y-3 pb-10 pt-1">
        {bids.length === 0 ? (
          <EmptyState
            icon={Gavel}
            title="No bids yet"
            description="Apply to a job from the feed and it will be tracked here."
            action={<Link href="/c" className="inline-flex h-11 items-center rounded-full bg-primary px-5 text-subhead font-semibold text-white">Browse jobs</Link>}
          />
        ) : (
          bids.map((b) => {
            const p = pill[b.status as keyof typeof pill] ?? pill.PENDING;
            return (
              <Card key={b.id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="line-clamp-2 text-headline">{b.job.title}</h3>
                    <p className="text-footnote text-label-2">{b.job.builder.name} · {b.job.site.area}</p>
                  </div>
                  <StatusPill tone={p.tone} dot={false}>{p.label}</StatusPill>
                </div>
                <p className="text-subhead text-label-2">
                  {b.kind === "OFFER" ? "Offer" : "Applied"} at {formatINR(b.rate)}/day · crew of {b.crewSize} · {b.createdAgo}
                </p>
                <div className="flex gap-2 pt-1">
                  {b.status === "ACCEPTED" && (
                    <Link href="/c/today" className="inline-flex h-10 items-center rounded-full bg-primary px-4 text-subhead font-semibold text-white">Go to Today</Link>
                  )}
                  {b.status === "PENDING" && (
                    <>
                      <Link href={`/c?job=${b.job.id}`} className="inline-flex h-10 items-center rounded-full bg-primary-tint px-4 text-subhead font-semibold text-primary-ink">Revise</Link>
                      <Button size="sm" variant="tinted" loading={busy === b.id} onClick={() => withdraw(b.id)}>Withdraw</Button>
                    </>
                  )}
                </div>
              </Card>
            );
          })
        )}
      </main>
    </>
  );
}
