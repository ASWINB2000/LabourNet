"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { BedDouble, Check, FileText, Hammer, ImageIcon, Paperclip, Plus, Utensils, X } from "lucide-react";
import { trades, typicalRate } from "@/lib/trades";
import { addSiteAction } from "@/app/actions/onboarding";
import { postJobAction } from "@/app/actions/jobs";
import { useToast } from "@/components/ui/toast";
import { siteInputFromPicker } from "@/lib/geo/site-input";
import { ALLOWED_TYPES, MAX_UPLOAD_BYTES } from "@/lib/storage/validate";
import { addDays } from "@/lib/dates";
import type { PayModel, TradeSlug } from "@/lib/types";
import { cn, daysBetween, formatDay, formatIndian, formatINR } from "@/lib/utils";
import { LargeTitleNav } from "@/components/ui/large-title-nav";
import { Button } from "@/components/ui/button";
import { Stepper } from "@/components/ui/stepper";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextField } from "@/components/ui/text-field";
import { Switch } from "@/components/ui/switch";
import { InsetGroupedList } from "@/components/ui/list";
import { Chip } from "@/components/ui/chip";
import { Card } from "@/components/ui/card";
import { TradeGrid } from "@/components/domain/trade-tile";
import { TradeIcon } from "@/components/domain/trade-icon";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { MapView } from "@/components/map/map-view";
import { MapPin as SiteMapPin } from "@/components/map/map-pin";
import { SitePicker, type SitePickerResult } from "@/components/map/site-picker";
import type { Site } from "@/lib/types";
import { PriceText } from "@/components/domain/price-text";

const STEPS = ["Trades", "Site and dates", "Pay", "Extras", "Review"] as const;

const payUnits: Record<PayModel, { label: string; unit: string }> = {
  PER_DAY: { label: "Per day", unit: "/day" },
  PER_HOUR: { label: "Per hour", unit: "/hr" },
  FIXED: { label: "Fixed", unit: "total" },
  PER_SQFT: { label: "Per sq ft", unit: "/sq ft" },
};

const midRate = (slug: TradeSlug) => {
  const [lo, hi] = typicalRate(slug);
  return Math.round((lo + hi) / 2 / 50) * 50;
};

const slide = {
  enter: (d: number) => ({ opacity: 0, x: d * 48 }),
  center: { opacity: 1, x: 0 },
  exit: (d: number) => ({ opacity: 0, x: d * -48 }),
};

const MAX_FILES = 4;

