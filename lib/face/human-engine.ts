import type { Human, Config, FaceResult } from "@vladmandic/human";
import { EMBEDDING_LENGTH } from "./constants";
import { FaceEngineError, type EngineInfo, type FaceEngine, type ScanOptions, type ScanResult } from "./engine";
import { eyeAspectRatio, headTurn, LivenessTracker, type Direction, type Point } from "./liveness";

/** Where the models are served from (copied from node_modules by scripts/copy-human-models.mjs). */
export const MODEL_BASE_PATH = "/models/human/";

const WASM_PATH = "https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-backend-wasm@4.22.0/dist/";

/** Cheap per-frame pass: face box + mesh only (blink and head turn). */
const FRAME_CONFIG: Partial<Config> = {
  face: { enabled: true, description: { enabled: false }, antispoof: { enabled: false }, liveness: { enabled: false } },
};
/** Full pass on the one frontal frame we keep: descriptor (embedding) plus passive anti-spoof and liveness. */
const FULL_CONFIG: Partial<Config> = {
  face: { enabled: true, description: { enabled: true }, antispoof: { enabled: true }, liveness: { enabled: true } },
};

export interface FrameAnalysis {
  faces: number;
  sizeFrac: number;
  offX: number;
  offY: number;
  ear: number;
  turn: number;
  embedding: number[] | null;
  antispoof: number | null;
  live: number | null;
  boxScore: number;
  ms: number;
}

const frameSize = (src: CanvasImageSource): { w: number; h: number } => {
  const s = src as { videoWidth?: number; videoHeight?: number; naturalWidth?: number; naturalHeight?: number; width?: number; height?: number };
  return { w: s.videoWidth || s.naturalWidth || (s.width as number), h: s.videoHeight || s.naturalHeight || (s.height as number) };
};

export class HumanFaceEngine implements FaceEngine {
  readonly id = "human" as const;
  readonly needsCamera = true;
  private human: Human | null = null;
  private info: EngineInfo | null = null;

  /** Loads the library (dynamic import) and the models, on WebGL, falling back to WASM. */
  async load(onStatus?: (message: string) => void): Promise<EngineInfo> {
    if (this.info) return this.info;
    const t0 = performance.now();
    onStatus?.("Loading face engine…");
    let HumanCtor: typeof Human;
    try {
      HumanCtor = (await import("@vladmandic/human/dist/human.esm")).default as unknown as typeof Human;
    } catch (cause) {
      console.error("[face] failed to import @vladmandic/human", cause);
      throw new FaceEngineError("load_failed", "The face engine could not be downloaded. Check your connection and try again.");
    }
    const base: Partial<Config> = {
      modelBasePath: MODEL_BASE_PATH,
      wasmPath: WASM_PATH,
      debug: false,
      async: true,
      cacheSensitivity: 0, // never reuse a previous frame's result
      filter: { enabled: true, equalization: false },
      gesture: { enabled: false },
      hand: { enabled: false },
      body: { enabled: false },
      object: { enabled: false },
      segmentation: { enabled: false },
      face: {
        enabled: true,
        detector: { rotation: false, maxDetected: 1, minConfidence: 0.4, return: false },
        mesh: { enabled: true },
        iris: { enabled: false },
        attention: { enabled: false },
        emotion: { enabled: false },
        gear: { enabled: false } as never,
        description: { enabled: true },
        antispoof: { enabled: true },
        liveness: { enabled: true },
      },
    };
    let lastErr: unknown;
    for (const backend of ["webgl", "wasm"] as const) {
      try {
        onStatus?.(backend === "webgl" ? "Preparing face check… first time takes a few seconds" : "Using the slower fallback…");
        const human = new HumanCtor({ ...base, backend });
        await human.init();
        await human.load();
        await human.warmup().catch(() => undefined);
        if (human.tf.getBackend() !== backend) throw new Error(`backend ${backend} unavailable`);
        this.human = human;
        this.info = { engine: "human", backend, loadMs: Math.round(performance.now() - t0), webgl: backend === "webgl", humanVersion: human.version };
        return this.info;
      } catch (e) {
        lastErr = e;
      }
    }
    console.error("[face] no backend available", lastErr instanceof Error ? lastErr.message : "");
    throw new FaceEngineError("no_backend", "This phone cannot run face check. Use supervisor approval instead.");
  }

