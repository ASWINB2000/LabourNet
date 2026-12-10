"use client";

import { useState, type ReactNode } from "react";
import { Bell, ChevronLeft, Globe, Inbox, Moon, Phone, Shield, Wifi } from "lucide-react";
import { bids, jobs, trades } from "@/lib/mock";
import { LargeTitleNav } from "@/components/ui/large-title-nav";
import { Button, IconButton } from "@/components/ui/button";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { InsetGroupedList, ListRow } from "@/components/ui/list";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Stepper } from "@/components/ui/stepper";
import { Chip, FilterChip } from "@/components/ui/chip";
import { Badge, StatusPill, VerifiedBadge } from "@/components/ui/status-pill";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { RatingStars } from "@/components/ui/rating-stars";
import { Card } from "@/components/ui/card";
import { Skeleton, SkeletonCard } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { Switch } from "@/components/ui/switch";
import { TextField } from "@/components/ui/text-field";
import { ProgressRing } from "@/components/ui/progress-ring";
import { LogoMark } from "@/components/ui/logo";
import { TradeGrid } from "@/components/domain/trade-tile";
import { JobCard } from "@/components/domain/job-card";
import { BidCard } from "@/components/domain/bid-card";
import { Timeline } from "@/components/domain/timeline";
import { StaticMap } from "@/components/domain/static-map";
import { CheckInButton } from "@/components/domain/check-in-button";
import { PriceText } from "@/components/domain/price-text";
import { TradeIcon } from "@/components/domain/trade-icon";

function Section({ title, children, note }: { title: string; children: ReactNode; note?: string }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-title-2">{title}</h2>
        {note && <p className="text-footnote text-label-2">{note}</p>}
      </div>
      {children}
    </section>
  );
}

const swatches = [
  ["primary", "var(--primary)"],
  ["teal", "var(--teal)"],
  ["bg", "var(--bg)"],
  ["card", "var(--card)"],
  ["elevated", "var(--elevated)"],
  ["fill", "var(--grouped-fill)"],
  ["success", "var(--success)"],
  ["warning", "var(--warning)"],
  ["danger", "var(--danger)"],
  ["info", "var(--info)"],
];

