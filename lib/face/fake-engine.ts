import { FaceEngineError, type EngineInfo, type FaceEngine, type ScanOptions, type ScanResult } from "./engine";
import { fakeEmbedding } from "./fake";

/** Camera-free engine for tests and screenshots: a button press answers the scan with a deterministic embedding. */
export class FakeFaceEngine implements FaceEngine {
  readonly id = "fake" as const;
  readonly needsCamera = false;
  private pending: { resolve: (r: ScanResult) => void; reject: (e: Error) => void; started: number; direction: "left" | "right" } | null = null;

  async load(): Promise<EngineInfo> {
    return { engine: "fake", backend: "none", loadMs: 0, webgl: false };
  }

  scan(opts: ScanOptions): Promise<ScanResult> {
    return new Promise((resolve, reject) => {
      const direction = "left" as const;
      this.pending = { resolve, reject, started: performance.now(), direction };
      opts.onProgress({ step: "align", direction, progress: 0, hint: "Press “Simulate face”", faceFound: true });
      opts.signal.addEventListener("abort", () => {
        this.pending = null;
        reject(new FaceEngineError("aborted", "Scan cancelled"));
      });
    });
  }

  simulate(subject: string): void {
    const p = this.pending;
    if (!p) return;
    this.pending = null;
    const ms = Math.round(performance.now() - p.started);
    void placeholderPhoto().then((photo) =>
      p.resolve({
        embedding: fakeEmbedding(subject),
        liveness: { passed: true, blink: true, turn: true, direction: p.direction, antispoof: null, live: null },
        photo,
        timings: { alignMs: 0, livenessMs: 0, embedMs: 0, totalMs: ms },
      }),
    );
  }

  dispose(): void {
    this.pending = null;
  }
}

/** A grey silhouette as a small JPEG, standing in for the camera frame. */
function placeholderPhoto(): Promise<Blob | null> {
  const c = document.createElement("canvas");
  c.width = 240;
  c.height = 320;
  const g = c.getContext("2d");
  if (!g) return Promise.resolve(null);
  const bg = g.createLinearGradient(0, 0, 0, 320);
  bg.addColorStop(0, "#3b4452");
  bg.addColorStop(1, "#1d232c");
  g.fillStyle = bg;
  g.fillRect(0, 0, 240, 320);
  g.fillStyle = "#8b96a5";
  g.beginPath();
  g.ellipse(120, 130, 58, 74, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(120, 330, 100, 90, 0, 0, Math.PI * 2);
  g.fill();
  return new Promise((resolve) => c.toBlob((b) => resolve(b), "image/jpeg", 0.7));
}