export function PostJobFlow({ sites: savedSites, today }: { sites: Site[]; today: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const preset = params.get("trade") as TradeSlug | null;
  const presetValid = preset && trades.some((t) => t.id === preset) ? preset : null;

  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const { toast } = useToast();
  const [posting, setPosting] = useState(false);
  const [postedId, setPostedId] = useState<string | null>(null);
  const [postError, setPostError] = useState<string>();
  const [files, setFiles] = useState<File[]>([]);
  const [title, setTitle] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string>();

  const [heads, setHeads] = useState<Partial<Record<TradeSlug, number>>>(
    presetValid ? { [presetValid]: 4 } : {},
  );
  const [customSites, setCustomSites] = useState<Site[]>([]);
  const [siteId, setSiteId] = useState(savedSites[0]?.id ?? "");
  const [addingSite, setAddingSite] = useState(false);
  const [siteError, setSiteError] = useState<string>();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [start, setStart] = useState(addDays(today, 1));
  const [end, setEnd] = useState(addDays(today, 7));
  const [hours, setHours] = useState(8);
  const [shiftStart, setShiftStart] = useState("08:00");
  const [shiftEnd, setShiftEnd] = useState("17:00");
  const [payModel, setPayModel] = useState<PayModel>("PER_DAY");
  const [rates, setRates] = useState<Partial<Record<TradeSlug, string>>>(
    presetValid ? { [presetValid]: String(midRate(presetValid)) } : {},
  );
  const [food, setFood] = useState(true);
  const [stay, setStay] = useState(false);
  const [tools, setTools] = useState(true);
  const [notes, setNotes] = useState("");

  const selected = useMemo(
    () => trades.filter((t) => (heads[t.id] ?? 0) > 0),
    [heads],
  );
  const headcount = selected.reduce((n, t) => n + (heads[t.id] ?? 0), 0);
  const days = daysBetween(start, end);
  const allSites = useMemo(() => [...customSites, ...savedSites], [customSites, savedSites]);
  const site = allSites.find((s) => s.id === siteId) ?? allSites[0];

  /** Saves the picked site to the company straight away, so it is there next time too. */
  const addSite = async (r: SitePickerResult) => {
    setAddingSite(true);
    setSiteError(undefined);
    const res = await addSiteAction(siteInputFromPicker(r));
    setAddingSite(false);
    if (!res.ok) return setSiteError(res.error);
    setCustomSites((c) => [res.data, ...c]);
    setSiteId(res.data.id);
    setPickerOpen(false);
  };

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    setFileError(undefined);
    const next = [...files];
    for (const f of Array.from(list)) {
      if (next.length >= MAX_FILES) return setFileError(`You can attach up to ${MAX_FILES} files.`);
      if (!(ALLOWED_TYPES as readonly string[]).includes(f.type)) {
        setFileError(`${f.name} is not a JPEG, PNG, WebP or PDF file.`);
        continue;
      }
      if (f.size > MAX_UPLOAD_BYTES) {
        setFileError(`${f.name} is larger than 10 MB.`);
        continue;
      }
      next.push(f);
    }
    setFiles(next);
    if (fileInput.current) fileInput.current.value = "";
  };

  const rateOf = (slug: TradeSlug) => Number(rates[slug] ?? 0) || 0;
  const estimate = selected.reduce((sum, t) => {
    const n = heads[t.id] ?? 0;
    const r = rateOf(t.id);
    if (payModel === "PER_DAY") return sum + n * r * days;
    if (payModel === "PER_HOUR") return sum + n * r * hours * days;
    if (payModel === "FIXED") return sum + r;
    return sum;
  }, 0);

  const setHead = (slug: TradeSlug, n: number) => {
    setHeads((h) => ({ ...h, [slug]: n }));
    if (n > 0) setRates((r) => (r[slug] ? r : { ...r, [slug]: String(midRate(slug)) }));
  };
  const toggleTrade = (slug: TradeSlug) => {
    setHead(slug, (heads[slug] ?? 0) > 0 ? 0 : 2);
  };

  const hint = (slug: TradeSlug) => {
    const [lo, hi] = typicalRate(slug);
    if (payModel === "PER_DAY") return `Typical in Kochi: ${formatINR(lo)}–${formatINR(hi)}/day`;
    if (payModel === "PER_HOUR")
      return `Typical in Kochi: ${formatINR(Math.round(lo / 8))}–${formatINR(Math.round(hi / 8))}/hr`;
    if (payModel === "FIXED") return "Total price for the whole scope of work";
    return "Quote per square foot of finished work";
  };

  const valid = [
    selected.length > 0,
    !!site && !!start && !!end && end >= start && !!shiftStart && shiftEnd > shiftStart,
    selected.length > 0 && selected.every((t) => rateOf(t.id) > 0),
    true,
    true,
  ];

  const go = (n: number) => {
    setDir(n > step ? 1 : -1);
    setStep(n);
    window.scrollTo({ top: 0 });
  };

  const post = async () => {
    setPosting(true);
    setPostError(undefined);
    const fd = new FormData();
    fd.set(
      "payload",
      JSON.stringify({
        siteId: site.id,
        title: title.trim() || undefined,
        notes: notes.trim() || undefined,
        startDate: start,
        endDate: end,
        hoursPerDay: hours,
        shiftStart,
        shiftEnd,
        payModel,
        food,
        stay,
        tools,
        requirements: selected.map((t) => ({ tradeId: t.id, headcount: heads[t.id] ?? 0, rate: rateOf(t.id) })),
      }),
    );
    for (const f of files) fd.append("files", f);
    const res = await postJobAction(fd);
    setPosting(false);
    if (!res.ok) {
      setPostError(res.error);
      toast(res.error, "danger");
      return;
    }
    setPostedId(res.data.jobId);
  };

  useEffect(() => {
    if (!postedId) return;
    const t = window.setTimeout(() => router.push(`/b/jobs/${postedId}/bids`), 3600);
    return () => window.clearTimeout(t);
  }, [postedId, router]);

  if (postedId) return <PostedState headcount={headcount} siteName={site.area || site.name} jobId={postedId} />;

  return (
    <>
      <LargeTitleNav
        title="Post a job"
        large={false}
        back={{ href: "/b", label: "Cancel" }}
        containerClassName="max-w-2xl"
      />
      <main className="gutter mx-auto w-full max-w-2xl pb-40 pt-2">
        {/* progress */}
        <div className="mb-5" role="group" aria-label={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`}>
          <div className="mb-2 flex items-center justify-between text-footnote font-medium text-label-2">
            <span>
              Step {step + 1} of {STEPS.length}
            </span>
            <span>{STEPS[step]}</span>
          </div>
          <div className="flex gap-1.5">
            {STEPS.map((s, i) => (
              <span key={s} className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-fill-strong">
                <motion.span
                  className="absolute inset-0 origin-left rounded-full bg-primary"
                  initial={false}
                  animate={{ scaleX: i <= step ? 1 : 0 }}
                  transition={{ type: "spring", stiffness: 260, damping: 30 }}
                />
              </span>
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.div
            key={step}
            custom={dir}
            variants={slide}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: "spring", stiffness: 380, damping: 36, duration: 0.25 }}
          >
            {step === 0 && (
              <section>
                <h1 className="text-title-1">Who do you need?</h1>
                <p className="mb-5 mt-1 text-callout text-label-2">
                  Pick one or more trades, then set how many of each.
                </p>
                <TradeGrid
                  onSelect={(t) => toggleTrade(t.id)}
                  selected={selected.map((t) => t.id)}
                />
                {selected.length > 0 && (
                  <div className="mt-6">
                    <h2 className="mb-2 px-1 text-footnote font-medium uppercase tracking-wide text-label-2">
                      Headcount · {headcount} {headcount === 1 ? "worker" : "workers"}
                    </h2>
                    <InsetGroupedList>
                      {selected.map((t) => (
                        <div
                          key={t.id}
                          className="relative flex min-h-[64px] items-center gap-3 py-2 pl-4 pr-3 after:absolute after:bottom-0 after:left-[68px] after:right-0 after:h-px after:bg-separator after:content-[''] last:after:hidden"
                        >
                          <TradeIcon trade={t.id} size="sm" />
                          <span className="flex-1 text-body font-medium">{t.nameEn}</span>
                          <Stepper
                            label={`${t.nameEn} headcount`}
                            value={heads[t.id] ?? 0}
                            min={0}
                            max={99}
                            onChange={(v) => setHead(t.id, v)}
                          />
                        </div>
                      ))}
                    </InsetGroupedList>
                  </div>
                )}
              </section>
            )}

            {step === 1 && (
              <section className="space-y-6">
                <div>
                  <h1 className="text-title-1">Where and when?</h1>
                  <p className="mt-1 text-callout text-label-2">Choose the site and your working dates.</p>
                </div>
                <div role="radiogroup" aria-label="Site" className="grid gap-3 sm:grid-cols-2">
                  {allSites.map((s) => {
                    const on = s.id === siteId;
                    return (
                      <div
                        key={s.id}
                        className={cn(
                          "relative overflow-hidden rounded-card bg-card shadow-card ring-2 transition-shadow",
                          on ? "ring-primary" : "ring-transparent",
                        )}
                      >
                        <MapView
                          interactive={false}
                          center={s}
                          zoom={15}
                          className="h-[104px]"
                          label={`Map of ${s.name}`}
                        >
                          <SiteMapPin lat={s.lat} lng={s.lng} size="sm" />
                        </MapView>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => setSiteId(s.id)}
                          className="flex min-h-[64px] w-full cursor-pointer items-center gap-3 px-4 py-3 text-left outline-none active:bg-fill"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-body font-semibold">{s.name}</span>
                            <span className="block truncate text-footnote text-label-2">{s.address}</span>
                          </span>
                          <span
                            className={cn(
                              "grid size-[22px] shrink-0 place-items-center rounded-full border-2",
                              on ? "border-primary bg-primary text-white" : "border-label-3",
                            )}
                          >
                            {on && <Check className="size-3.5" strokeWidth={3.5} aria-hidden />}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-card border-2 border-dashed border-separator bg-fill/50 px-4 py-5 text-primary-ink outline-none active:bg-fill sm:min-h-full"
                  >
                    <span className="grid size-10 place-items-center rounded-full bg-primary-tint">
                      <Plus className="size-5" strokeWidth={2.5} aria-hidden />
                    </span>
                    <span className="text-subhead font-semibold">Add new site</span>
                    <span className="text-footnote text-label-2">Search an address or drop a pin</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <DateField label="Start date" value={start} onChange={setStart} />
                  <DateField label="End date" value={end} min={start} onChange={setEnd} />
                </div>
                {end < start && <p className="-mt-3 px-1 text-footnote text-danger-ink">End date must be after the start date.</p>}

                <Card className="flex items-center justify-between">
                  <div>
                    <div className="text-body font-medium">Working hours per day</div>
                    <div className="text-footnote text-label-2">{days} working days in total</div>
                  </div>
                  <Stepper label="hours per day" value={hours} min={4} max={12} onChange={setHours} format={(v) => `${v}h`} />
                </Card>

                <div className="grid grid-cols-2 gap-3">
                  <TimeField label="Shift starts" value={shiftStart} onChange={setShiftStart} />
                  <TimeField label="Shift ends" value={shiftEnd} onChange={setShiftEnd} />
                </div>
                {shiftEnd <= shiftStart ? (
                  <p className="-mt-3 px-1 text-footnote text-danger-ink">Shift end must be after the start.</p>
                ) : (
                  <p className="-mt-3 px-1 text-footnote text-label-2">We alert you 30 minutes after the shift starts if workers have not checked in. Random spot checks run between the first and last hour.</p>
                )}
              </section>
            )}

            {step === 2 && (
              <section className="space-y-6">
                <div>
                  <h1 className="text-title-1">How will you pay?</h1>
                  <p className="mt-1 text-callout text-label-2">Teams bid against your rate.</p>
                </div>
                <SegmentedControl
                  label="Pay model"
                  value={payModel}
                  onChange={setPayModel}
                  options={(Object.keys(payUnits) as PayModel[]).map((k) => ({ value: k, label: payUnits[k].label }))}
                />
                <div className="space-y-4">
                  {selected.map((t) => (
                    <TextField
                      key={t.id}
                      label={`${t.nameEn} · ${heads[t.id]} ${heads[t.id] === 1 ? "worker" : "workers"}`}
                      prefix="₹"
                      suffix={payUnits[payModel].unit}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={rates[t.id] ?? ""}
                      placeholder="0"
                      onChange={(e) => setRates((r) => ({ ...r, [t.id]: e.target.value.replace(/\D/g, "") }))}
                      hint={hint(t.id)}
                    />
                  ))}
                </div>
              </section>
            )}

            {step === 3 && (
              <section className="space-y-6">
                <div>
                  <h1 className="text-title-1">Anything extra?</h1>
                  <p className="mt-1 text-callout text-label-2">Teams bid better when they know what to expect.</p>
                </div>
                <InsetGroupedList>
                  <SwitchRow icon={Utensils} color="#D97706" title="Food provided" sub="Lunch and tea on site" checked={food} onChange={setFood} />
                  <SwitchRow icon={BedDouble} color="#2563EB" title="Stay provided" sub="Accommodation for the crew" checked={stay} onChange={setStay} />
                  <SwitchRow icon={Hammer} color="#7C3AED" title="Tools provided" sub="Scaffolding and power tools" checked={tools} onChange={setTools} />
                </InsetGroupedList>
                <TextField
                  label="Job title (optional)"
                  value={title}
                  maxLength={140}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Block masonry and plastering, Tower B"
                  hint="Leave blank and we write one from the trades and site."
                />
                <TextField
                  label="Notes for teams (optional)"
                  multiline
                  rows={4}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Floors, material availability, safety requirements…"
                />
                <div>
                  <div className="mb-1.5 px-1 text-footnote font-medium text-label-2">Drawings and BOQ (optional)</div>
                  <input
                    ref={fileInput}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) => addFiles(e.target.files)}
                    className="sr-only"
                    aria-label="Attach drawings or BOQ"
                    data-testid="attachment-input"
                  />
                  {files.length > 0 && (
                    <ul className="mb-2 overflow-hidden rounded-card bg-card shadow-card">
                      {files.map((f, i) => (
                        <li key={`${f.name}-${i}`} className="relative flex min-h-[56px] items-center gap-3 py-2 pl-4 pr-2 after:absolute after:bottom-0 after:left-[60px] after:right-0 after:h-px after:bg-separator last:after:hidden">
                          <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-primary-tint text-primary-ink">
                            {f.type === "application/pdf" ? <FileText className="size-5" aria-hidden /> : <ImageIcon className="size-5" aria-hidden />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-body">{f.name}</span>
                            <span className="block text-footnote text-label-2">{(f.size / 1024 / 1024).toFixed(1)} MB</span>
                          </span>
                          <button
                            type="button"
                            aria-label={`Remove ${f.name}`}
                            onClick={() => setFiles((all) => all.filter((_, j) => j !== i))}
                            className="grid size-11 place-items-center rounded-full text-label-2 outline-none active:bg-fill"
                          >
                            <X className="size-5" aria-hidden />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {files.length < MAX_FILES && (
                    <button
                      type="button"
                      onClick={() => fileInput.current?.click()}
                      className="flex min-h-[64px] w-full cursor-pointer items-center justify-center gap-2 rounded-card border-2 border-dashed border-separator bg-fill/50 px-4 py-4 text-subhead font-semibold text-primary-ink outline-none active:bg-fill"
                    >
                      <Paperclip className="size-5" aria-hidden />
                      Attach photos or PDFs
                    </button>
                  )}
                  <p className="mt-1.5 px-1 text-footnote text-label-2">JPEG, PNG, WebP or PDF, up to 10 MB each. Only teams who can see the job can open them.</p>
                  {fileError && <p role="alert" className="mt-1 px-1 text-footnote text-danger-ink">{fileError}</p>}
                </div>
              </section>
            )}

            {step === 4 && (
              <section className="space-y-5">
                <div>
                  <h1 className="text-title-1">Review and post</h1>
                  <p className="mt-1 text-callout text-label-2">Teams nearby are notified right away.</p>
                </div>
                <Card className="space-y-4 p-5">
                  <div className="space-y-3">
                    {selected.map((t) => (
                      <div key={t.id} className="flex items-center gap-3">
                        <TradeIcon trade={t.id} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="text-body font-medium">
                            {heads[t.id]} × {t.nameEn}
                          </div>
                        </div>
                        <PriceText amount={rateOf(t.id)} unit={payUnits[payModel].unit} size="md" />
                      </div>
                    ))}
                  </div>
                  <hr className="border-separator" />
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-callout">
                    <dt className="text-label-2">Site</dt>
                    <dd className="text-right font-medium">{site.name}, {site.area}</dd>
                    <dt className="text-label-2">Dates</dt>
                    <dd className="text-right font-medium">
                      {formatDay(start)} – {formatDay(end)} ({days} days)
                    </dd>
                    <dt className="text-label-2">Hours</dt>
                    <dd className="text-right font-medium">{hours} hours/day · {shiftStart}–{shiftEnd}</dd>
                  </dl>
                  <div className="flex flex-wrap gap-1.5">
                    {food && <Chip icon={Utensils}>Food</Chip>}
                    {stay && <Chip icon={BedDouble}>Stay</Chip>}
                    {tools && <Chip icon={Hammer}>Tools</Chip>}
                    {!food && !stay && !tools && <Chip>No extras</Chip>}
                    {files.length > 0 && <Chip icon={Paperclip}>{files.length} {files.length === 1 ? "file" : "files"}</Chip>}
                  </div>
                  {notes && <p className="rounded-input bg-fill p-3 text-subhead text-label-2">{notes}</p>}
                </Card>
                {postError && <p role="alert" className="px-1 text-footnote text-danger-ink">{postError}</p>}
                <Card className="border border-teal/30 bg-teal-tint p-5 shadow-none">
                  <div className="text-footnote font-medium uppercase tracking-wide text-label-2">
                    Estimated total
                  </div>
                  {estimate > 0 ? (
                    <>
                      <PriceText amount={estimate} size="xl" tone="teal" className="mt-1" />
                      <p className="mt-1 text-footnote text-label-2">
                        {headcount} workers · {days} days
                        {payModel === "PER_HOUR" ? ` · ${hours} h/day` : ""}. Final amount follows the accepted bid.
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-callout text-label-2">
                      Billed on measured area (₹{formatIndian(selected.reduce((s, t) => s + rateOf(t.id), 0))} per sq ft combined).
                    </p>
                  )}
                </Card>
              </section>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* sticky action bar */}
      <div className="glass fixed inset-x-0 bottom-0 z-40 border-t border-separator lg:left-[var(--sidebar-w)]">
        <div className="gutter mx-auto flex w-full max-w-2xl gap-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
          {step > 0 && (
            <Button variant="gray" onClick={() => go(step - 1)} className="w-[104px]">
              Back
            </Button>
          )}
          {step < STEPS.length - 1 ? (
            <Button fullWidth disabled={!valid[step]} onClick={() => go(step + 1)}>
              Continue
            </Button>
          ) : (
            <Button fullWidth loading={posting} onClick={post}>
              Post job
            </Button>
          )}
        </div>
      </div>

      <BottomSheet
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        title="Add new site"
        snaps={["full"]}
        defaultSnap="full"
        desktop="modal"
        className="overflow-hidden"
      >
        {pickerOpen && (
          <SitePicker
            initial={{ lat: site.lat, lng: site.lng }}
            initialRadiusM={200}
            confirmLabel={addingSite ? "Saving…" : "Use this site"}
            onConfirm={addSite}
          />
        )}
        {siteError && <p role="alert" className="px-4 pb-3 text-footnote text-danger-ink">{siteError}</p>}
      </BottomSheet>
    </>
  );
}

function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="mb-1.5 block px-1 text-footnote font-medium text-label-2">{label}</span>
      <input
        type="time"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-[52px] w-full min-w-0 rounded-[12px] bg-card px-3 text-[17px] text-label ring-1 ring-inset ring-separator outline-none focus:ring-2 focus:ring-primary"
      />
    </label>
  );
}

function DateField({
  label,
  value,
  min,
  onChange,
}: {
  label: string;
  value: string;
  min?: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block px-1 text-footnote font-medium text-label-2">{label}</span>
      <input
        type="date"
        value={value}
        min={min}
        onChange={(e) => onChange(e.target.value)}
        className="h-[52px] w-full min-w-0 rounded-[12px] bg-card px-3 text-[17px] text-label ring-1 ring-inset ring-separator outline-none focus:ring-2 focus:ring-primary"
      />
    </label>
  );
}

function SwitchRow({
  icon: Icon,
  color,
  title,
  sub,
  checked,
  onChange,
}: {
  icon: typeof Utensils;
  color: string;
  title: string;
  sub: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="relative flex min-h-[64px] items-center gap-3 py-2 pl-4 pr-3 after:absolute after:bottom-0 after:left-[60px] after:right-0 after:h-px after:bg-separator after:content-[''] last:after:hidden">
      <span className="grid size-8 shrink-0 place-items-center rounded-[8px] text-white" style={{ background: color }}>
        <Icon className="size-[18px]" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-body">{title}</span>
        <span className="block text-footnote text-label-2">{sub}</span>
      </span>
      <Switch label={title} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function PostedState({ headcount, siteName, jobId }: { headcount: number; siteName: string; jobId: string }) {
  return (
    <main className="grid min-h-dvh place-items-center px-6 pb-safe pt-safe lg:pl-0">
      <div className="flex max-w-sm flex-col items-center text-center">
        <motion.div
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 16 }}
          className="grid size-24 place-items-center rounded-full bg-teal text-white shadow-[0_12px_32px_rgba(15,118,110,0.35)]"
        >
          <svg viewBox="0 0 24 24" className="size-12" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <motion.path
              d="M5 12.5l4.5 4.5L19 7.5"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ delay: 0.25, duration: 0.45, ease: "easeOut" }}
            />
          </svg>
        </motion.div>
        <h1 className="mt-6 text-title-1">Job posted</h1>
        <p className="mt-2 text-body text-label-2">
          Notifying teams near {siteName} for {headcount} {headcount === 1 ? "worker" : "workers"}…
        </p>
        <Button href={`/b/jobs/${jobId}/bids`} className="mt-8" size="lg">
          View bids
        </Button>
        <p className="mt-3 text-footnote text-label-3">Taking you to your bids…</p>
      </div>
    </main>
  );
}