export default function DesignPage() {
  const { toast } = useToast();
  const [seg, setSeg] = useState("day");
  const [count, setCount] = useState(6);
  const [chip, setChip] = useState(true);
  const [sw, setSw] = useState(true);
  const [sheet, setSheet] = useState(false);
  const [rating, setRating] = useState(4);
  const [ci, setCi] = useState<"idle" | "locating" | "done">("idle");

  return (
    <>
      <LargeTitleNav
        title="Design system"
        subtitle="Every component, every state"
        back={{ href: "/", label: "Home" }}
        right={
          <IconButton label="Toggle dark mode hint">
            <Moon className="size-6" aria-hidden />
          </IconButton>
        }
      />
      <main className="gutter mx-auto w-full max-w-[1120px] space-y-10 pb-20 pt-2">
        <Section title="Brand and colour" note="Follows your system light / dark setting.">
          <div className="flex items-center gap-4">
            <LogoMark size={64} />
            <div className="grid flex-1 grid-cols-5 gap-2 sm:grid-cols-10">
              {swatches.map(([n, c]) => (
                <div key={n} className="text-center">
                  <div className="aspect-square rounded-[10px] ring-1 ring-separator" style={{ background: c }} />
                  <div className="mt-1 text-[10px] text-label-2">{n}</div>
                </div>
              ))}
            </div>
          </div>
        </Section>

        <Section title="Type scale">
          <Card className="space-y-1">
            <div className="text-large-title">Large Title 34</div>
            <div className="text-title-1">Title 1 · 28</div>
            <div className="text-title-2">Title 2 · 22</div>
            <div className="text-title-3">Title 3 · 20</div>
            <div className="text-headline">Headline 17 semibold</div>
            <div className="text-body">Body 17. കൊച്ചിയിലെ നിർമ്മാണ തൊഴിലാളികൾ · निर्माण मजदूर · নির্মাণ শ্রমিক</div>
            <div className="text-callout">Callout 16</div>
            <div className="text-subhead text-label-2">Subhead 15</div>
            <div className="text-footnote text-label-2">Footnote 13</div>
            <div className="text-caption text-label-2">Caption 12</div>
          </Card>
        </Section>

        <Section title="Buttons">
          <Card className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <Button>Filled</Button>
              <Button variant="tinted">Tinted</Button>
              <Button variant="gray">Gray</Button>
              <Button variant="plain">Plain</Button>
              <Button variant="destructive">Destructive</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm">Small 44</Button>
              <Button size="md">Medium 52</Button>
              <Button size="lg">Large 56</Button>
              <Button loading>Loading</Button>
              <Button disabled>Disabled</Button>
            </div>
            <Button fullWidth>Full width</Button>
          </Card>
        </Section>

        <Section title="Controls">
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="space-y-4">
              <SegmentedControl
                label="Pay model"
                value={seg}
                onChange={setSeg}
                options={[
                  { value: "day", label: "Per day" },
                  { value: "hour", label: "Per hour" },
                  { value: "fixed", label: "Fixed" },
                  { value: "sqft", label: "Per sq ft" },
                ]}
              />
              <div className="flex items-center justify-between">
                <span className="text-body">Headcount</span>
                <Stepper label="headcount" value={count} onChange={setCount} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-body">Switch</span>
                <Switch label="Demo switch" checked={sw} onCheckedChange={setSw} />
              </div>
              <div className="flex flex-wrap gap-2">
                <FilterChip selected={chip} onToggle={() => setChip((v) => !v)}>Under 10 km</FilterChip>
                <FilterChip selected={!chip} onToggle={() => setChip((v) => !v)}>₹1,000+</FilterChip>
                <Chip icon={Wifi}>Static chip</Chip>
              </div>
            </Card>
            <Card className="space-y-4">
              <TextField label="Rate" prefix="₹" suffix="/day" placeholder="950" inputMode="numeric" hint="Typical in Kochi: ₹850–₹1,000/day" />
              <TextField label="Mobile number" prefix="+91" placeholder="98765 43210" inputMode="tel" />
              <TextField label="With error" defaultValue="12" error="Enter at least ₹500" prefix="₹" />
            </Card>
          </div>
        </Section>

        <Section title="Status, badges and people">
          <Card className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <StatusPill tone="neutral">Draft</StatusPill>
              <StatusPill tone="info">Open</StatusPill>
              <StatusPill tone="primary">Bidding</StatusPill>
              <StatusPill tone="teal">Confirmed</StatusPill>
              <StatusPill tone="success">In progress</StatusPill>
              <StatusPill tone="warning">Under review</StatusPill>
              <StatusPill tone="danger">Disputed</StatusPill>
              <VerifiedBadge />
              <Badge tone="primary">3</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex items-center gap-2">
                <Avatar name="Rafiq Sheikh" size="xs" />
                <Avatar name="Sundar Murugan" size="sm" />
                <Avatar name="Anil Kumar" size="md" />
                <Avatar name="Joseph Thomas" size="lg" />
                <Avatar name="Abdul Karim" size="xl" />
              </div>
              <AvatarStack names={bids[0].crew.map((c) => c.name)} max={5} size="md" />
            </div>
            <div className="flex flex-wrap items-center gap-6">
              <RatingStars value={4.6} showValue count={41} />
              <RatingStars value={rating} size={28} onChange={setRating} />
              <ProgressRing value={0.8} label="8 of 10 checked in">
                <span className="text-footnote font-semibold">8/10</span>
              </ProgressRing>
              <ProgressRing value={0.35} tone="primary" size={48} stroke={5} />
            </div>
          </Card>
        </Section>

        <Section title="Inset grouped list">
          <div className="max-w-xl">
            <InsetGroupedList header="Settings" footer="Rows follow iOS Settings.">
              <ListRow icon={Globe} iconColor="#2563EB" title="Language" value="English" chevron />
              <ListRow icon={Bell} iconColor="#DC2626" title="Notifications" subtitle="Push and WhatsApp" trailing={<Switch label="Notifications" checked={sw} onCheckedChange={setSw} />} />
              <ListRow icon={Shield} iconColor="#0F766E" title="Privacy" chevron />
              <ListRow icon={Phone} iconColor="#16A34A" title="Phone" value="+91 98765 43210" />
            </InsetGroupedList>
          </div>
        </Section>

        <Section title="Trades">
          <TradeGrid />
          <div className="flex flex-wrap gap-2">
            {trades.map((t) => (
              <TradeIcon key={t.id} trade={t.id} size="sm" />
            ))}
          </div>
        </Section>

        <Section title="Job cards" note="Builder variant (left) and contractor feed variant (right).">
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            <JobCard job={jobs[0]} />
            <JobCard job={jobs[1]} />
            <JobCard job={jobs[3]} variant="feed" className="md:col-span-1" />
          </div>
        </Section>

        <Section title="Bid card">
          <div className="grid gap-3 md:grid-cols-2">
            <BidCard bid={bids[0]} best="Best match" onOpen={() => toast("Open profile", "info")} onAccept={() => toast("Bid accepted")} />
            <BidCard bid={bids[2]} accepted onOpen={() => {}} onAccept={() => {}} />
          </div>
        </Section>

        <Section title="Timeline, price, map">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <Timeline
                steps={[
                  { title: "Posted", detail: "7 Dec", state: "done" },
                  { title: "Team confirmed", detail: "8 Dec", state: "done" },
                  { title: "On site", detail: "Today", state: "current" },
                  { title: "Completed", state: "upcoming" },
                ]}
              />
            </Card>
            <div className="space-y-4">
              <Card className="flex flex-wrap items-end gap-6">
                <PriceText amount={950} unit="/day" size="xl" tone="teal" />
                <PriceText amount={1234567} size="lg" />
                <PriceText amount={85000} size="md" tone="primary" />
              </Card>
              <StaticMap
                className="h-40 rounded-card"
                pins={[
                  { id: "a", x: 30, y: 60, label: "Edappally" },
                  { id: "b", x: 65, y: 45, label: "Kakkanad", pulse: true },
                  { id: "c", x: 80, y: 75, tone: "teal", label: "₹950" },
                ]}
              />
            </div>
          </div>
        </Section>

        <Section title="Check-in button">
          <Card className="flex flex-wrap items-center justify-around gap-6 py-8">
            <CheckInButton
              state={ci}
              label="Check in"
              onPress={() => {
                setCi("locating");
                window.setTimeout(() => setCi("done"), 1600);
              }}
            />
            <CheckInButton state="idle" disabled onPress={() => {}} />
            <Button variant="gray" onClick={() => setCi("idle")}>Reset</Button>
          </Card>
        </Section>

        <Section title="Feedback and loading">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-3">
              <SkeletonCard />
              <div className="flex gap-3">
                <Skeleton className="h-11 flex-1" />
                <Skeleton className="size-11 rounded-full" />
              </div>
            </div>
            <Card>
              <EmptyState icon={Inbox} title="No bids yet" description="Teams nearby have been notified." action={<Button size="sm" variant="tinted">Refresh</Button>} className="py-6" />
            </Card>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="gray" onClick={() => toast("Bid accepted")}>Success toast</Button>
            <Button variant="gray" onClick={() => toast("Back online. Syncing…", "info")}>Info toast</Button>
            <Button variant="gray" onClick={() => toast("Couldn't reach server", "danger")}>Error toast</Button>
            <Button onClick={() => setSheet(true)} leading={<ChevronLeft className="size-5 rotate-90" aria-hidden />}>Open bottom sheet</Button>
          </div>
        </Section>
      </main>

      <BottomSheet open={sheet} onOpenChange={setSheet} title="Bottom sheet" snaps={["peek", "half", "full"]} defaultSnap="half" desktop="modal"
        footer={<Button fullWidth onClick={() => setSheet(false)}>Done</Button>}>
        <div className="space-y-3 px-4 pb-6 lg:px-6">
          <p className="text-callout text-label-2">Drag the handle to snap between peek, half and full, or flick down to dismiss. On desktop this becomes a centered modal.</p>
          {Array.from({ length: 8 }).map((_, i) => (
            <Card key={i} className="text-callout">Row {i + 1}</Card>
          ))}
        </div>
      </BottomSheet>
    </>
  );
}
