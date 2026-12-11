"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, CheckCircle2, Clock, Flag, ScanFace, ShieldCheck, TriangleAlert, UserRoundX, X } from "lucide-react";
import { decideDayAction, requestReplacementAction, reviewCheckAction } from "@/app/actions/attendance";
import type { BuilderAttendance } from "@/lib/data/jobs";
import type { DayWorker, HistoryDay, SpotCheckSummary } from "@/lib/data/confirmations";
import { tradeById } from "@/lib/trades";
import { cn } from "@/lib/utils";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { InsetGroupedList } from "@/components/ui/list";
import { ProgressRing } from "@/components/ui/progress-ring";
import { SectionHeader } from "@/components/ui/section-header";
import { StatusPill, type Tone } from "@/components/ui/status-pill";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { TradeIcon } from "@/components/domain/trade-icon";
import { WorkerBadges } from "@/components/domain/worker-badges";

const time = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const dayFmt = (d: string) => new Date(`${d}T00:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

const SPOT_TONE: Record<SpotCheckSummary["status"], { label: string; tone: Tone }> = {
  OPEN: { label: "In progress", tone: "info" },
  PASSED: { label: "Passed", tone: "teal" },
  FAILED: { label: "Needed approval", tone: "warning" },
  MISSED: { label: "Missed", tone: "danger" },
  SKIPPED: { label: "Nobody on site", tone: "neutral" },
};
const HISTORY_TONE: Record<HistoryDay["status"], { label: string; tone: Tone }> = {
  confirmed: { label: "Confirmed", tone: "teal" },
  flagged: { label: "Flagged", tone: "danger" },
  auto: { label: "Auto-confirmed", tone: "neutral" },
  open: { label: "Waiting for you", tone: "warning" },
};

function how(w: DayWorker) {
  if (w.inStatus === "pending") return { label: "Awaiting your approval", tone: "warning" as Tone };
  if (w.inStatus === "rejected") return { label: "Rejected", tone: "danger" as Tone };
  if (w.inStatus === "none") return { label: "Not yet", tone: "neutral" as Tone };
  if (w.inMethod === "supervisor") return { label: "Approved by you", tone: "teal" as Tone };
  return { label: w.inScore ? `Face verified · ${Math.round(w.inScore * 100)}%` : "Checked in", tone: "teal" as Tone };
}

/** The "Today" card and everything around it: no-show alert, approvals, spot checks, confirm/flag, history. */
export function AttendanceSection({ jobId, attendance, teamName }: { jobId: string; attendance: BuilderAttendance; teamName: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const { day, noShow, history, shift } = attendance;
  const [pending, start] = useTransition();
  const [flagging, setFlagging] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, ok: string) =>
    start(async () => {
      setError(undefined);
      const res = await fn();
      if (!res.ok) {
        setError(res.error);
        return toast(res.error ?? "Something went wrong", "danger");
      }
      toast(ok);
      setFlagging(false);
      router.refresh();
    });

  const review = (checkId: string, decision: "APPROVED" | "REJECTED") =>
    run(async () => {
      const r = await reviewCheckAction(checkId, decision);
      return r.ok ? { ok: true } : { ok: false, error: r.error };
    }, decision === "APPROVED" ? "Approved" : "Rejected");

  const replace = () =>
    run(async () => {
      const r = await requestReplacementAction(jobId);
      return r.ok ? { ok: true } : { ok: false, error: r.error };
    }, "Replacement requested. Nearby teams have been told.");

  const decide = (status: "confirmed" | "flagged") =>
    run(async () => {
      const r = await decideDayAction(jobId, day.date, status, status === "flagged" ? note : undefined);
      return r.ok ? { ok: true } : { ok: false, error: r.error };
    }, status === "confirmed" ? "Day confirmed" : "Day flagged. The team has been told.");

  return (
    <>
      {noShow && (noShow.missing > 0 || noShow.replacement) && (
        <section aria-label="No-show alert" data-testid="no-show-alert" className="overflow-hidden rounded-card bg-warning/10 p-4 ring-1 ring-warning/30">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-warning/20 text-warning-ink"><UserRoundX className="size-5" aria-hidden /></span>
            <div className="min-w-0 flex-1">
              <h2 className="text-headline">{noShow.missing} of {noShow.assigned} workers haven&apos;t checked in</h2>
              <p className="mt-0.5 text-footnote text-label-2">
                {noShow.missingByTrade.map((m) => `${m.count} ${tradeById(m.tradeId).nameEn}`).join(", ")} · shift started at {shift.start}
              </p>
            </div>
          </div>
          {noShow.replacement ? (
            <Link href={`/b/jobs/${noShow.replacement.jobId}/bids`} className="mt-3 flex h-12 items-center justify-between rounded-[14px] bg-card px-4 text-subhead font-semibold text-primary-ink outline-none">
              Replacement job posted
              <span className="text-footnote font-medium">View bids</span>
            </Link>
          ) : (
            <Button fullWidth className="mt-3" variant="filled" loading={pending} onClick={replace} data-testid="request-replacement">
              Request replacement
            </Button>
          )}
        </section>
      )}

      <section aria-label="Today's attendance" data-testid="today-card">
        <SectionHeader title="Today" />
        <Card className="mb-3 flex items-center gap-4 p-4">
          <ProgressRing value={day.assigned ? day.present / day.assigned : 0} size={64} stroke={7} label="Checked in today">
            <span className="text-subhead font-bold tabular-nums">{day.present}</span>
          </ProgressRing>
          <div className="min-w-0 flex-1">
            <div className="text-title-2 tabular-nums" data-testid="attendance-count">{day.present} of {day.assigned}</div>
            <div className="text-footnote text-label-2">checked in today · shift {shift.start} to {shift.end}</div>
            {day.pending > 0 && <div className="mt-1"><StatusPill tone="warning" dot={false}>{day.pending} waiting for your approval</StatusPill></div>}
          </div>
        </Card>

        {day.pendingApprovals.length > 0 && (
          <div className="mb-3" data-testid="approvals">
            <InsetGroupedList header={`Needs your approval · ${day.pendingApprovals.length}`} footer="Face scan was skipped or did not match. Look at the photo and decide.">
              {day.pendingApprovals.map((p) => (
                <div key={p.checkId} className="relative flex items-center gap-3 px-4 py-3 after:absolute after:bottom-0 after:left-[84px] after:right-0 after:h-px after:bg-separator after:content-[''] last:after:hidden" data-testid="approval-row">
                  {p.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.photoUrl} alt={`Check-in photo of ${p.name}`} className="size-14 shrink-0 rounded-[12px] bg-fill object-cover" />
                  ) : (
                    <span className="grid size-14 shrink-0 place-items-center rounded-[12px] bg-fill text-label-3"><Camera className="size-5" aria-hidden /></span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-body font-medium">{p.name}</div>
                    <div className="text-footnote text-label-2">{p.kind === "CHECK_OUT" ? "Check-out" : p.kind === "SPOT_CHECK" ? "Spot check" : "Check-in"} · {time.format(new Date(p.at))}</div>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <button type="button" aria-label={`Reject ${p.name}`} disabled={pending} onClick={() => review(p.checkId, "REJECTED")} className="grid size-11 place-items-center rounded-full bg-danger/12 text-danger-ink outline-none disabled:opacity-40 active:opacity-70">
                      <X className="size-5" aria-hidden />
                    </button>
                    <button type="button" aria-label={`Approve ${p.name}`} disabled={pending} onClick={() => review(p.checkId, "APPROVED")} className="grid size-11 place-items-center rounded-full bg-teal text-white outline-none disabled:opacity-40 active:opacity-70">
                      <Check className="size-5" strokeWidth={3} aria-hidden />
                    </button>
                  </div>
                </div>
              ))}
            </InsetGroupedList>
          </div>
        )}

        <InsetGroupedList header={`${teamName} · ${day.assigned}`}>
          {day.workers.map((w) => {
            const h = how(w);
            return (
              <div key={w.workerId} className="relative flex min-h-[64px] items-center gap-3 py-2 pl-4 pr-4 after:absolute after:bottom-0 after:left-[64px] after:right-0 after:h-px after:bg-separator after:content-[''] last:after:hidden" data-testid="crew-row">
                <TradeIcon trade={w.tradeId} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-body">{w.name}</div>
                  <WorkerBadges idVerified={w.idVerified} athidhiVerified={w.athidhiVerified} />
                  {w.spots.length > 0 && (
                    <div className="mt-0.5 flex flex-wrap gap-1">
                      {w.spots.map((s, i) => (
                        <span key={s.spotCheckId} className={cn("inline-flex items-center gap-1 text-caption", s.result === "face" || s.result === "approved" ? "text-teal-ink" : s.result === "rejected" ? "text-danger-ink" : "text-label-2")}>
                          <ScanFace className="size-3" aria-hidden />
                          Spot check {i + 1}: {s.result === "face" ? "passed" : s.result === "approved" ? "approved" : s.result === "pending" ? "awaiting approval" : s.result === "rejected" ? "rejected" : "not scanned"}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <StatusPill tone={h.tone} dot={false}>
                    {h.tone === "teal" ? <CheckCircle2 className="size-3" aria-hidden /> : h.tone === "warning" ? <Clock className="size-3" aria-hidden /> : null}
                    {w.inAt && h.tone !== "danger" ? `${time.format(new Date(w.inAt))}` : h.label}
                  </StatusPill>
                  {w.inAt && <div className="mt-0.5 text-caption text-label-2">{h.label}</div>}
                  {w.outAt && <div className="text-caption text-label-2">out {time.format(new Date(w.outAt))}</div>}
                </div>
                {w.photoUrl && w.inStatus !== "pending" && (
                  <a href={w.photoUrl} target="_blank" rel="noopener noreferrer" aria-label={`Check-in photo of ${w.name}`} className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-fill text-label-2">
                    <Camera className="size-4" aria-hidden />
                  </a>
                )}
              </div>
            );
          })}
        </InsetGroupedList>

        {day.spotChecks.length > 0 && (
          <div className="mt-3">
            <InsetGroupedList header="Random spot checks">
              {day.spotChecks.map((s) => (
                <div key={s.id} className="flex min-h-[52px] items-center justify-between gap-3 px-4 py-2">
                  <div>
                    <div className="text-body">{time.format(new Date(s.opensAt))} · {s.passed} of {s.picked} verified</div>
                    <div className="text-caption text-label-2">Picked by the system, not the team lead</div>
                  </div>
                  <StatusPill tone={SPOT_TONE[s.status].tone}>{SPOT_TONE[s.status].label}</StatusPill>
                </div>
              ))}
            </InsetGroupedList>
          </div>
        )}

        {day.present + day.pending > 0 && (
          <Card className="mt-3 space-y-3 p-4" data-testid="confirm-card">
            {day.confirmation && day.confirmation.status !== "auto" ? (
              <div className="flex items-start gap-3">
                <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", day.confirmation.status === "flagged" ? "bg-danger/12 text-danger-ink" : "bg-teal-tint text-teal-ink")}>
                  {day.confirmation.status === "flagged" ? <Flag className="size-5" aria-hidden /> : <ShieldCheck className="size-5" aria-hidden />}
                </span>
                <div>
                  <div className="text-headline" data-testid="day-status">{day.confirmation.status === "flagged" ? "You flagged today" : "You confirmed today"}</div>
                  {day.confirmation.note && <p className="text-subhead text-label-2">{day.confirmation.note}</p>}
                </div>
              </div>
            ) : (
              <>
                <div>
                  <h3 className="text-headline">Is today&apos;s attendance right?</h3>
                  <p className="text-footnote text-label-2">If you do nothing it counts as confirmed after 24 hours.</p>
                </div>
                {error && <p role="alert" className="text-footnote text-danger-ink">{error}</p>}
                <div className="flex gap-2">
                  <Button variant="gray" className="shrink-0" leading={<Flag className="size-4" aria-hidden />} onClick={() => setFlagging(true)} disabled={pending}>Flag</Button>
                  <Button fullWidth loading={pending} onClick={() => decide("confirmed")} leading={<CheckCircle2 className="size-5" aria-hidden />} data-testid="confirm-day">Confirm day</Button>
                </div>
              </>
            )}
          </Card>
        )}
      </section>

      {history.length > 0 && (
        <section aria-label="Past days">
          <InsetGroupedList header="Past days" footer="Days nobody acts on become confirmed after 24 hours.">
            {history.map((h) => (
              <div key={h.date} className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-2" data-testid="history-row">
                <div className="min-w-0">
                  <div className="text-body">{dayFmt(h.date)}</div>
                  <div className="truncate text-caption text-label-2">{h.present} of {h.assigned} checked in{h.note ? ` · ${h.note}` : ""}</div>
                </div>
                <StatusPill tone={HISTORY_TONE[h.status].tone}>{HISTORY_TONE[h.status].label}</StatusPill>
              </div>
            ))}
          </InsetGroupedList>
        </section>
      )}

      <BottomSheet
        open={flagging}
        onOpenChange={setFlagging}
        title="Flag today's attendance"
        snaps={["half"]}
        defaultSnap="half"
        footer={
          <div className="flex flex-col gap-2">
            <Button fullWidth variant="destructive" loading={pending} disabled={note.trim().length < 3} onClick={() => decide("flagged")}>Flag this day</Button>
            <Button fullWidth variant="gray" onClick={() => setFlagging(false)}>Cancel</Button>
          </div>
        }
      >
        <div className="space-y-3 px-4 pb-4">
          <p className="flex items-start gap-2 text-callout text-label-2"><TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning-ink" aria-hidden /> Tell {teamName} what looks wrong. They will see your note.</p>
          <TextField label="What looks wrong?" multiline rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Two workers left at lunch" maxLength={500} />
          {error && <p role="alert" className="text-footnote text-danger-ink">{error}</p>}
        </div>
      </BottomSheet>
    </>
  );
}
