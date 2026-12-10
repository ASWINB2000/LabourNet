import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { acceptBid, submitBid } from "@/lib/data/bids";
import { getBuilderJob } from "@/lib/data/jobs";
import { PHONES, postJob, siteOf, userByPhone } from "../helpers/fixtures";

async function setup() {
  const builder = await userByPhone(PHONES.builderA);
  const site = await siteOf(builder.id);
  const jobId = await postJob(builder.id, site.id);
  const c1 = await userByPhone(PHONES.contractors[0]);
  const c2 = await userByPhone(PHONES.contractors[1]);
  const b1 = await submitBid(c1.id, { jobId, kind: "APPLY", rate: 1000, crewSize: 2 });
  const b2 = await submitBid(c2.id, { jobId, kind: "OFFER", rate: 900, crewSize: 2, note: "cheaper" });
  return { builder, c1, c2, jobId, bid1: b1.bidId, bid2: b2.bidId };
}

describe("bid acceptance", () => {
  it("accepts one bid, rejects the others, confirms the job and creates the engagement", async () => {
    const s = await setup();
    const res = await acceptBid(s.builder.id, s.bid1);
    expect(res.jobId).toBe(s.jobId);
    const [b1, b2, job, eng] = await Promise.all([
      db.bid.findUniqueOrThrow({ where: { id: s.bid1 } }),
      db.bid.findUniqueOrThrow({ where: { id: s.bid2 } }),
      db.job.findUniqueOrThrow({ where: { id: s.jobId } }),
      db.engagement.findUnique({ where: { jobId: s.jobId }, include: { crew: true } }),
    ]);
    expect(b1.status).toBe("ACCEPTED");
    expect(b2.status).toBe("REJECTED");
    expect(job.status).toBe("CONFIRMED");
    expect(eng).not.toBeNull();
    expect(eng!.crew.length).toBeGreaterThan(0);
    const notes = await db.notification.findMany({ where: { userId: { in: [s.c1.id, s.c2.id] }, createdAt: { gte: job.createdAt } } });
    expect(notes.some((n) => n.userId === s.c1.id && n.type === "BID_ACCEPTED")).toBe(true);
    expect(notes.some((n) => n.userId === s.c2.id && n.type === "BID_REJECTED")).toBe(true);
  });

  it("refuses a second accept on the same or another bid", async () => {
    const s = await setup();
    await acceptBid(s.builder.id, s.bid1);
    await expect(acceptBid(s.builder.id, s.bid1)).rejects.toThrow();
    await expect(acceptBid(s.builder.id, s.bid2)).rejects.toThrow();
    expect(await db.engagement.count({ where: { jobId: s.jobId } })).toBe(1);
  });

  it("lets only one of two simultaneous accepts win", async () => {
    const s = await setup();
    const results = await Promise.allSettled([acceptBid(s.builder.id, s.bid1), acceptBid(s.builder.id, s.bid2)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await db.engagement.count({ where: { jobId: s.jobId } })).toBe(1);
    expect(await db.bid.count({ where: { jobId: s.jobId, status: "ACCEPTED" } })).toBe(1);
  });

  it("does not accept a bid on a job that is no longer open", async () => {
    const s = await setup();
    await db.job.update({ where: { id: s.jobId }, data: { status: "CANCELLED" } });
    await expect(acceptBid(s.builder.id, s.bid1)).rejects.toThrow();
    expect((await db.bid.findUniqueOrThrow({ where: { id: s.bid1 } })).status).toBe("PENDING");
  });

  it("lets a team revise a pending bid instead of duplicating it", async () => {
    const s = await setup();
    const again = await submitBid(s.c1.id, { jobId: s.jobId, kind: "OFFER", rate: 950, crewSize: 3 });
    expect(again.revised).toBe(true);
    expect(await db.bid.count({ where: { jobId: s.jobId, teamId: (await db.team.findUniqueOrThrow({ where: { leadId: s.c1.id } })).id } })).toBe(1);
  });
});

describe("authorization", () => {
  it("builder B cannot read builder A's job", async () => {
    const s = await setup();
    const other = await userByPhone(PHONES.builderB);
    expect(await getBuilderJob(other.id, s.jobId)).toBeNull();
    expect(await getBuilderJob(s.builder.id, s.jobId)).not.toBeNull();
  });

  it("builder B cannot accept a bid on builder A's job", async () => {
    const s = await setup();
    const other = await userByPhone(PHONES.builderB);
    await expect(acceptBid(other.id, s.bid1)).rejects.toThrow();
    expect((await db.bid.findUniqueOrThrow({ where: { id: s.bid1 } })).status).toBe("PENDING");
  });

  it("a contractor cannot accept bids", async () => {
    const s = await setup();
    await expect(acceptBid(s.c1.id, s.bid1)).rejects.toThrow();
    await expect(acceptBid(s.c2.id, s.bid2)).rejects.toThrow();
  });

  it("a builder cannot bid", async () => {
    const s = await setup();
    await expect(submitBid(s.builder.id, { jobId: s.jobId, kind: "APPLY", rate: 1000, crewSize: 1 })).rejects.toThrow();
  });

  it("a builder cannot post a job at another company's site", async () => {
    const a = await userByPhone(PHONES.builderA);
    const b = await userByPhone(PHONES.builderB);
    const siteOfB = await siteOf(b.id);
    await expect(postJob(a.id, siteOfB.id)).rejects.toThrow();
  });
});
