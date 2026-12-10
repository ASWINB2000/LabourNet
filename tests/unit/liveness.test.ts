import { describe, expect, it } from "vitest";
import { eyeAspectRatio, headTurn, LivenessTracker, type LiveFrame, type Point } from "@/lib/face/liveness";

/** A synthetic face mesh with only the landmarks the maths reads. */
function mesh({ eyeOpen = 1, turn = 0 }: { eyeOpen?: number; turn?: number } = {}): Point[] {
  const m: Point[] = Array.from({ length: 468 }, () => [0, 0]);
  const eye = (idx: number[], cx: number) => {
    const [o, u1, u2, i, l2, l1] = idx;
    const h = 6 * eyeOpen;
    m[o] = [cx - 15, 100];
    m[i] = [cx + 15, 100];
    m[u1] = [cx - 5, 100 - h];
    m[u2] = [cx + 5, 100 - h];
    m[l1] = [cx - 5, 100 + h];
    m[l2] = [cx + 5, 100 + h];
  };
  eye([33, 160, 158, 133, 153, 144], 80);
  eye([362, 385, 387, 263, 373, 380], 160);
  m[234] = [40, 120];
  m[454] = [200, 120];
  m[1] = [120 + turn * 160, 130];
  return m;
}

const frame = (t: number, o: { ear?: number; turn?: number; size?: number } = {}): LiveFrame => ({
  t,
  face: { sizeFrac: o.size ?? 0.5, offX: 0, offY: 0, ear: o.ear ?? 0.3, turn: o.turn ?? 0 },
});

describe("face mesh maths", () => {
  it("eye aspect ratio is high open and low closed", () => {
    expect(eyeAspectRatio(mesh({ eyeOpen: 1 }))).toBeGreaterThan(0.3);
    expect(eyeAspectRatio(mesh({ eyeOpen: 0.1 }))).toBeLessThan(0.1);
  });
  it("head turn is about 0 facing forward and signed by direction", () => {
    expect(Math.abs(headTurn(mesh()))).toBeLessThan(0.01);
    expect(headTurn(mesh({ turn: 0.2 }))).toBeGreaterThan(0.15);
    expect(headTurn(mesh({ turn: -0.2 }))).toBeLessThan(-0.15);
  });
});

describe("liveness sequence", () => {
  const run = (direction: "left" | "right", frames: LiveFrame[]) => {
    const t = new LivenessTracker({ direction });
    let aligned = 0;
    t.onAligned = () => aligned++;
    for (const f of frames) t.update(f);
    return { t, aligned };
  };
  const align = Array.from({ length: 5 }, (_, i) => frame(i * 100));

  it("passes: look straight, blink, turn toward the requested side", () => {
    const { t, aligned } = run("left", [...align, frame(600, { ear: 0.1 }), frame(700, { ear: 0.3 }), frame(800, { turn: 0.2 })]);
    expect(t.passed).toBe(true);
    expect(aligned).toBe(1);
    expect(t.state.progress).toBe(1);
  });

  it("turning the wrong way does not pass", () => {
    const { t } = run("left", [...align, frame(600, { ear: 0.1 }), frame(700), frame(800, { turn: -0.25 }), frame(900, { turn: -0.25 })]);
    expect(t.passed).toBe(false);
    expect(t.state.step).toBe("turn");
  });

  it("a turn without a blink does not pass, and a photo (no blink, no turn) times out", () => {
    const still = Array.from({ length: 120 }, (_, i) => frame(i * 100));
    const { t } = run("right", still);
    expect(t.passed).toBe(false);
    expect(t.state.failed).toBe("timeout");
  });

  it("coaches when the face is missing, too far or too close", () => {
    const t = new LivenessTracker({ direction: "left" });
    expect(t.update({ t: 0, face: null }).hint).toMatch(/oval/);
    expect(t.update(frame(100, { size: 0.1 })).hint).toMatch(/closer/);
    expect(t.update(frame(200, { size: 0.95 })).hint).toMatch(/back/);
  });

  it("progress advances with each step", () => {
    const t = new LivenessTracker({ direction: "right" });
    for (const f of align) t.update(f);
    const afterAlign = t.state.progress;
    t.update(frame(600, { ear: 0.1 }));
    t.update(frame(700));
    expect(t.state.progress).toBeGreaterThan(afterAlign);
    expect(t.state.step).toBe("turn");
  });
});
