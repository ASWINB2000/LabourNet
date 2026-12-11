"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, Clock, ScanFace, ShieldCheck, Timer, UserRound } from "lucide-react";
import { requestSupervisorAction, verifyFaceAction } from "@/app/actions/face";
import type { TodayCrewMember, TodayEngagement } from "@/lib/data/presence";
import { MAX_FACE_ATTEMPTS } from "@/lib/face/constants";
import type { GeoFix } from "@/lib/geo/use-geolocation";
import { tradeById } from "@/lib/trades";
import type { TradeSlug } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionHeader } from "@/components/ui/section-header";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { StatusPill, type Tone } from "@/components/ui/status-pill";
import { useToast } from "@/components/ui/toast";
import { FaceCapture, type ScanVerdict } from "@/components/face/face-capture";

type Kind = "CHECK_IN" | "CHECK_OUT" | "SPOT_CHECK";
interface Target {
  kind: Kind;
  /** The person the lead tapped; undefined = "Scan next" (the server works out who it is) */
  workerId?: string;
  key: number;
}

/** What one crew row shows for the current mode. */
function rowStatus(c: TodayCrewMember, mode: "in" | "out"): { label: string; tone: Tone; icon?: "check" | "wait" } {
  if (mode === "out" && c.outStatus === "verified") return { label: "Checked out", tone: "teal", icon: "check" };
  if (mode === "out" && c.outStatus === "pending") return { label: "Awaiting supervisor", tone: "warning", icon: "wait" };
  const s = c.inStatus;
  if (s === "verified") return { label: c.inMethod === "supervisor" ? "Approved by supervisor" : "Face verified", tone: "teal", icon: "check" };
  if (s === "pending") return { label: "Awaiting supervisor", tone: "warning", icon: "wait" };
  if (s === "rejected") return { label: "Not approved · try again", tone: "danger" };
  return c.face === "opted_out" ? { label: "Opted out", tone: "neutral" } : { label: "Not checked in", tone: "neutral" };
}

/** How old a GPS reading is, measured on this phone's own clock. */
const fixAge = (f: GeoFix) => Math.max(0, Math.round(performance.now() - (f.receivedAt ?? performance.now())));

function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(t);
  }, [ms]);
  return now;
}

