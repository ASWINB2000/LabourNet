"use client";

import { useEffect, useMemo, useState } from "react";
import { Beaker, Check, Copy, ScanFace, Trash2, X } from "lucide-react";
import { DEFAULT_MATCH_THRESHOLD } from "@/lib/face/constants";
import type { EngineInfo, ScanResult } from "@/lib/face/engine";
import { similarity } from "@/lib/face/match";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LargeTitleNav } from "@/components/ui/large-title-nav";
import { SectionHeader } from "@/components/ui/section-header";
import { useToast } from "@/components/ui/toast";
import { FaceCapture } from "@/components/face/face-capture";

interface Trial {
  n: number;
  /** Who stood in front of the camera, as the tester says */
  kind: "genuine" | "impostor";
  score: number;
  ms: number;
  alignMs: number;
  livenessMs: number;
  embedMs: number;
  blink: boolean;
  turn: boolean;
  direction: string;
  antispoof: number | null;
  live: number | null;
}

const median = (xs: number[]) => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const pct = (n: number, d: number) => (d === 0 ? "–" : `${Math.round((100 * n) / d)}%`);

/**
 * On-device accuracy test (docs/FACE_ACCURACY_TEST.md): enrol yourself temporarily (the embedding lives in this
 * page's memory only, never sent anywhere), then run repeated matches and read the similarity, timing and
 * liveness numbers. Tick "Someone else" to log impostor attempts against your face.
 */
