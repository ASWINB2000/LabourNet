/**
 * Client-side face engine abstraction. Two implementations:
 * - `HumanFaceEngine` (human-engine.ts): @vladmandic/human in the browser, loaded lazily.
 * - `FakeFaceEngine` (fake-engine.ts): no camera; deterministic embeddings from buttons. For E2E tests and
 *   screenshots only (`NEXT_PUBLIC_FACE_ENGINE=fake`, refused in production builds by next.config.ts).
 */
import type { Direction } from "./liveness";

export type ScanStep = "align" | "blink" | "turn" | "embed" | "done";

export interface ScanProgress {
  step: ScanStep;
  direction: Direction;
  /** 0..1 over the whole sequence (fills the ring around the oval) */
  progress: number;
  hint: string | null;
  faceFound: boolean;
}

export interface ScanOptions {
  video: HTMLVideoElement | null;
  signal: AbortSignal;
  onProgress: (p: ScanProgress) => void;
  /** Gives up with a "timeout" error after this long (slow phones fall back to the supervisor) */
  timeoutMs?: number;
}

export interface ScanResult {
  embedding: number[];
  liveness: {
    passed: boolean;
    blink: boolean;
    turn: boolean;
    direction: Direction;
    /** Human's passive models: share "real" and "live", when available */
    antispoof: number | null;
    live: number | null;
  };
  /** One compressed frontal JPEG (about 30 KB), for dispute evidence */
  photo: Blob | null;
  timings: { alignMs: number; livenessMs: number; embedMs: number; totalMs: number };
}

export interface EngineInfo {
  engine: "human" | "fake";
  backend: string;
  loadMs: number;
  webgl: boolean;
  humanVersion?: string;
}

export type EngineErrorCode = "load_failed" | "no_backend" | "timeout" | "aborted" | "no_face" | "camera";

export class FaceEngineError extends Error {
  constructor(
    readonly code: EngineErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export interface FaceEngine {
  readonly id: "human" | "fake";
  readonly needsCamera: boolean;
  load(onStatus?: (message: string) => void): Promise<EngineInfo>;
  scan(opts: ScanOptions): Promise<ScanResult>;
  /** Fake engine only: answer the pending scan with the embedding of `subject` (a worker id or a stranger). */
  simulate?(subject: string): void;
  dispose(): void;
}

export const isFakeEngine = () => process.env.NEXT_PUBLIC_FACE_ENGINE === "fake";

/** Picks the engine for this build. The module for each is imported lazily, so the Human library only loads on face screens. */
export async function createFaceEngine(): Promise<FaceEngine> {
  if (isFakeEngine()) {
    const { FakeFaceEngine } = await import("./fake-engine");
    return new FakeFaceEngine();
  }
  const { HumanFaceEngine } = await import("./human-engine");
  return new HumanFaceEngine();
}
