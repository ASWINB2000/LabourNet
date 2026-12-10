"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ok, run, type ActionResult } from "@/lib/action";
import { assertRole } from "@/lib/auth/session";
import { decideDay } from "@/lib/data/confirmations";
import { reviewPresenceCheck } from "@/lib/data/face";
import { requestReplacement } from "@/lib/data/replacement";

const id = z.string().min(1);

/** Builder: approve or reject a supervisor-method check (a worker whose face scan was skipped or failed). */
export async function reviewCheckAction(checkId: string, decision: "APPROVED" | "REJECTED"): Promise<ActionResult> {
  return run(async () => {
    const user = await assertRole("BUILDER");
    await reviewPresenceCheck(user.id, id.parse(checkId), z.enum(["APPROVED", "REJECTED"]).parse(decision));
    revalidatePath("/b", "layout");
    revalidatePath("/c/today");
    return ok();
  });
}

/** Builder: confirm a day's attendance, or flag it with a note. */
export async function decideDayAction(jobId: string, day: string, status: "confirmed" | "flagged", note?: string): Promise<ActionResult> {
  return run(async () => {
    const user = await assertRole("BUILDER");
    await decideDay(user.id, id.parse(jobId), z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(day), z.enum(["confirmed", "flagged"]).parse(status), z.string().max(500).optional().parse(note));
    revalidatePath("/b", "layout");
    revalidatePath("/c/today");
    return ok();
  });
}

/** Builder: post a replacement job for today's no-shows. */
export async function requestReplacementAction(jobId: string): Promise<ActionResult<{ jobId: string; invited: number }>> {
  return run(async () => {
    const user = await assertRole("BUILDER");
    const res = await requestReplacement(user.id, id.parse(jobId));
    revalidatePath("/b", "layout");
    return ok(res);
  });
}
