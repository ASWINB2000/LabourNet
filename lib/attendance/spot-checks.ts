import { createHash, randomInt } from "node:crypto";
import { istInstant, parseHHMM } from "@/lib/dates";

/** How long a spot-check window stays open ("Quick check — 15 min"). */
export const SPOT_WINDOW_MIN = 15;
/** Never in the first or last hour of the shift. */
export const SPOT_MARGIN_MIN = 60;

export interface SpotSlot {
  slot: number;
  opensAt: Date;
  closesAt: Date;
}

/** Deterministic PRNG (mulberry32) seeded from any string. */
export function seededRandom(seed: string): () => number {
  let a = createHash("sha256").update(seed).digest().readUInt32LE(0);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The spot-check windows for one engagement on one IST day. Same inputs always give the same answer, so every
 * server instance (page loads and the cron route) agrees without storing a schedule up front.
 *
 * One or two windows, chosen from the seed `engagementId:day`. They open no earlier than shift start + 1 h and
 * close no later than shift end - 1 h. With two windows, the day's usable range is split in half so they are at
 * least 30 minutes apart. Shifts too short for a window (under 2 h 15 min) have none.
 */
export function spotCheckSchedule(engagementId: string, day: string, shiftStart: string, shiftEnd: string): SpotSlot[] {
  const s = parseHHMM(shiftStart);
  const e = parseHHMM(shiftEnd);
  if (s === null || e === null) return [];
  const lo = s + SPOT_MARGIN_MIN;
  const hi = e - SPOT_MARGIN_MIN - SPOT_WINDOW_MIN; // latest opening minute
  if (hi < lo) return [];
  const rand = seededRandom(`spot:${engagementId}:${day}`);
  const two = hi - lo >= 60 && rand() < 0.5;
  const opens: number[] = [];
  if (two) {
    const mid = Math.floor((lo + hi) / 2);
    opens.push(lo + Math.floor(rand() * (mid - SPOT_WINDOW_MIN - lo + 1)));
    opens.push(mid + SPOT_WINDOW_MIN + Math.floor(rand() * (hi - (mid + SPOT_WINDOW_MIN) + 1)));
  } else {
    opens.push(lo + Math.floor(rand() * (hi - lo + 1)));
  }
  return opens.map((m, slot) => ({ slot, opensAt: istInstant(day, m), closesAt: istInstant(day, m + SPOT_WINDOW_MIN) }));
}

/**
 * Picks who must scan: 2 or 3 of the people on site (all of them when fewer). Called on the server when a
 * window opens and the result is stored, so the lead cannot choose, retry or predict it.
 */
export function pickSpotWorkers(onSite: string[], rand: () => number = () => randomInt(0, 1_000_000) / 1_000_000): string[] {
  const pool = [...onSite];
  if (pool.length <= 2) return pool;
  const n = Math.min(pool.length, rand() < 0.5 ? 2 : 3);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}
