"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Camera, Check, Loader2, ShieldAlert, User, WifiOff, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { createFaceEngine, FaceEngineError, type EngineInfo, type FaceEngine, type ScanProgress, type ScanResult } from "@/lib/face/engine";
import { useCamera } from "./use-camera";

export type ScanVerdict = { ok: true; name: string; detail?: string } | { ok: false; message: string; attemptsLeft: number };

export interface SimulateOption {
  id: string;
  name: string;
}

export interface FaceCaptureProps {
  open: boolean;
  /** Who is being scanned, shown at the top ("Anil Kumar", or "Next person") */
  title: string;
  /** Called with the finished scan; resolves with the server's verdict */
  onScan: (result: ScanResult, info: EngineInfo | null) => Promise<ScanVerdict>;
  /** "Send to supervisor for approval". Receives the last photo (may be null). Resolves true when it was sent. */
  onSupervisor?: (photo: Blob | null) => Promise<boolean>;
  /** Called a moment after the success tick so the parent can move to the next person or close */
  onSuccessDone: () => void;
  onClose: () => void;
  /** Tries left for this person (3 at the start) */
  triesLeft?: number;
  /** Hide the "n tries left" counter (face lab) */
  hideTries?: boolean;
  /** Fake engine only: who the "Simulate face" button pretends to be, and who can be picked when scanning "next" */
  simulate?: { expected: SimulateOption | null; options: SimulateOption[] };
  /** Label for the first prompt of the success screen, e.g. "Checked in" */
  successLabel?: string;
}

type Phase = "loading" | "permission" | "scanning" | "verifying" | "success" | "failed" | "unsupported";

const PROMPTS: Record<string, string> = {
  align: "Look straight at the camera",
  blink: "Now blink once",
  embed: "Checking…",
  done: "Checking…",
};

/**
 * Full-screen dark camera sheet for face scans: oval guide with a ring that fills as the liveness steps
 * (look straight, blink, turn your head slightly) complete, big prompts, haptic on success. The engine is chosen
 * by NEXT_PUBLIC_FACE_ENGINE; the Human library is only downloaded when this sheet first opens.
 */
export function FaceCapture(props: FaceCaptureProps) {
  if (!props.open) return null;
  return <Sheet {...props} />;
}

