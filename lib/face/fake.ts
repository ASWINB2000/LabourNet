import { EMBEDDING_LENGTH } from "./constants";

/**
 * Deterministic stand-in for a face embedding, used by `FakeFaceEngine` (E2E tests and screenshots) and the unit
 * tests. The same id always gives the same vector; different ids give vectors that are far apart under the
 * matching maths in `match.ts`.
 */
function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function fakeEmbedding(subject: string): number[] {
  let a = hash(subject) || 1;
  const out: number[] = new Array(EMBEDDING_LENGTH);
  for (let i = 0; i < EMBEDDING_LENGTH; i++) {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    // Roughly the spread of real faceres descriptors (mostly 0..2, a few larger).
    out[i] = Math.round((((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 * 10000) / 10000;
  }
  return out;
}

/** An embedding that belongs to nobody on the crew: the "Simulate wrong person" button. */
export const fakeStrangerEmbedding = (workerId: string) => fakeEmbedding(`stranger:${workerId}`);
