"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Camera, Check, ExternalLink, MapPin, MapPinOff, RefreshCw, ShieldCheck } from "lucide-react";
import { jobTimeline, sites, todayCrew } from "@/lib/mock";
import { cn } from "@/lib/utils";
import { LargeTitleNav } from "@/components/ui/large-title-nav";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/ui/status-pill";
import { Avatar } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { SectionHeader } from "@/components/ui/section-header";
import { CheckInButton } from "@/components/domain/check-in-button";
import { StaticMap } from "@/components/domain/static-map";
import { Timeline, type TimelineStep } from "@/components/domain/timeline";

type Stage = "idle" | "locating" | "photo" | "done";

export default function TodayPage() {
  const site = sites[0];
  const [outside, setOutside] = useState(false);
  const [stage, setStage] = useState<Stage>("idle");
  const [photo, setPhoto] = useState<string | null>(null);
  const [present, setPresent] = useState<Record<string, boolean>>(
    Object.fromEntries(todayCrew.map((c, i) => [c.id, i < 6])),
  );
  const [time, setTime] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    return () => {
      if (photo) URL.revokeObjectURL(photo);
    };
  }, [photo]);

  const presentCount = Object.values(present).filter(Boolean).length;

  const press = () => {
    if (outside || stage !== "idle") return;
    setStage("locating");
    // Must run inside the user gesture so mobile browsers open the camera.
    inputRef.current?.click();
    timer.current = window.setTimeout(() => setStage("photo"), 1400);
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) setPhoto(URL.createObjectURL(f));
    e.target.value = "";
  };

  const confirm = () => {
    setTime(new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }));
    setStage("done");
  };

  const steps: TimelineStep[] = jobTimeline.map((s) => {
    if (stage !== "done") return s;
    if (s.title === "On site") return { ...s, state: "done", detail: `Checked in ${time}` };
    if (s.title === "Milestone 1") return { ...s, state: "current" };
    return s;
  });

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.name + ", " + site.address)}`;

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={onFile}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
      />
      <LargeTitleNav title="Today" subtitle="Monday, 14 December" />
      <main className="gutter mx-auto w-full max-w-[1000px] pb-10 pt-1 lg:grid lg:grid-cols-[1fr_340px] lg:items-start lg:gap-6">
        <div className="space-y-5">
          {/* Site card */}
          <Card className="overflow-hidden p-0">
            <StaticMap
              className="h-36"
              pins={[{ id: "site", x: 60, y: 62, label: "Your site" }]}
            />
            <div className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-headline">{site.name}</h2>
                  <p className="text-subhead text-label-2">{site.address}</p>
                </div>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-primary-tint px-3.5 text-subhead font-semibold text-primary-ink outline-none"
                >
                  Open in Maps
                  <ExternalLink className="size-4" aria-hidden />
                </a>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {outside ? (
                  <StatusPill tone="warning">
                    <MapPinOff className="size-3.5" aria-hidden />
                    You&apos;re 1.2 km from the site
                  </StatusPill>
                ) : (
                  <StatusPill tone="teal">
                    <MapPin className="size-3.5" aria-hidden />
                    You&apos;re at the site · 38 m away
                  </StatusPill>
                )}
              </div>
            </div>
          </Card>

          {/* Check-in */}
          <Card className="px-4 py-6">
            <AnimatePresence mode="wait" initial={false}>
              {(stage === "idle" || stage === "locating") && (
                <motion.div
                  key="btn"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  className="flex flex-col items-center text-center"
                >
                  <CheckInButton
                    state={stage === "locating" ? "locating" : "idle"}
                    disabled={outside}
                    label="Check in"
                    onPress={press}
                  />
                  <h2 className="mt-5 text-title-3">Check in at {site.area}</h2>
                  <p className="mt-1 max-w-xs text-subhead text-label-2">
                    {outside
                      ? "Check-in unlocks when you are within 200 m of the site."
                      : "Tap to take a group photo. We check your location once, never in the background."}
                  </p>
                </motion.div>
              )}

              {stage === "photo" && (
                <motion.div
                  key="photo"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="space-y-5"
                >
                  <div className="flex items-center gap-2 text-subhead font-medium text-teal-ink">
                    <ShieldCheck className="size-5" aria-hidden />
                    Location verified · inside site boundary
                  </div>

                  <div>
                    <h2 className="mb-2 text-headline">Group photo</h2>
                    <button type="button" onClick={() => inputRef.current?.click()} className="relative block w-full cursor-pointer overflow-hidden rounded-card text-left outline-none focus-visible:ring-2 focus-visible:ring-primary">
                      {photo ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={photo} alt="Group photo at the site" className="h-48 w-full object-cover" />
                          <span className="glass absolute bottom-2 right-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-footnote font-semibold">
                            <RefreshCw className="size-3.5" aria-hidden /> Retake
                          </span>
                        </>
                      ) : (
                        <span className="flex h-40 flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-separator bg-fill text-label-2">
                          <Camera className="size-8" strokeWidth={1.5} aria-hidden />
                          <span className="text-subhead font-semibold text-label">Take a group photo</span>
                          <span className="text-footnote">Everyone present, site visible</span>
                        </span>
                      )}
                    </button>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <h2 className="text-headline">Who is here?</h2>
                      <button
                        type="button"
                        className="h-11 px-1 text-subhead font-medium text-primary-ink"
                        onClick={() =>
                          setPresent(
                            Object.fromEntries(
                              todayCrew.map((c) => [c.id, presentCount !== todayCrew.length]),
                            ),
                          )
                        }
                      >
                        {presentCount === todayCrew.length ? "Clear all" : "Select all"}
                      </button>
                    </div>
                    <ul className="overflow-hidden rounded-card bg-fill/60 ring-1 ring-separator">
                      {todayCrew.map((c) => {
                        const on = present[c.id];
                        return (
                          <li key={c.id} className="border-b border-separator last:border-0">
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={on}
                              onClick={() => setPresent((p) => ({ ...p, [c.id]: !p[c.id] }))}
                              className="flex min-h-[56px] w-full items-center gap-3 px-3 py-2 text-left outline-none active:bg-fill"
                            >
                              <Avatar name={c.name} size="sm" />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-body">{c.name}</span>
                                <span className="block text-footnote text-label-2">{c.role}</span>
                              </span>
                              <span
                                className={cn(
                                  "grid size-[26px] place-items-center rounded-full border-2 transition-colors",
                                  on ? "border-teal bg-teal text-white" : "border-label-3",
                                )}
                              >
                                {on && <Check className="size-4" strokeWidth={3.5} aria-hidden />}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  <Button fullWidth disabled={!photo || presentCount === 0} onClick={confirm}>
                    Confirm check-in · {presentCount} present
                  </Button>
                  {!photo && (
                    <p className="-mt-2 text-center text-footnote text-label-2">Add a photo to continue.</p>
                  )}
                </motion.div>
              )}

              {stage === "done" && (
                <motion.div
                  key="done"
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center text-center"
                >
                  <motion.div
                    initial={{ scale: 0.5 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 260, damping: 14 }}
                    className="grid size-24 place-items-center rounded-full bg-teal text-white shadow-[0_12px_32px_rgba(15,118,110,0.35)]"
                  >
                    <svg viewBox="0 0 24 24" className="size-12" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.2, duration: 0.45 }} />
                    </svg>
                  </motion.div>
                  <h2 className="mt-5 text-title-2">Checked in at {time}</h2>
                  <p className="mt-1 text-callout text-label-2">
                    {presentCount} of {todayCrew.length} present · {site.name}
                  </p>
                  <div className="mt-4 flex items-center gap-3">
                    {photo && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photo} alt="Check-in photo" className="size-14 rounded-[12px] object-cover" />
                    )}
                    <StatusPill tone="teal">GPS verified</StatusPill>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>

          {/* Dev toggle */}
          <div className="flex items-center gap-3 rounded-card border border-dashed border-separator px-4 py-1.5">
            <div className="min-w-0 flex-1">
              <div className="text-subhead font-medium">Simulate being outside the site</div>
              <div className="text-footnote text-label-2">Dev only · tests the geofence lock</div>
            </div>
            <Switch label="Simulate outside the site" checked={outside} onCheckedChange={setOutside} disabled={stage !== "idle"} />
          </div>
        </div>

        <aside className="mt-6 lg:mt-0">
          <SectionHeader title="Job progress" />
          <Card className="p-5">
            <p className="mb-4 text-footnote font-medium uppercase tracking-wide text-label-2">
              Block masonry, Tower B
            </p>
            <Timeline steps={steps} />
          </Card>
        </aside>
      </main>
    </>
  );
}
