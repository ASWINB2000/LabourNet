import { describe, expect, it } from "vitest";
import { assignedWorkerDays, computeShowUpRate, showUpRates } from "@/lib/data/showup";
import { db } from "@/lib/db";

describe("show-up rate maths", () => {
  const today = "2026-12-10";
  it("counts only days before today", () => {
    expect(assignedWorkerDays([{ startDate: "2026-12-05", endDate: "2026-12-20", crewCount: 4 }], today)).toBe(4 * 5); // 5..9
  });
  it("clips to the 90 day window (today excluded)", () => {
    expect(assignedWorkerDays([{ startDate: "2025-01-01", endDate: "2026-12-09", crewCount: 1 }], today)).toBe(89);
  });
  it("ignores jobs that have not started or ended outside the window", () => {
    expect(assignedWorkerDays([{ startDate: "2026-12-10", endDate: "2026-12-12", crewCount: 3 }], today)).toBe(0);
    expect(assignedWorkerDays([{ startDate: "2025-01-01", endDate: "2025-02-01", crewCount: 3 }], today)).toBe(0);
  });
  it("sums engagements", () => {
    expect(
      assignedWorkerDays(
        [
          { startDate: "2026-12-01", endDate: "2026-12-02", crewCount: 2 },
          { startDate: "2026-12-08", endDate: "2026-12-09", crewCount: 5 },
        ],
        today,
      ),
    ).toBe(4 + 10);
  });
  it("rate is null without history and clamped to 0..1", () => {
    expect(computeShowUpRate(0, 0)).toBeNull();
    expect(computeShowUpRate(20, 19)).toBeCloseTo(0.95);
    expect(computeShowUpRate(10, 12)).toBe(1);
  });
});

describe("show-up rate from the database", () => {
  it("is non-trivial for the seeded teams", async () => {
    const teams = await db.team.findMany({ select: { id: true } });
    const rates = await showUpRates(teams.map((t) => t.id));
    const values = [...rates.values()].filter((v): v is number => v !== null);
    expect(values.length).toBeGreaterThan(0);
    expect(values.every((v) => v >= 0 && v <= 1)).toBe(true);
    expect(new Set(values.map((v) => v.toFixed(2))).size).toBeGreaterThan(1);
  });
});
