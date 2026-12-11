import { db } from "@/lib/db";
import { acceptBid, submitBid } from "@/lib/data/bids";
import { enrolFace } from "@/lib/data/face";
import { fakeEmbedding } from "@/lib/face/fake";
import { PHONES, postJob, siteOf, userByPhone } from "./fixtures";
import type { JobInput } from "@/lib/validation";

/** A confirmed engagement with a crew of up to 3. Pass a contractor index to keep tests from sharing a team. */
export async function confirmedEngagement(contractorIdx = 2, jobOver: Partial<JobInput> = {}) {
  const builder = await userByPhone(PHONES.builderA);
  const site = await siteOf(builder.id, "Kakkanad");
  const jobId = await postJob(builder.id, site.id, jobOver);
  const lead = await userByPhone(PHONES.contractors[contractorIdx]);
  const { bidId } = await submitBid(lead.id, { jobId, kind: "APPLY", rate: 1000, crewSize: 3 });
  const { engagementId } = await acceptBid(builder.id, bidId);
  const crew = await db.engagementWorker.findMany({ where: { engagementId }, include: { worker: true }, orderBy: { assignedAt: "asc" } });
  return { builder, site, jobId, lead, engagementId, workerIds: crew.map((c) => c.workerId), crew: crew.map((c) => c.worker) };
}

export const fixOf = (site: { lat: number; lng: number }, over: Partial<{ lat: number; lng: number; accuracyM: number; fixAgeMs: number }> = {}) => ({
  lat: site.lat,
  lng: site.lng,
  accuracyM: 10,
  fixAgeMs: 1000,
  ...over,
});

export async function enrolCrew(leadId: string, workerIds: string[]) {
  for (const workerId of workerIds) {
    await enrolFace(leadId, { workerId, consent: true, embedding: fakeEmbedding(workerId), livenessPassed: true });
  }
}

/** A tiny but valid JPEG header followed by `size` bytes. */
export const fakeJpeg = (size = 2000, name = "check.jpg") => {
  const bytes = new Uint8Array(size);
  bytes.set([0xff, 0xd8, 0xff, 0xe0]);
  return new File([bytes], name, { type: "image/jpeg" });
};