function Sheet({ title, onScan, onSupervisor, onSuccessDone, onClose, triesLeft = 3, hideTries, simulate, successLabel = "Done" }: FaceCaptureProps) {
  const reduce = useReducedMotion();
  const [stage, setStage] = useState<"scanning" | "verifying" | "success" | "failed">("scanning");
  const [loadError, setLoadError] = useState<string>();
  const [status, setStatus] = useState("Preparing face check… first time takes a few seconds");
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [message, setMessage] = useState<string>();
  const [tries, setTries] = useState(triesLeft);
  const [verdict, setVerdict] = useState<{ name: string; detail?: string }>();
  const [sending, setSending] = useState(false);
  const [round, setRound] = useState(0);
  const [simulateAs, setSimulateAs] = useState(simulate?.expected?.id ?? simulate?.options[0]?.id ?? "");
  const engineRef = useRef<FaceEngine | null>(null);
  const infoRef = useRef<EngineInfo | null>(null);
  const photoRef = useRef<Blob | null>(null);
  const [engineReady, setEngineReady] = useState(false);
  const [fake, setFake] = useState(false);

  // 1. Load the engine (and with it the Human library and models) once per open.
  useEffect(() => {
    let cancelled = false;
    createFaceEngine()
      .then(async (engine) => {
        engineRef.current = engine;
        setFake(!engine.needsCamera);
        infoRef.current = await engine.load((m) => !cancelled && setStatus(m));
        if (!cancelled) setEngineReady(true);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setLoadError(e instanceof FaceEngineError ? e.message : "The face engine could not start.");
      });
    return () => {
      cancelled = true;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  // 2. Camera (not for the fake engine). The phase is derived, so there is no state to keep in sync.
  const needsCamera = engineReady && !fake;
  const { videoRef, status: camStatus, retry: retryCamera } = useCamera(needsCamera);
  const phase: Phase = loadError
    ? "unsupported"
    : !engineReady
      ? "loading"
      : fake
        ? stage
        : camStatus === "denied"
          ? "permission"
          : camStatus === "unavailable" || camStatus === "error"
            ? "unsupported"
            : camStatus === "ready"
              ? stage
              : "loading";
  const problem = loadError ?? (camStatus === "unavailable" || camStatus === "error" ? "This phone's camera is not available." : message);

  // 3. Run a scan whenever we are in the "scanning" phase (also after "Try again").
  useEffect(() => {
    if (phase !== "scanning") return;
    const engine = engineRef.current;
    if (!engine) return;
    const ctrl = new AbortController();
    setProgress(null);
    engine
      .scan({ video: videoRef.current, signal: ctrl.signal, onProgress: setProgress, timeoutMs: 30_000 })
      .then(async (result) => {
        photoRef.current = result.photo;
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          setMessage("You are offline. Face check needs a connection. Try again when you have signal.");
          return setStage("failed");
        }
        setStage("verifying");
        const v = await onScan(result, infoRef.current);
        if (v.ok) {
          setVerdict({ name: v.name, detail: v.detail });
          setStage("success");
          navigator.vibrate?.(60);
        } else {
          setMessage(v.message);
          setTries(v.attemptsLeft);
          setStage("failed");
        }
      })
      .catch((e: unknown) => {
        if (e instanceof FaceEngineError && e.code === "aborted") return;
        const timeout = e instanceof FaceEngineError && e.code === "timeout";
        setMessage(timeout ? "That took too long. Try again in better light, or ask the supervisor." : e instanceof FaceEngineError ? e.message : "Something went wrong with the camera.");
        setTries((t) => Math.max(0, t - 1));
        setStage("failed");
      });
    return () => ctrl.abort();
    // `round` restarts the scan after "Try again".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase === "scanning", round]);

  // The parent re-renders every second (countdowns); keep the latest callback in a ref so the 1.5 s timer is not reset.
  const doneRef = useRef(onSuccessDone);
  useEffect(() => {
    doneRef.current = onSuccessDone;
  });
  useEffect(() => {
    if (phase !== "success") return;
    const t = window.setTimeout(() => doneRef.current(), 1500);
    return () => window.clearTimeout(t);
  }, [phase]);

  const again = useCallback(() => {
    setMessage(undefined);
    setRound((n) => n + 1);
    setStage("scanning");
  }, []);

  const sendToSupervisor = async () => {
    if (!onSupervisor) return;
    setSending(true);
    const sent = await onSupervisor(photoRef.current);
    setSending(false);
    if (sent) onClose();
  };

  const ringProgress = phase === "success" ? 1 : phase === "verifying" ? 1 : (progress?.progress ?? 0);
  const prompt =
    phase === "scanning"
      ? progress?.step === "turn"
        ? `Turn your head slightly ${progress.direction}`
        : fake
          ? "Press “Simulate face”"
          : (PROMPTS[progress?.step ?? "align"] ?? PROMPTS.align)
      : phase === "verifying"
        ? "Checking…"
        : phase === "loading"
          ? "Preparing face check…"
          : "";
  const canFallback = !!onSupervisor && phase !== "success" && phase !== "verifying";

  return (
    <div role="dialog" aria-modal="true" aria-label={`Face check: ${title}`} className="fixed inset-0 z-[80] flex flex-col overflow-hidden bg-black text-white" data-testid="face-capture">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_38%,rgba(40,48,64,0.55),rgba(0,0,0,0)_62%)]" aria-hidden />
      <header className="relative z-10 flex items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),12px)]">
        <button type="button" aria-label="Close" onClick={onClose} className="grid size-11 place-items-center rounded-full bg-white/10 outline-none active:bg-white/20">
          <X className="size-5" aria-hidden />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <div className="truncate text-headline">{title}</div>
          {phase === "scanning" && !hideTries && <div className="text-caption text-white/60">{tries} {tries === 1 ? "try" : "tries"} left</div>}
        </div>
        <div className="size-11" aria-hidden />
      </header>

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6">
        <div className="relative aspect-[3/4] w-[min(72vw,300px)] max-h-[48vh]" style={{ aspectRatio: "3 / 4" }}>
          <div className="absolute inset-[6px] overflow-hidden rounded-[50%] bg-neutral-900" data-testid="face-oval">
            {fake ? (
              <div className="grid size-full place-items-center bg-gradient-to-b from-slate-600 to-slate-800">
                <User className="size-24 text-slate-300/70" strokeWidth={1.25} aria-hidden />
                <span className="absolute bottom-[12%] rounded-full bg-black/40 px-2.5 py-1 text-caption text-white/80">Test camera</span>
              </div>
            ) : (
              <video ref={videoRef} className="size-full -scale-x-100 object-cover" playsInline muted aria-label="Camera preview" />
            )}
            <AnimatePresence>
              {(phase === "verifying" || phase === "loading") && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 grid place-items-center bg-black/45">
                  <Loader2 className="ln-spin size-9 text-white" aria-hidden />
                </motion.div>
              )}
              {phase === "success" && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 grid place-items-center bg-teal">
                  <motion.div initial={reduce ? false : { scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18 }} data-testid="face-success-tick">
                    <Check className="size-24 text-white" strokeWidth={3} aria-hidden />
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <svg viewBox="0 0 300 400" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
            <ellipse cx="150" cy="200" rx="146" ry="196" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="5" />
            <motion.path
              d="M150 4 A146 196 0 1 1 149.9 4"
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              className={phase === "failed" ? "stroke-danger" : "stroke-teal"}
              style={{ stroke: phase === "failed" ? undefined : "#2dd4bf" }}
              pathLength={1}
              strokeDasharray={1}
              initial={{ strokeDashoffset: 1 }}
              animate={{ strokeDashoffset: phase === "failed" ? 0 : 1 - ringProgress }}
              transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 90, damping: 20 }}
            />
          </svg>
        </div>

        <div className="mt-6 min-h-[112px] w-full max-w-sm text-center" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            {phase === "success" ? (
              <motion.div key="ok" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-1">
                <div className="text-title-1" data-testid="face-success-name">{verdict?.name}</div>
                <div className="text-callout text-white/70">{verdict?.detail ?? successLabel}</div>
              </motion.div>
            ) : phase === "failed" ? (
              <motion.div key="fail" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-card bg-white/10 p-4 text-left" role="alert">
                <div className="flex items-start gap-3">
                  {message?.includes("offline") ? <WifiOff className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden /> : <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />}
                  <p className="text-callout" data-testid="face-fail-message">{message}</p>
                </div>
              </motion.div>
            ) : phase === "permission" ? (
              <motion.div key="perm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-2">
                <Camera className="mx-auto size-7 text-white/80" aria-hidden />
                <div className="text-title-3">Camera is turned off</div>
                <p className="text-subhead text-white/70">Allow camera for LabourNet in your browser or phone settings, then tap Try again. The photo stays on this phone until you finish the check.</p>
              </motion.div>
            ) : phase === "unsupported" ? (
              <motion.div key="unsup" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-2">
                <ShieldAlert className="mx-auto size-7 text-warning" aria-hidden />
                <p className="text-callout text-white/80">{problem}</p>
              </motion.div>
            ) : (
              <motion.div key={prompt} initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-1.5">
                <div className="text-[28px] font-bold leading-tight tracking-tight" data-testid="face-prompt">{phase === "loading" ? status : prompt}</div>
                {phase === "scanning" && progress?.hint && progress.hint !== prompt && <div className="text-subhead text-white/65">{progress.hint}</div>}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <footer className="relative z-10 space-y-2.5 px-5 pb-[max(env(safe-area-inset-bottom),20px)] pt-2">
        {fake && phase === "scanning" && (
          <div className="space-y-2 rounded-card bg-white/10 p-3">
            {simulate && simulate.options.length > 0 && !simulate.expected && (
              <label className="flex items-center gap-2 text-subhead">
                <span className="text-white/70">Who</span>
                <select value={simulateAs} onChange={(e) => setSimulateAs(e.target.value)} className="h-11 flex-1 rounded-[10px] bg-white/15 px-2 text-white" aria-label="Simulate which crew member">
                  {simulate.options.map((o) => (
                    <option key={o.id} value={o.id} className="text-black">{o.name}</option>
                  ))}
                </select>
              </label>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button fullWidth variant="filled" onClick={() => engineRef.current?.simulate?.(simulateAs)}>Simulate face</Button>
              <Button fullWidth variant="gray" onClick={() => engineRef.current?.simulate?.(`stranger:${simulateAs}`)}>Wrong person</Button>
            </div>
          </div>
        )}
        {phase === "failed" && tries > 0 && (
          <Button fullWidth size="lg" onClick={again}>Try again</Button>
        )}
        {phase === "permission" && (
          <Button fullWidth size="lg" onClick={retryCamera}>Try again</Button>
        )}
        {canFallback && (phase === "failed" || phase === "permission" || phase === "unsupported") && (
          <Button fullWidth size="lg" variant={tries === 0 || phase === "unsupported" ? "filled" : "gray"} loading={sending} onClick={sendToSupervisor}>
            Send to supervisor for approval
          </Button>
        )}
        {(phase === "failed" || phase === "unsupported" || phase === "permission") && (
          <button type="button" onClick={onClose} className={cn("h-11 w-full rounded-full text-subhead font-medium text-white/70 outline-none active:text-white")}>
            Cancel
          </button>
        )}
      </footer>
    </div>
  );
}
