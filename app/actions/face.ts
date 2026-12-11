"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ok, run, type ActionResult } from "@/lib/action";
import { assertRole } from "@/lib/auth/session";
import { enrolFace, optOutOfFace, removeFaceData, requestSupervisorApproval, verifyFace, type FaceVerifyResult } from "@/lib/data/face";
import { UserError } from "@/lib/errors";
import { FaceCryptoError } from "@/lib/face/crypto";
import { faceEncryptionConfigured } from "@/lib/face/crypto";
import { faceEnrolInputSchema, faceVerifyInputSchema, supervisorRequestInputSchema, type FaceEnrolInput } from "@/lib/validation";

const id = z.string().min(1);

function requireKey() {
  if (!faceEncryptionConfigured()) throw new UserError("Face check-in is not set up on this server yet. Use supervisor approval for now.");
}

/** Enrolment: the embedding is encrypted on the server and never returned. */
export async function enrolFaceAction(input: FaceEnrolInput): Promise<ActionResult> {
  return run(async () => {
    const user = await assertRole("CONTRACTOR");
    const data = faceEnrolInputSchema.parse(input);
    requireKey();
    try {
      await enrolFace(user.id, data);
    } catch (e) {
      if (e instanceof FaceCryptoError) throw new UserError("Face check-in is not set up on this server yet.");
      throw e;
    }
    revalidatePath("/c", "layout");
    return ok();
  });
}

export async function optOutFaceAction(workerId: string): Promise<ActionResult> {
  return run(async () => {
    const user = await assertRole("CONTRACTOR");
    await optOutOfFace(user.id, id.parse(workerId));
    revalidatePath("/c", "layout");
    return ok();
  });
}

export async function removeFaceAction(workerId: string): Promise<ActionResult> {
  return run(async () => {
    const user = await assertRole("CONTRACTOR");
    await removeFaceData(user.id, id.parse(workerId));
    revalidatePath("/c", "layout");
    return ok();
  });
}

const photoOf = (fd: FormData) => {
  const p = fd.get("photo");
  return p instanceof File && p.size > 0 ? p : null;
};

/** FormData: `payload` (JSON, see faceVerifyInputSchema) and an optional `photo` (JPEG, at most 200 KB). */
export async function verifyFaceAction(formData: FormData): Promise<ActionResult<FaceVerifyResult>> {
  return run(async () => {
    const user = await assertRole("CONTRACTOR");
    const input = faceVerifyInputSchema.parse(JSON.parse(z.string().max(100_000).parse(formData.get("payload"))));
    requireKey();
    const res = await verifyFace(user.id, input, { photo: photoOf(formData) });
    if (res.verified) {
      revalidatePath("/c/today");
      revalidatePath("/b", "layout");
    }
    return ok(res);
  });
}

/** FormData: `payload` (JSON, see supervisorRequestInputSchema) and an optional `photo`. */
export async function requestSupervisorAction(formData: FormData): Promise<ActionResult<{ checkId: string }>> {
  return run(async () => {
    const user = await assertRole("CONTRACTOR");
    const input = supervisorRequestInputSchema.parse(JSON.parse(z.string().max(10_000).parse(formData.get("payload"))));
    const res = await requestSupervisorApproval(user.id, input, { photo: photoOf(formData) });
    revalidatePath("/c/today");
    revalidatePath("/b", "layout");
    return ok(res);
  });
}
