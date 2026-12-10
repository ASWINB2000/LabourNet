/**
 * Active liveness: the person must look at the camera, blink, then turn their head slightly to a side the app
 * picks at random (so a looped video of one blink and one turn does not pass). Everything here is plain maths on
 * the 468-point face mesh, so it is unit-tested without a camera.
 */

export type Point = readonly number[]; // [x, y, z?]

const d = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** MediaPipe face mesh indices: [outer, upper1, upper2, inner, lower2, lower1] per eye. */
export const RIGHT_EYE = [33, 160, 158, 133, 153, 144] as const; // the subject's right eye (left in the picture)
export const LEFT_EYE = [362, 385, 387, 263, 373, 380] as const;
const NOSE_TIP = 1;
const CHEEK_IMAGE_LEFT = 234;
const CHEEK_IMAGE_RIGHT = 454;

/** Eye aspect ratio of one eye (Soukupova and Cech): about 0.30 open, below 0.18 closed. */
function ear(mesh: Point[], idx: readonly number[]): number {
  const [p1, p2, p3, p4, p5, p6] = idx.map((i) => mesh[i]);
  if (!p1 || !p2 || !p3 || !p4 || !p5 || !p6) return NaN;
  const w = d(p1, p4);
  return w > 0 ? (d(p2, p6) + d(p3, p5)) / (2 * w) : NaN;
}

export function eyeAspectRatio(mesh: Point[]): number {
  const a = ear(mesh, RIGHT_EYE);
  const b = ear(mesh, LEFT_EYE);
  return (a + b) / 2;
}

/**
 * Head turn from the mesh: how far the nose tip sits off the midline between the cheeks, as a share of face
 * width. Positive = the person turned to THEIR left (nose moves toward the right of the raw camera picture).
 * About 0 facing the camera; roughly +-0.25 at 30 degrees.
 */
export function headTurn(mesh: Point[]): number {
  const nose = mesh[NOSE_TIP];
  const l = mesh[CHEEK_IMAGE_LEFT];
  const r = mesh[CHEEK_IMAGE_RIGHT];
  if (!nose || !l || !r) return NaN;
  const width = d(l, r);
  return width > 0 ? (d(nose, l) - d(nose, r)) / width : NaN;
}

export type Direction = "left" | "right";
export type LiveStep = "align" | "blink" | "turn" | "done";

export interface LiveFrame {
  /** Null when no face was found in this frame */
  face: null | {
    /** Face box width as a share of the frame width */
    sizeFrac: number;
    /** Face centre offset from the frame centre, as a share of frame width/height */
    offX: number;
    offY: number;
    ear: number;
    turn: number;
  };
  /** Milliseconds, any monotonic clock */
  t: number;
}

export interface LiveState {
  step: LiveStep;
  /** 0..1 over the whole sequence, for the ring around the oval */
  progress: number;
  hint: string | null;
  blinked: boolean;
  turned: boolean;
  failed: "timeout" | null;
}

export interface LivenessOptions {
  direction: Direction;
  /** Face must be this wide (share of frame) and roughly centred to start */
  minSize?: number;
  maxSize?: number;
  /** Consecutive good frames needed to count as "looking at the camera" */
  alignFrames?: number;
  turnThreshold?: number;
  /** Closed eyes if EAR falls below this share of the person's open-eye baseline */
  closedRatio?: number;
  /** Time allowed per step */
  stepTimeoutMs?: number;
}

export class LivenessTracker {
  readonly direction: Direction;
  private o: Required<Omit<LivenessOptions, "direction">>;
  private step: LiveStep = "align";
  private stepStart: number | null = null;
  private good = 0;
  private turnBase = 0;
  private turnSamples = 0;
  private baseline = 0;
  private sawClosed = false;
  private blinked = false;
  private turned = false;
  private failed: "timeout" | null = null;
  private hint: string | null = "Look at the camera";
  /** Fires once when the "align" step completes: the frame to keep for the embedding and photo. */
  onAligned?: () => void;

  constructor(opts: LivenessOptions) {
    this.direction = opts.direction;
    this.o = {
      minSize: opts.minSize ?? 0.28,
      maxSize: opts.maxSize ?? 0.85,
      alignFrames: opts.alignFrames ?? 4,
      turnThreshold: opts.turnThreshold ?? 0.15,
      closedRatio: opts.closedRatio ?? 0.7,
      stepTimeoutMs: opts.stepTimeoutMs ?? 9000,
    };
  }

  get state(): LiveState {
    const p = { align: 0, blink: 1 / 3, turn: 2 / 3, done: 1 }[this.step];
    const within = this.step === "align" ? Math.min(1, this.good / this.o.alignFrames) / 3 : this.step === "blink" ? (this.sawClosed ? 0.5 : 0) / 3 : 0;
    return { step: this.step, progress: Math.min(1, p + within), hint: this.hint, blinked: this.blinked, turned: this.turned, failed: this.failed };
  }

  update(f: LiveFrame): LiveState {
    if (this.step === "done" || this.failed) return this.state;
    this.stepStart ??= f.t;
    if (f.t - this.stepStart > this.o.stepTimeoutMs) {
      this.failed = "timeout";
      this.hint = "We could not see that clearly";
      return this.state;
    }
    const face = f.face;
    if (!face || Number.isNaN(face.ear) || Number.isNaN(face.turn)) {
      this.good = 0;
      this.hint = "Put your face in the oval";
      return this.state;
    }
    if (face.sizeFrac < this.o.minSize) {
      this.good = 0;
      this.hint = "Move closer";
      return this.state;
    }
    if (face.sizeFrac > this.o.maxSize) {
      this.good = 0;
      this.hint = "Move back a little";
      return this.state;
    }

    if (this.step === "align") {
      const centred = Math.abs(face.offX) < 0.18 && Math.abs(face.offY) < 0.2;
      const frontal = Math.abs(face.turn) < 0.2;
      if (centred && frontal && face.ear > 0.15) {
        this.good++;
        this.turnSamples++;
        this.turnBase += (face.turn - this.turnBase) / this.turnSamples;
        this.baseline = Math.max(this.baseline * 0.9, face.ear);
        this.hint = "Look straight at the camera";
        if (this.good >= this.o.alignFrames) this.advance("blink", f.t);
      } else {
        this.good = 0;
        this.turnBase = 0;
        this.turnSamples = 0;
        this.hint = centred ? "Look straight at the camera" : "Centre your face in the oval";
      }
    } else if (this.step === "blink") {
      this.baseline = Math.max(this.baseline * 0.995, face.ear);
      const closed = face.ear < this.baseline * this.o.closedRatio;
      if (closed) this.sawClosed = true;
      else if (this.sawClosed) {
        this.blinked = true;
        this.advance("turn", f.t);
      } else this.hint = "Blink once";
      if (this.step === "blink") this.hint = "Blink once";
    } else if (this.step === "turn") {
      // Relative to how this person's head sat while looking straight, so a naturally off-centre nose still works.
      const delta = face.turn - this.turnBase;
      const signed = this.direction === "left" ? delta : -delta;
      this.hint = `Turn your head slightly ${this.direction}`;
      if (signed >= this.o.turnThreshold) {
        this.turned = true;
        this.advance("done", f.t);
      }
    }
    return this.state;
  }

  private advance(to: LiveStep, t: number) {
    const from = this.step;
    this.step = to;
    this.stepStart = t;
    this.sawClosed = false;
    this.hint = to === "done" ? "Hold still" : this.hint;
    if (from === "align") this.onAligned?.();
  }

  get passed(): boolean {
    return this.step === "done" && this.blinked && this.turned;
  }
}
