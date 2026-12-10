"use client";

import { useEffect, useMemo, useState } from "react";
import { Eye, Gavel, Radio, Users } from "lucide-react";
import { bidsForJob, getJob, totalHeadcount, tradeById } from "@/lib/mock";
import { formatDay } from "@/lib/utils";
import { useIsDesktop } from "@/lib/hooks";
import { LargeTitleNav } from "@/components/ui/large-title-nav";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { BidCard } from "@/components/domain/bid-card";
import { TeamProfile } from "@/components/domain/team-profile";
import { PriceText } from "@/components/domain/price-text";
import { MapView } from "@/components/map/map-view";
import { MapPin } from "@/components/map/map-pin";
import { PulseRing } from "@/components/map/pulse-ring";
import { jobStatusPill } from "@/components/domain/job-card";

type Sort = "match" | "price" | "rating" | "distance";

export function BidsView({ jobId }: { jobId: string }) {
  const job = getJob(jobId)!;
  const all = bidsForJob(jobId);
  const { toast } = useToast();
  const desktop = useIsDesktop();

  const [sort, setSort] = useState<Sort>("match");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [acceptedId, setAcceptedId] = useState<string | null>(null);
  // Live-ish counters
  const [views, setViews] = useState(138);
  const [notified, setNotified] = useState(24);

  useEffect(() => {
    const t = window.setInterval(() => {
      setViews((v) => v + (Math.random() > 0.5 ? 1 : 0));
      setNotified((n) => Math.min(31, n + (Math.random() > 0.8 ? 1 : 0)));
    }, 2600);
    return () => window.clearInterval(t);
  }, []);

  const sorted = useMemo(() => {
    const copy = [...all];
    switch (sort) {
      case "price":
        return copy.sort((a, b) => a.rate - b.rate);
      case "rating":
        return copy.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
      case "distance":
        return copy.sort((a, b) => a.distanceKm - b.distanceKm);
      default:
        return copy.sort((a, b) => b.match - a.match);
    }
  }, [all, sort]);

  // On desktop the first card is selected by default (split view)
  const selected = all.find((b) => b.id === (selectedId ?? (desktop ? sorted[0]?.id : null))) ?? null;
  const accept = (id: string) => {
    setAcceptedId(id);
    setSheetOpen(false);
    toast("Bid accepted");
  };

  const bestLabel = (id: string) =>
    sort === "match" && id === sorted[0]?.id
      ? "Best match"
      : sort === "price" && id === sorted[0]?.id
        ? "Lowest price"
        : sort === "rating" && id === sorted[0]?.id
          ? "Top rated"
          : sort === "distance" && id === sorted[0]?.id
            ? "Closest"
            : undefined;

  return (
    <>
      <LargeTitleNav
        title="Bids"
        subtitle={job.title}
        back={{ href: "/b", label: "Home" }}
      />
      <main className="gutter mx-auto w-full max-w-[1120px] pb-10 pt-1">
        {/* Job summary */}
        <Card className="mb-5 overflow-hidden p-0">
          <div className="grid lg:grid-cols-[1.1fr_1fr]">
            <MapView
              interactive={false}
              center={job.site}
              zoom={15}
              className="h-40 lg:h-full lg:min-h-[180px]"
              label={`Map of ${job.site.name}`}
            >
              <PulseRing lat={job.site.lat} lng={job.site.lng} size={84} />
              <MapPin lat={job.site.lat} lng={job.site.lng} label={job.site.area} />
              <span className="glass absolute left-3 top-3 z-20 inline-flex items-center gap-2 rounded-full py-1.5 pl-2.5 pr-3 text-footnote font-semibold text-label shadow-card ring-1 ring-separator">
                <Radio className="size-4 text-primary-ink" aria-hidden />
                Notifying teams nearby…
              </span>
            </MapView>
            <div className="space-y-3 p-4">
              <div className="flex items-center gap-2">
                {jobStatusPill(job.status)}
                <span className="text-footnote text-label-2">
                  {formatDay(job.startDate)} – {formatDay(job.endDate)}
                </span>
              </div>
              <div className="text-subhead text-label-2">
                {job.requirements
                  .map((r) => `${r.headcount} ${tradeById(r.tradeId).nameEn}`)
                  .join(" · ")}{" "}
                · {totalHeadcount(job)} workers · {job.site.name}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Counter icon={Users} value={notified} label="Teams notified" />
                <Counter icon={Eye} value={views} label="Views" />
                <Counter icon={Gavel} value={all.length} label="Bids" />
              </div>
            </div>
          </div>
        </Card>

        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_440px] lg:items-start lg:gap-6">
          <div>
            <SegmentedControl<Sort>
              label="Sort bids"
              value={sort}
              onChange={setSort}
              options={[
                { value: "match", label: "Match" },
                { value: "price", label: "Price" },
                { value: "rating", label: "Rating" },
                { value: "distance", label: "Distance" },
              ]}
            />
            {all.length === 0 ? (
              <EmptyState
                icon={Gavel}
                title="No bids yet"
                description="Teams nearby have been notified. Bids appear here as they come in."
              />
            ) : (
              <ul className="mt-4 space-y-3">
                {sorted.map((b) => (
                  <li key={b.id}>
                    <BidCard
                      bid={b}
                      best={bestLabel(b.id)}
                      selected={desktop && selected?.id === b.id}
                      accepted={acceptedId === b.id}
                      onOpen={() => {
                        setSelectedId(b.id);
                        setSheetOpen(true);
                      }}
                      onAccept={() => accept(b.id)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Desktop split view: profile panel */}
          {desktop && selected && (
            <aside
              aria-label="Team profile"
              className="sticky top-14 max-h-[calc(100dvh-72px)] overflow-hidden rounded-card bg-card shadow-card"
            >
              <div className="flex max-h-[calc(100dvh-72px)] flex-col">
                <div className="min-h-0 flex-1 overflow-y-auto pt-5">
                  <TeamProfile bid={selected} />
                </div>
                <div className="shrink-0 border-t border-separator p-4">
                  {acceptedId === selected.id ? (
                    <Button fullWidth variant="tinted" disabled>
                      Bid accepted
                    </Button>
                  ) : (
                    <Button fullWidth onClick={() => accept(selected.id)}>
                      Accept bid · <PriceText amount={selected.rate} unit="/day" size="md" className="text-inherit [&_span]:text-inherit" />
                    </Button>
                  )}
                </div>
              </div>
            </aside>
          )}
        </div>
      </main>

      {/* Phone: bottom sheet */}
      {!desktop && (
        <BottomSheet
          open={sheetOpen && !!selected}
          onOpenChange={setSheetOpen}
          title={selected?.teamName ?? "Team profile"}
          hideTitle
          snaps={["half", "full"]}
          defaultSnap="full"
          footer={
            selected && (
              <Button fullWidth onClick={() => accept(selected.id)}>
                Accept bid · ₹{selected.rate.toLocaleString("en-IN")}/day
              </Button>
            )
          }
        >
          {selected && <TeamProfile bid={selected} />}
        </BottomSheet>
      )}
    </>
  );
}

function Counter({ icon: Icon, value, label }: { icon: typeof Users; value: number; label: string }) {
  return (
    <div className="rounded-[12px] bg-fill px-3 py-2.5">
      <Icon className="size-4 text-label-2" aria-hidden />
      <div className="mt-1 text-title-3 tabular-nums">{value}</div>
      <div className="text-caption text-label-2">{label}</div>
    </div>
  );
}
