"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ok, run, type ActionResult } from "@/lib/action";
import { assertRole } from "@/lib/auth/session";
import { acceptBid, submitBid, withdrawBid } from "@/lib/data/bids";
import { bidInputSchema, type BidInput } from "@/lib/validation";

export async function submitBidAction(input: BidInput): Promise<ActionResult<{ revised: boolean }>> {
  return run(async () => {
    const user = await assertRole("CONTRACTOR");
    const { revised } = await submitBid(user.id, bidInputSchema.parse(input));
    revalidatePath("/c", "layout");
    return ok({ revised });
  });
}

export async function acceptBidAction(bidId: string): Promise<ActionResult<{ jobId: string }>> {
  return run(async () => {
    const user = await assertRole("BUILDER");
    const { jobId } = await acceptBid(user.id, z.string().min(1).parse(bidId));
    revalidatePath("/b", "layout");
    revalidatePath("/c", "layout");
    return ok({ jobId });
  });
}

export async function withdrawBidAction(bidId: string): Promise<ActionResult> {
  return run(async () => {
    const user = await assertRole("CONTRACTOR");
    await withdrawBid(user.id, z.string().min(1).parse(bidId));
    revalidatePath("/c", "layout");
    return ok();
  });
}
