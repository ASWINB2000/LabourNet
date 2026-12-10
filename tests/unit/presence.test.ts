import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { acceptBid, submitBid } from "@/lib/data/bids";
import { getBuilderJob } from "@/lib/data/jobs";
import { getTodayEngagement, recordPresence } from "@/lib/data/presence";
import { offsetM } from "@/lib/geo/distance";
import { PHONES, postJob, siteOf, userByPhone } from "../helpers/fixtures";

async function confirmed() {
  const builder = await userByPhone(PHONES.builderA);
  const site = await siteOf(builder.id, "Kakkanad");
  const jobId = await postJob(builder.id, site.id);
  const c = await userByPhone(PHONES.contractors[2]);
  const { bidId } = await submitBid(c.id, { jobId, kind: "APPLY", rate: 1000, crewSize: 2 });
  const { engagementId } = await acceptBid(builder.id, bidId);
  const crew = await db.engagementWorker.findMany({ where: { engagementId } });
  return { builder, site, jobId, c, engagementId, workerIds: crew.map((w) => w.workerId) };
}

describe("presence", () => {
  it("records a check-in inside the geofence and starts the job", async () => {
    const s = await confirmed();
    const pos = offsetM(s.site, 30, 20);
    const res = await recordPresence(s.c.id, "CHECK_IN", { engagementId: s.engagementId, workerIds: s.workerIds, ...pos, accuracyM: 15 });
    expect(res.recorded).toBe(s.workerIds.length);
    const rows = await db.presenceCheck.findMany({ where: { engagementId: s.engagementId } });
    expect(rows.every((r) => r.insideGeofence && r.kind === "CHECK_IN")).toBe(true);
    expect((await db.job.findUniqueOrThrow({ where: { id: s.jobId } })).status).toBe("IN_PROGRESS");
    const detail = await getBuilderJob(s.builder.id, s.jobId);
    expect(detail?.engagement?.today.present).toBe(s.workerIds.length);
    const today = await getTodayEngagement(s.c.id);
    expect(today).not.toBeNull();
    expect(today!.site.radiusM).toBeGreaterThan(0);
  });

  it("rejects a check-in outside the geofence and stores nothing", async () => {
    const s = await confirmed();
    const pos = offsetM(s.site, 1200, 0);
    await expect(recordPresence(s.c.id, "CHECK_IN", { engagementId: s.engagementId, workerIds: s.workerIds, ...pos, accuracyM: 10 })).rejects.toThrow(/from the site/);
    expect(await db.presenceCheck.count({ where: { engagementId: s.engagementId } })).toBe(0);
  });

  it("rejects a weak GPS fix", async () => {
    const s = await confirmed();
    await expect(recordPresence(s.c.id, "CHECK_IN", { engagementId: s.engagementId, workerIds: s.workerIds, lat: s.site.lat, lng: s.site.lng, accuracyM: 400 })).rejects.toThrow(/too weak/);
  });

  it("does not double check-in, and check-out needs a check-in", async () => {
    const s = await confirmed();
    const base = { engagementId: s.engagementId, workerIds: s.workerIds, lat: s.site.lat, lng: s.site.lng, accuracyM: 10 };
    await expect(recordPresence(s.c.id, "CHECK_OUT", base)).rejects.toThrow();
    await recordPresence(s.c.id, "CHECK_IN", base);
    await expect(recordPresence(s.c.id, "CHECK_IN", base)).rejects.toThrow(/already/);
    expect((await recordPresence(s.c.id, "CHECK_OUT", base)).recorded).toBe(s.workerIds.length);
  });

  it("only the engaged team lead can check in, and only its own crew", async () => {
    const s = await confirmed();
    const other = await userByPhone(PHONES.contractors[3]);
    const base = { engagementId: s.engagementId, workerIds: s.workerIds, lat: s.site.lat, lng: s.site.lng, accuracyM: 10 };
    await expect(recordPresence(other.id, "CHECK_IN", base)).rejects.toThrow();
    await expect(recordPresence(s.builder.id, "CHECK_IN", base)).rejects.toThrow();
    await expect(recordPresence(s.c.id, "CHECK_IN", { ...base, workerIds: ["not-a-worker"] })).rejects.toThrow();
  });
});
