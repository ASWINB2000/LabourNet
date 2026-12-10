import { DEFAULT_MATCH_THRESHOLD } from "./constants";

/**
 * Face matching, mirroring Human's own `human.match.similarity` (docs: "similarity above 0.5 can be considered
 * a match"): squared euclidean distance scaled by 25 (multiplier), square-rooted, then normalised into 0..1
 * between min 0.2 and max 0.8. Kept here as plain maths so the server can match without loading TensorFlow.
 */
const MULTIPLIER = 25;
const MIN = 0.2;
const MAX = 0.8;

export function distance(a: ArrayLike<number>, b: ArrayLike<number>): number {
  if (a.length === 0 || a.length !== b.length) return Number.MAX_SAFE_INTEGER;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.round(100 * MULTIPLIER * sum) / 100;
}

/** 0 (nothing alike) .. 1 (identical). Same scale as `human.match.similarity`. */
export function similarity(a: ArrayLike<number>, b: ArrayLike<number>): number {
  const d = distance(a, b);
  if (d === 0) return 1;
  const v = (1 - Math.sqrt(d) / 100 - MIN) / (MAX - MIN);
  return Math.round(100 * Math.max(Math.min(v, 1), 0)) / 100;
}

export interface Candidate {
  workerId: string;
  embedding: ArrayLike<number>;
}

export interface Identification {
  /** Best candidate, whatever its score; null only when there are no candidates */
  best: { workerId: string; score: number } | null;
  /** The runner-up, to judge how clear the win was */
  second: { workerId: string; score: number } | null;
  /** The best candidate when its score reaches the threshold, otherwise null */
  matchedWorkerId: string | null;
  threshold: number;
}

/** 1:N: who among `candidates` is this face? */
export function identify(probe: ArrayLike<number>, candidates: Candidate[], threshold = DEFAULT_MATCH_THRESHOLD): Identification {
  const scored = candidates.map((c) => ({ workerId: c.workerId, score: similarity(probe, c.embedding) })).sort((a, b) => b.score - a.score);
  const best = scored[0] ?? null;
  return { best, second: scored[1] ?? null, matchedWorkerId: best && best.score >= threshold ? best.workerId : null, threshold };
}

/** 1:1 check of a probe against one enrolled embedding. */
export function verify(probe: ArrayLike<number>, enrolled: ArrayLike<number>, threshold = DEFAULT_MATCH_THRESHOLD): { ok: boolean; score: number } {
  const score = similarity(probe, enrolled);
  return { ok: score >= threshold, score };
}

export function parseThreshold(raw: string | undefined): number {
  const n = raw === undefined || raw === "" ? NaN : Number(raw);
  return Number.isFinite(n) && n > 0 && n < 1 ? n : DEFAULT_MATCH_THRESHOLD;
}
