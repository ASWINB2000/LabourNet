import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { nearbyJobs } from "@/lib/data/feed";
import { haversineKm } from "@/lib/geo/distance";
import { PHONES, postJob, siteOf, userByPhone } from "../helpers/fixtures";

describe("nearby feed", () => {
  it("sorts by distance from the team base and reports it", async () => {
    const c = await userByPhone(PHONES.contractors[0]);
    const feed = await nearbyJobs(c.id);
    expect(feed.jobs.length).toBeGreaterThan(1);
    const rest = feed.jobs.filter((j) => !j.invited);
    for (let i = 1; i < rest.length; i++) expect(rest[i].distanceKm).toBeGreaterThanOrEqual(rest[i - 1].distanceKm - 1e-6);
  });

  it("matches distances computed in JS", async () => {
    const c = await userByPhone(PHONES.contractors[0]);
    const team = await db.team.findUniqueOrThrow({ where: { leadId: c.id } });
    const feed = await nearbyJobs(c.id);
    const j = feed.jobs[feed.jobs.length - 1];
    const site = await db.site.findUniqueOrThrow({ where: { id: j.site.id } });
    expect(j.distanceKm).toBeCloseTo(haversineKm({ lat: team.baseLat, lng: team.baseLng }, site), 0);
  });

  it("maxKm filters by distance from the given origin", async () => {
    const c = await userByPhone(PHONES.contractors[0]);
    const origin = { lat: 10.0089, lng: 76.3487 }; // Kakkanad
    const all = await nearbyJobs(c.id, { origin });
    const near = await nearbyJobs(c.id, { origin, maxKm: 5 });
    expect(near.total).toBeLessThan(all.total);
    expect(near.jobs.every((j) => j.distanceKm <= 5)).toBe(true);
  });

  it("minRate keeps only jobs where some trade pays at least that", async () => {
    const b = await userByPhone(PHONES.builderA);
    const site = await siteOf(b.id);
    const id = await postJob(b.id, site.id, { requirements: [{ tradeId: "electrician", headcount: 1, rate: 4321 }] });
    const c = await userByPhone(PHONES.contractors[0]);
    const high = await nearbyJobs(c.id, { minRate: 4000 });
    expect(high.jobs.map((j) => j.id)).toContain(id);
    expect(high.jobs.every((j) => j.requirements.some((r) => r.rate >= 4000))).toBe(true);
    const none = await nearbyJobs(c.id, { minRate: 5000 });
    expect(none.jobs.map((j) => j.id)).not.toContain(id);
  });

  it("filters by trade", async () => {
    const c = await userByPhone(PHONES.contractors[0]);
    const feed = await nearbyJobs(c.id, { trades: ["electrician"] });
    expect(feed.jobs.length).toBeGreaterThan(0);
    expect(feed.jobs.every((j) => j.requirements.some((r) => r.tradeId === "electrician"))).toBe(true);
  });

  it("shows an invitation first, only to the invited team", async () => {
    const b = await userByPhone(PHONES.builderA);
    const site = await siteOf(b.id, "Aluva").catch(() => siteOf(b.id));
    const c1 = await userByPhone(PHONES.contractors[0]);
    const c2 = await userByPhone(PHONES.contractors[1]);
    const team1 = await db.team.findUniqueOrThrow({ where: { leadId: c1.id } });
    const id = await postJob(b.id, site.id, { title: "Invited only job", invitedTeamId: team1.id });
    const f1 = await nearbyJobs(c1.id);
    expect(f1.jobs[0].id).toBe(id);
    expect(f1.jobs[0].invited).toBe(true);
    const f2 = await nearbyJobs(c2.id);
    expect(f2.jobs.map((j) => j.id)).not.toContain(id);
  });

  it("paginates by 20", async () => {
    const b = await userByPhone(PHONES.builderA);
    const site = await siteOf(b.id);
    for (let i = 0; i < 22; i++) await postJob(b.id, site.id, { title: `Bulk job ${i}` });
    const c = await userByPhone(PHONES.contractors[0]);
    const p1 = await nearbyJobs(c.id, { page: 1 });
    const p2 = await nearbyJobs(c.id, { page: 2 });
    expect(p1.jobs).toHaveLength(20);
    expect(p1.hasMore).toBe(true);
    expect(p2.jobs.length).toBeGreaterThan(0);
    expect(new Set([...p1.jobs, ...p2.jobs].map((j) => j.id)).size).toBe(p1.jobs.length + p2.jobs.length);
  });

  it("is closed to builders", async () => {
    const b = await userByPhone(PHONES.builderA);
    await expect(nearbyJobs(b.id)).rejects.toThrow();
  });
});
