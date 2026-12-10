"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ok, run, type ActionResult } from "@/lib/action";
import { assertRole } from "@/lib/auth/session";
import { recordPresence, type PresenceKind, type PresenceResult } from "@/lib/data/presence";
import { saveUpload } from "@/lib/storage";
import { presenceInputSchema } from "@/lib/validation";

const payloadSchema = z.string();

async function handle(kind: PresenceKind, formData: FormData): Promise<ActionResult<PresenceResult>> {
  return run(async () => {
    const user = await assertRole("CONTRACTOR");
    const input = presenceInputSchema.parse(JSON.parse(payloadSchema.parse(formData.get("payload"))));
    const photo = formData.get("photo");
    const file = photo instanceof File && photo.size > 0 ? photo : null;
    const res = await recordPresence(user.id, kind, input, {
      storePhoto: file ? async (engagementId) => (await saveUpload(`presence/${engagementId}`, file)).key : undefined,
    });
    revalidatePath("/c", "layout");
    revalidatePath("/b", "layout");
    return ok(res);
  });
}

/** FormData: `payload` (JSON: engagementId, workerIds, lat, lng, accuracyM) and an optional `photo`. */
export const checkInAction = async (formData: FormData) => handle("CHECK_IN", formData);
export const checkOutAction = async (formData: FormData) => handle("CHECK_OUT", formData);