export function FaceLab({ threshold: serverThreshold }: { threshold?: number }) {
  const { toast } = useToast();
  const [enrolled, setEnrolled] = useState<number[] | null>(null);
  const [mode, setMode] = useState<"enrol" | "match" | null>(null);
  const [key, setKey] = useState(0);
  const [asImpostor, setAsImpostor] = useState(false);
  const [trials, setTrials] = useState<Trial[]>([]);
  const [info, setInfo] = useState<EngineInfo | null>(null);
  const [threshold, setThreshold] = useState(serverThreshold ?? DEFAULT_MATCH_THRESHOLD);
  const [device, setDevice] = useState<{ ua: string; cores: number | null; memory: number | null; screen: string } | null>(null);

  useEffect(() => {
    const nav = navigator as Navigator & { deviceMemory?: number };
    const t = window.setTimeout(
      () => setDevice({ ua: nav.userAgent, cores: nav.hardwareConcurrency ?? null, memory: nav.deviceMemory ?? null, screen: `${screen.width}×${screen.height} @${window.devicePixelRatio}x` }),
      0,
    );
    return () => window.clearTimeout(t);
  }, []);

  const stats = useMemo(() => {
    const gen = trials.filter((t) => t.kind === "genuine");
    const imp = trials.filter((t) => t.kind === "impostor");
    const genPass = gen.filter((t) => t.score >= threshold).length;
    const impPass = imp.filter((t) => t.score >= threshold).length;
    return { gen, imp, genPass, impPass, medianMs: median(trials.map((t) => t.ms)), medianScore: median(gen.map((t) => t.score)) };
  }, [trials, threshold]);

  const open = (m: "enrol" | "match") => {
    setKey((k) => k + 1);
    setMode(m);
  };

  const csv = () => {
    const head = "n,kind,similarity,total_ms,align_ms,liveness_ms,embed_ms,blink,turn,direction,antispoof,live";
    const rows = trials.map((t) => [t.n, t.kind, t.score, t.ms, t.alignMs, t.livenessMs, t.embedMs, t.blink, t.turn, t.direction, t.antispoof ?? "", t.live ?? ""].join(","));
    void navigator.clipboard?.writeText([head, ...rows].join("\n")).then(() => toast("Results copied as CSV"));
  };

  return (
    <>
      <LargeTitleNav title="Face check test" subtitle="Nothing is saved" back={{ href: "/c/profile", label: "Profile" }} containerClassName="max-w-2xl" />
      <main className="gutter mx-auto w-full max-w-2xl space-y-5 pb-10 pt-1" data-testid="face-lab">
        <Card className="space-y-3 p-4">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-tint text-primary-ink"><Beaker className="size-5" aria-hidden /></span>
            <p className="text-subhead text-label-2">
              Enrol your own face for this test only. It stays in this page&apos;s memory and disappears when you leave. Then scan again and again to see how well it recognises you, in your own light and with your own helmet or dust.
            </p>
          </div>
          <div className="flex gap-2">
            <Button fullWidth variant={enrolled ? "gray" : "filled"} onClick={() => open("enrol")} leading={<ScanFace className="size-5" aria-hidden />} data-testid="lab-enrol">
              {enrolled ? "Enrol again" : "Enrol my face"}
            </Button>
            <Button fullWidth disabled={!enrolled} onClick={() => open("match")} data-testid="lab-match">Run a match</Button>
          </div>
          <label className={cn("flex min-h-11 items-center gap-3 text-subhead", !enrolled && "opacity-50")}>
            <input type="checkbox" checked={asImpostor} disabled={!enrolled} onChange={(e) => setAsImpostor(e.target.checked)} className="size-5 accent-[var(--color-primary)]" />
            Someone else is in front of the camera (logs an impostor try)
          </label>
        </Card>

        {trials.length > 0 && (
          <>
            <div>
              <SectionHeader title="Results" />
              <Card className="grid grid-cols-2 gap-3 p-4 text-center sm:grid-cols-4">
                <Stat label="Genuine passed" value={pct(stats.genPass, stats.gen.length)} sub={`${stats.genPass} of ${stats.gen.length}`} />
                <Stat label="Impostor accepted" value={pct(stats.impPass, stats.imp.length)} sub={`${stats.impPass} of ${stats.imp.length}`} />
                <Stat label="Median time" value={stats.medianMs === null ? "–" : `${(stats.medianMs / 1000).toFixed(1)} s`} sub="whole scan" />
                <Stat label="Median score" value={stats.medianScore === null ? "–" : stats.medianScore.toFixed(2)} sub="genuine" />
              </Card>
            </div>
            <Card className="space-y-2 p-4">
              <label className="flex items-center justify-between text-subhead font-medium" htmlFor="lab-threshold">
                Match threshold
                <span className="tabular-nums">{threshold.toFixed(2)}</span>
              </label>
              <input id="lab-threshold" type="range" min={0.3} max={0.95} step={0.01} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} className="h-11 w-full accent-[var(--color-primary)]" />
              <p className="text-footnote text-label-2">Server default {serverThreshold ?? DEFAULT_MATCH_THRESHOLD} (<code>FACE_MATCH_THRESHOLD</code>). Move this to see what each setting would have accepted.</p>
            </Card>
            <div>
              <SectionHeader title="Every try" />
              <Card className="overflow-hidden p-0">
                <ul data-testid="lab-trials">
                  {[...trials].reverse().map((t) => {
                    const pass = t.score >= threshold;
                    const good = (t.kind === "genuine") === pass;
                    return (
                      <li key={t.n} className="flex items-center gap-3 border-b border-separator px-4 py-3 last:border-0">
                        <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", good ? "bg-teal-tint text-teal-ink" : "bg-danger/12 text-danger-ink")}>
                          {good ? <Check className="size-4" strokeWidth={3} aria-hidden /> : <X className="size-4" strokeWidth={3} aria-hidden />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-body tabular-nums">#{t.n} · similarity {t.score.toFixed(2)} <span className="text-label-2">({pass ? "match" : "no match"})</span></div>
                          <div className="text-footnote text-label-2">
                            {t.kind === "impostor" ? "Someone else · " : ""}{(t.ms / 1000).toFixed(1)} s (find {(t.alignMs / 1000).toFixed(1)} · liveness {(t.livenessMs / 1000).toFixed(1)} · embed {(t.embedMs / 1000).toFixed(1)}) · blink {t.blink ? "yes" : "no"} · turn {t.turn ? t.direction : "no"} · real {t.antispoof?.toFixed(2) ?? "–"} · live {t.live?.toFixed(2) ?? "–"}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Card>
              <div className="mt-3 flex gap-2">
                <Button variant="tinted" size="sm" onClick={csv} leading={<Copy className="size-4" aria-hidden />}>Copy CSV</Button>
                <Button variant="gray" size="sm" onClick={() => setTrials([])} leading={<Trash2 className="size-4" aria-hidden />}>Clear</Button>
              </div>
            </div>
          </>
        )}

        <div>
          <SectionHeader title="This phone" />
          <Card className="space-y-1.5 p-4 text-footnote" data-testid="lab-device">
            <Row label="Engine" value={info ? `${info.engine}${info.humanVersion ? ` ${info.humanVersion}` : ""}` : "loads on the first scan"} />
            <Row label="Backend" value={info ? `${info.backend}${info.webgl ? " (WebGL)" : ""}` : "–"} />
            <Row label="Model load" value={info ? `${(info.loadMs / 1000).toFixed(1)} s` : "–"} />
            <Row label="CPU cores" value={device?.cores?.toString() ?? "–"} />
            <Row label="Memory" value={device?.memory ? `${device.memory} GB` : "not reported"} />
            <Row label="Screen" value={device?.screen ?? "–"} />
            <Row label="Browser" value={device?.ua ?? "–"} wrap />
          </Card>
        </div>
      </main>

      {mode && (
        <FaceCapture
          key={key}
          open
          hideTries
          title={mode === "enrol" ? "Enrol your face" : asImpostor ? "Someone else" : "Match test"}
          successLabel={mode === "enrol" ? "Enrolled for this test" : "Done"}
          simulate={{ expected: null, options: [{ id: "me", name: "You" }, { id: "other", name: "Someone else" }] }}
          onClose={() => setMode(null)}
          onSuccessDone={() => setMode(null)}
          onScan={async (r: ScanResult, i: EngineInfo | null) => {
            if (i) setInfo(i);
            if (mode === "enrol") {
              setEnrolled(r.embedding);
              return { ok: true, name: "You", detail: "Enrolled for this test" };
            }
            const score = similarity(r.embedding, enrolled!);
            setTrials((ts) => [
              ...ts,
              { n: ts.length + 1, kind: asImpostor ? "impostor" : "genuine", score, ms: r.timings.totalMs, alignMs: r.timings.alignMs, livenessMs: r.timings.livenessMs, embedMs: r.timings.embedMs, blink: r.liveness.blink, turn: r.liveness.turn, direction: r.liveness.direction, antispoof: r.liveness.antispoof, live: r.liveness.live },
            ]);
            return { ok: true, name: score >= threshold ? "Match" : "No match", detail: `Similarity ${score.toFixed(2)} · ${(r.timings.totalMs / 1000).toFixed(1)} s` };
          }}
        />
      )}
    </>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div>
      <div className="text-title-3 tabular-nums">{value}</div>
      <div className="text-caption font-medium">{label}</div>
      <div className="text-caption text-label-2">{sub}</div>
    </div>
  );
}

function Row({ label, value, wrap }: { label: string; value: string; wrap?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-label-2">{label}</span>
      <span className={cn("text-right font-medium", wrap ? "break-words" : "truncate")}>{value}</span>
    </div>
  );
}
