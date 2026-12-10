"use server";

import { z } from "zod";
import { ok, run, type ActionResult } from "@/lib/action";
import { assertRole } from "@/lib/auth/session";
import { nearbyJobs } from "@/lib/data/feed";
import type { FeedFilters, FeedPage } from "@/lib/types";
import { tradeSlugSchema } from "@/lib/validation";

const filtersSchema = z.object({
  maxKm: z.number().positive().max(500).optional(),
  minRate: z.number().int().nonnegative().max(100_000).optional(),
  trades: z.array(tradeSlugSchema).max(9).optional(),
  origin: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).optional(),
  page: z.number().int().min(1).max(500).optional(),
});

export async function fetchFeedAction(filters: FeedFilters): Promise<ActionResult<FeedPage>> {
  return run(async () => {
    const user = await assertRole("CONTRACTOR");
    return ok(await nearbyJobs(user.id, filtersSchema.parse(filters) as FeedFilters));
  });
}