  /** Runs detection on one image/canvas/video frame and reports what it saw. Used by scan(), the face lab and face-sanity. */
  async analyze(src: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement | ImageBitmap, full = false): Promise<FrameAnalysis> {
    const human = this.human;
    if (!human) throw new FaceEngineError("load_failed", "Face engine not loaded.");
    const t0 = performance.now();
    const res = await human.detect(src as never, full ? FULL_CONFIG : FRAME_CONFIG);
    const face: FaceResult | undefined = res.face[0];
    const { w, h } = frameSize(src);
    if (!face) return { faces: 0, sizeFrac: 0, offX: 0, offY: 0, ear: NaN, turn: NaN, embedding: null, antispoof: null, live: null, boxScore: 0, ms: performance.now() - t0 };
    const [bx, by, bw, bh] = face.box;
    const mesh = (face.mesh ?? []) as Point[];
    return {
      faces: res.face.length,
      sizeFrac: bw / w,
      offX: (bx + bw / 2) / w - 0.5,
      offY: (by + bh / 2) / h - 0.5,
      ear: mesh.length ? eyeAspectRatio(mesh) : NaN,
      turn: mesh.length ? headTurn(mesh) : NaN,
      embedding: face.embedding && face.embedding.length === EMBEDDING_LENGTH ? Array.from(face.embedding) : null,
      antispoof: typeof face.real === "number" ? face.real : null,
      live: typeof face.live === "number" ? face.live : null,
      boxScore: face.boxScore,
      ms: performance.now() - t0,
    };
  }

  async scan(opts: ScanOptions): Promise<ScanResult> {
    const { video, signal } = opts;
    if (!this.human || !video) throw new FaceEngineError("camera", "Camera is not ready.");
    const direction: Direction = Math.random() < 0.5 ? "left" : "right";
    const tracker = new LivenessTracker({ direction });
    const timeoutMs = opts.timeoutMs ?? 30_000;
    const t0 = performance.now();
    let frontal: HTMLCanvasElement | null = null;
    let alignedAt = t0;
    tracker.onAligned = () => {
      alignedAt = performance.now();
      frontal = snapshot(video);
    };

    while (!tracker.passed) {
      if (signal.aborted) throw new FaceEngineError("aborted", "Scan cancelled");
      if (performance.now() - t0 > timeoutMs || tracker.state.failed) throw new FaceEngineError("timeout", "That took too long.");
      if (video.readyState < 2) {
        await nextFrame();
        continue;
      }
      const a = await this.analyze(video);
      const state = tracker.update({ t: performance.now(), face: a.faces ? { sizeFrac: a.sizeFrac, offX: a.offX, offY: a.offY, ear: a.ear, turn: a.turn } : null });
      opts.onProgress({ step: state.step, direction, progress: state.progress, hint: state.hint, faceFound: a.faces > 0 });
      await nextFrame();
    }

    opts.onProgress({ step: "embed", direction, progress: 1, hint: "Checking…", faceFound: true });
    const tEmbed = performance.now();
    const keep = frontal ?? snapshot(video);
    const full = await this.analyze(keep, true);
    if (!full.embedding) throw new FaceEngineError("no_face", "We could not read your face clearly. Try again in better light.");
    const embedMs = Math.round(performance.now() - tEmbed);
    const photo = await toJpeg(keep);
    const end = performance.now();
    opts.onProgress({ step: "done", direction, progress: 1, hint: null, faceFound: true });
    return {
      embedding: full.embedding,
      liveness: { passed: tracker.passed, blink: tracker.state.blinked, turn: tracker.state.turned, direction, antispoof: full.antispoof, live: full.live },
      photo,
      timings: { alignMs: Math.round(alignedAt - t0), livenessMs: Math.round(tEmbed - alignedAt), embedMs, totalMs: Math.round(end - t0) },
    };
  }

  dispose(): void {
    this.human = null;
    this.info = null;
  }
}

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/** Copies the current video frame to a canvas (max 480 px wide) for embedding and the evidence photo. */
function snapshot(video: HTMLVideoElement): HTMLCanvasElement {
  const scale = Math.min(1, 480 / (video.videoWidth || 480));
  const c = document.createElement("canvas");
  c.width = Math.round((video.videoWidth || 480) * scale);
  c.height = Math.round((video.videoHeight || 640) * scale);
  c.getContext("2d")?.drawImage(video, 0, 0, c.width, c.height);
  return c;
}

/** JPEG under 200 KB: lower the quality until it fits (usually 25-45 KB at 480 px). */
async function toJpeg(c: HTMLCanvasElement): Promise<Blob | null> {
  for (const q of [0.72, 0.55, 0.4, 0.3]) {
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
    if (blob && blob.size <= 200 * 1024) return blob;
  }
  return null;
}
