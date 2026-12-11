import { db } from "@/lib/db";
import { addDays, istDay } from "@/lib/dates";
import { createJob } from "@/lib/data/jobs";
import type { JobInput } from "@/lib/validation";

export const PHONES = {
  builderA: "+919000000001",
  builderB: "+919000000011",
  contractors: ["+919000000002", "+919000000003", "+919000000004", "+919000000005", "+919000000006"],
};

export async function userByPhone(phone: string) {
  return db.user.findUniqueOrThrow({ where: { phone } });
}

export async function siteOf(userId: string, area?: string) {
  const company = await db.company.findFirstOrThrow({ where: { ownerId: userId } });
  return db.site.findFirstOrThrow({ where: { companyId: company.id, ...(area ? { area } : {}) } });
}

export async function postJob(userId: string, siteId: string, over: Partial<JobInput> = {}) {
  const today = istDay();
  const { jobId } = await createJob(userId, {
    siteId,
    startDate: today,
    endDate: addDays(today, 2),
    hoursPerDay: 8,
    payModel: "PER_DAY",
    food: false,
    stay: false,
    tools: false,
    requirements: [{ tradeId: "mason", headcount: 2, rate: 1000 }],
    ...over,
  });
  return jobId;
}