const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export function Kiosk({ data, fix, locationOk, locationHint }: { data: TodayEngagement; fix: GeoFix | null; locationOk: boolean; locationHint: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const { crew, spotCheck } = data;
  const [target, setTarget] = useState<Target | null>(null);
  const [picker, setPicker] = useState<{ photo: Blob | null; kind: Kind } | null>(null);
  const [sending, setSending] = useState(false);
  const [doneIds, setDoneIds] = useState<Set<string>>(new Set());
  const now = useNow(1000);

  const needIn = crew.filter((c) => c.inStatus === "none" || c.inStatus === "rejected");
  const needOut = crew.filter((c) => c.onSite && c.inStatus === "verified");
  const [modeChoice, setModeChoice] = useState<"in" | "out" | null>(null);
  const mode: "in" | "out" = modeChoice ?? (needIn.length > 0 ? "in" : "out");
  const upcoming = data.state === "upcoming";
  const allDone = needIn.length === 0 && needOut.length === 0;

  // Keep the page fresh: spot-check windows open on their own, approvals arrive from the supervisor.
  useEffect(() => {
    const t = window.setInterval(() => document.visibilityState === "visible" && router.refresh(), 60_000);
    return () => window.clearInterval(t);
  }, [router]);

  const spotLeft = spotCheck ? Math.max(0, new Date(spotCheck.closesAt).getTime() - now) : 0;
  const spotPending = spotCheck?.workers.filter((w) => !w.done) ?? [];

  const eligibleFor = useCallback(
    (kind: Kind): TodayCrewMember[] => {
      if (kind === "SPOT_CHECK") return crew.filter((c) => spotCheck?.workers.some((w) => w.workerId === c.workerId && !w.done) && !doneIds.has(c.workerId + kind));
      const list = kind === "CHECK_IN" ? needIn : needOut;
      return list.filter((c) => !doneIds.has(c.workerId + kind));
    },
    [crew, spotCheck, needIn, needOut, doneIds],
  );

  const fixParams = () => (fix ? { lat: fix.lat, lng: fix.lng, accuracyM: fix.accuracyM, fixAgeMs: fixAge(fix) } : null);
  const kindOf = (): Kind => (mode === "in" ? "CHECK_IN" : "CHECK_OUT");

  const verify = async (t: Target, r: Parameters<React.ComponentProps<typeof FaceCapture>["onScan"]>[0]): Promise<ScanVerdict> => {
    const fp = fixParams();
    if (!fp) return { ok: false, message: "We could not read your location. Wait a moment and try again.", attemptsLeft: MAX_FACE_ATTEMPTS };
    const fd = new FormData();
    fd.set("payload", JSON.stringify({ engagementId: data.engagementId, kind: t.kind, spotCheckId: t.kind === "SPOT_CHECK" ? spotCheck?.id : undefined, expectedWorkerId: t.workerId, embedding: r.embedding, livenessPassed: r.liveness.passed, ...fp }));
    if (r.photo) fd.set("photo", new File([r.photo], "check.jpg", { type: "image/jpeg" }));
    const res = await verifyFaceAction(fd);
    if (!res.ok) return { ok: false, message: res.error, attemptsLeft: triesFor(t) };
    const v = res.data;
    if (v.verified) {
      setDoneIds((s) => new Set(s).add(v.workerId + t.kind));
      return { ok: true, name: v.name, detail: t.kind === "CHECK_OUT" ? "Checked out" : t.kind === "SPOT_CHECK" ? "Spot check passed" : "Checked in" };
    }
    return { ok: false, message: v.message, attemptsLeft: v.attemptsLeft };
  };

  const triesFor = (t: Target) => {
    if (!t.workerId) return MAX_FACE_ATTEMPTS;
    if (t.kind === "SPOT_CHECK") return spotCheck?.workers.find((w) => w.workerId === t.workerId)?.triesLeft ?? MAX_FACE_ATTEMPTS;
    const c = crew.find((x) => x.workerId === t.workerId);
    return (t.kind === "CHECK_IN" ? c?.triesLeftIn : c?.triesLeftOut) ?? MAX_FACE_ATTEMPTS;
  };

  const sendToSupervisor = async (workerId: string, kind: Kind, photo: Blob | null): Promise<boolean> => {
    const fp = fixParams();
    if (!fp) {
      toast("We could not read your location yet.", "danger");
      return false;
    }
    setSending(true);
    const fd = new FormData();
    fd.set("payload", JSON.stringify({ engagementId: data.engagementId, kind, spotCheckId: kind === "SPOT_CHECK" ? spotCheck?.id : undefined, workerId, ...fp }));
    if (photo) fd.set("photo", new File([photo], "check.jpg", { type: "image/jpeg" }));
    const res = await requestSupervisorAction(fd);
    setSending(false);
    if (!res.ok) {
      toast(res.error, "danger");
      return false;
    }
    setDoneIds((s) => new Set(s).add(workerId + kind));
    toast("Sent to the supervisor for approval", "info");
    router.refresh();
    return true;
  };

  const startScan = (kind: Kind, workerId?: string) => setTarget({ kind, workerId, key: Date.now() });
  const close = () => {
    setTarget(null);
    router.refresh();
  };
  const advance = () => {
    // Success tick finished: hand the phone to the next person who can be scanned, or close.
    const t = target;
    if (!t) return;
    router.refresh();
    const next = eligibleFor(t.kind).filter((c) => c.face === "enrolled" && c.workerId !== t.workerId);
    if (next.length > 0) setTarget({ kind: t.kind, key: Date.now() });
    else setTarget(null);
  };

  const options = useMemo(() => (target ? eligibleFor(target.kind).map((c) => ({ id: c.workerId, name: c.name })) : []), [target, eligibleFor]);
  const expected = target?.workerId ? (crew.find((c) => c.workerId === target.workerId) ?? null) : null;

  const rows = mode === "in" ? crew : crew.filter((c) => c.inStatus !== "none" || c.outStatus !== "none");
  const inCount = crew.filter((c) => c.inStatus === "verified").length;
  const pendingCount = crew.filter((c) => c.inStatus === "pending").length;

  return (
    <div className="space-y-5">
      <AnimatePresence>
        {spotCheck && (
          <motion.section
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            aria-label="Spot check"
            data-testid="spot-banner"
            className="overflow-hidden rounded-card bg-gradient-to-br from-primary to-primary-pressed p-4 text-on-primary shadow-[0_10px_30px_rgba(194,65,12,0.28)]"
          >
            <div className="flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white/20"><Timer className="size-6" aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <div className="text-headline">Quick check — 15 min</div>
                <div className="text-footnote opacity-90">Scan {spotCheck.workers.length === 1 ? "this person" : `these ${spotCheck.workers.length} people`} at the site</div>
              </div>
              <div className="text-right">
                <div className="text-title-2 tabular-nums leading-none" data-testid="spot-countdown">{mmss(spotLeft)}</div>
                <div className="text-caption opacity-90">left</div>
              </div>
            </div>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {spotCheck.workers.map((w) => (
                <li key={w.workerId} className={cn("inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-footnote font-semibold", w.done ? "bg-white text-primary-ink" : "bg-white/20")}>
                  {w.done && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
                  {w.name}
                </li>
              ))}
            </ul>
            {spotPending.length > 0 && (
              <Button fullWidth variant="gray" className="mt-3 !bg-white !text-primary-ink" disabled={!locationOk} onClick={() => startScan("SPOT_CHECK")} leading={<ScanFace className="size-5" aria-hidden />}>
                Start spot check
              </Button>
            )}
            {!locationOk && <p className="mt-2 text-footnote opacity-90">{locationHint}</p>}
          </motion.section>
        )}
      </AnimatePresence>

      <Card className="space-y-4 px-4 py-5">
        {upcoming ? (
          <div className="flex flex-col items-center py-4 text-center">
            <div className="grid size-16 place-items-center rounded-full bg-primary-tint text-primary-ink"><Clock className="size-8" aria-hidden /></div>
            <h2 className="mt-4 text-title-3">Check-in opens on the first day</h2>
            <p className="mt-1 max-w-xs text-subhead text-label-2">Come back on the day the job starts, at the site.</p>
          </div>
        ) : allDone ? (
          <div className="flex flex-col items-center py-2 text-center">
            <div className="grid size-20 place-items-center rounded-full bg-teal text-white shadow-[0_12px_32px_rgba(15,118,110,0.35)]"><Check className="size-10" strokeWidth={3} aria-hidden /></div>
            <h2 className="mt-5 text-title-2">All done for today</h2>
            <p className="mt-1 text-callout text-label-2">{crew.length} checked in and out · {data.site.name}</p>
            {pendingCount > 0 && <div className="mt-3"><StatusPill tone="warning">{pendingCount} waiting for the supervisor</StatusPill></div>}
          </div>
        ) : (
          <>
            <ol className="flex items-center gap-2 text-footnote" aria-label="Steps">
              <li className="flex items-center gap-1.5 font-semibold text-teal-ink"><span className="grid size-5 place-items-center rounded-full bg-teal text-white"><Check className="size-3" strokeWidth={3.5} aria-hidden /></span>Location</li>
              <span className="h-px flex-1 bg-separator" aria-hidden />
              <li className="flex items-center gap-1.5 font-semibold"><span className="grid size-5 place-items-center rounded-full bg-primary text-[11px] text-white">2</span>Crew face check</li>
            </ol>
            {needIn.length > 0 && needOut.length > 0 && (
              <SegmentedControl label="Mode" value={mode} onChange={setModeChoice} options={[{ value: "in", label: `Check in · ${needIn.length}` }, { value: "out", label: `Check out · ${needOut.length}` }]} />
            )}
            <div>
              <h2 className="text-title-3">{mode === "in" ? "Hand the phone to each worker" : "Check out for the day"}</h2>
              <p className="mt-0.5 text-subhead text-label-2" data-testid="kiosk-hint">
                {locationOk ? (mode === "in" ? "Each person looks at the camera, blinks and turns their head a little. It takes about 3 seconds." : "One quick scan each as they leave.") : locationHint}
              </p>
            </div>
            <Button fullWidth size="lg" disabled={!locationOk || eligibleFor(kindOf()).length === 0} onClick={() => startScan(kindOf())} leading={<ScanFace className="size-5" aria-hidden />} data-testid="scan-next">
              {eligibleFor(kindOf()).some((c) => c.face === "enrolled") ? "Scan next" : "Send people to the supervisor"}
            </Button>
          </>
        )}
        {!upcoming && <p className="sr-only" aria-live="polite">{inCount} verified</p>}
      </Card>

      {!upcoming && (
        <div>
          <SectionHeader title="Crew" />
          <p className="-mt-1 mb-2 px-1 text-footnote text-label-2">{inCount} of {crew.length} checked in{pendingCount > 0 ? ` · ${pendingCount} waiting for the supervisor` : ""}</p>
          <Card className="p-0">
            <ul data-testid="crew-list">
              {rows.map((c) => {
                const st = rowStatus(c, mode);
                const kind = kindOf();
                const due = eligibleFor(kind).some((x) => x.workerId === c.workerId);
                const canFace = due && c.face === "enrolled" && (kind === "CHECK_IN" ? c.triesLeftIn : c.triesLeftOut) > 0;
                const canSupervisor = due && !canFace;
                return (
                  <li key={c.workerId} className="flex items-center gap-3 border-b border-separator last:border-0" data-testid="crew-row" data-status={st.label}>
                    <button
                      type="button"
                      disabled={!canFace || !locationOk}
                      onClick={() => startScan(kind, c.workerId)}
                      aria-label={canFace ? `Scan ${c.name}` : c.name}
                      className="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 px-4 py-2.5 text-left outline-none enabled:active:bg-fill disabled:cursor-default"
                    >
                      <Avatar name={c.name} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-body">{c.name}{c.isLead && <span className="ml-1.5 text-footnote text-label-2">(you)</span>}</span>
                        <span className="block text-footnote text-label-2">{tradeById(c.tradeId as TradeSlug).nameEn}{c.face === "none" && due ? " · no face set up" : ""}</span>
                      </span>
                      <StatusPill tone={st.tone} dot={false}>
                        {st.icon === "check" ? <Check className="size-3" strokeWidth={3} aria-hidden /> : st.icon === "wait" ? <Clock className="size-3" aria-hidden /> : null}
                        {st.label}
                      </StatusPill>
                    </button>
                    {canSupervisor && (
                      <Button variant="tinted" size="sm" className="mr-3 shrink-0" disabled={!locationOk || sending} onClick={() => sendToSupervisor(c.workerId, kind, null)} aria-label={`Send ${c.name} to supervisor`}>
                        <ShieldCheck className="size-4" aria-hidden /> Supervisor
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      )}

      {target && (
        <FaceCapture
          key={target.key}
          open
          title={expected ? expected.name : target.kind === "SPOT_CHECK" ? "Spot check · next person" : "Next person"}
          triesLeft={triesFor(target)}
          successLabel={target.kind === "CHECK_OUT" ? "Checked out" : "Checked in"}
          simulate={{ expected: expected ? { id: expected.workerId, name: expected.name } : null, options }}
          onClose={close}
          onSuccessDone={advance}
          onScan={(r) => verify(target, r)}
          onSupervisor={async (photo) => {
            if (target.workerId) return sendToSupervisor(target.workerId, target.kind, photo);
            setPicker({ photo, kind: target.kind });
            return true;
          }}
        />
      )}

      <BottomSheet open={!!picker} onOpenChange={(o) => !o && setPicker(null)} title="Who is this person?" snaps={["half"]} defaultSnap="half">
        <div className="space-y-2 px-4 pb-6">
          <p className="text-callout text-label-2">Pick the worker so the supervisor can approve them.</p>
          <ul className="overflow-hidden rounded-card ring-1 ring-separator">
            {(picker ? eligibleFor(picker.kind) : []).map((c) => (
              <li key={c.workerId} className="border-b border-separator last:border-0">
                <button
                  type="button"
                  disabled={sending}
                  onClick={async () => {
                    if (!picker) return;
                    const ok = await sendToSupervisor(c.workerId, picker.kind, picker.photo);
                    if (ok) setPicker(null);
                  }}
                  className="flex min-h-[56px] w-full items-center gap-3 px-3 text-left outline-none active:bg-fill"
                >
                  <UserRound className="size-5 text-label-2" aria-hidden />
                  <span className="text-body">{c.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </BottomSheet>
    </div>
  );
}
