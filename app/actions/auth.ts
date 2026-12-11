"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { fail, ok, run, type ActionResult } from "@/lib/action";
import { UserError } from "@/lib/errors";
import { normalizePhone } from "@/lib/auth/phone";
import { sendOtp, verifyOtp } from "@/lib/auth/otp";
import { destinationFor } from "@/lib/auth/destination";
import { endSession, getCurrentUser, startSession } from "@/lib/auth/session";

const phoneSchema = z.string().transform((v, ctx) => {
  const p = normalizePhone(v);
  if (!p) ctx.addIssue({ code: "custom", message: "Enter a valid 10-digit mobile number." });
  return p ?? "";
});

export async function requestOtpAction(rawPhone: string): Promise<ActionResult<{ phone: string }>> {
  return run(async () => {
    const phone = phoneSchema.parse(rawPhone);
    const res = await sendOtp(phone);
    if (!res.ok) return fail(res.error);
    return ok({ phone });
  });
}

export async function verifyOtpAction(input: { phone: string; code: string; next?: string }): Promise<ActionResult<{ to: string }>> {
  return run(async () => {
    const phone = phoneSchema.parse(input.phone);
    const code = z.string().regex(/^\d{6}$/, "Enter the 6-digit code.").parse(input.code);
    const res = await verifyOtp(phone, code);
    if (!res.ok) return fail(res.error);
    const user = await db.user.upsert({ where: { phone }, update: {}, create: { phone } });
    await startSession(user.id);
    return ok({ to: await destinationFor(user.id, input.next) });
  });
}

export async function chooseRoleAction(role: "BUILDER" | "CONTRACTOR"): Promise<ActionResult<{ to: string }>> {
  return run(async () => {
    const parsed = z.enum(["BUILDER", "CONTRACTOR"]).parse(role);
    const user = await getCurrentUser();
    if (!user) throw new UserError("Please sign in again.");
    if (user.role && user.role !== parsed) throw new UserError("Your account already has a role.");
    if (!user.role) await db.user.update({ where: { id: user.id }, data: { role: parsed } });
    return ok({ to: await destinationFor(user.id) });
  });
}

export async function signOutAction(): Promise<ActionResult> {
  return run(async () => {
    await endSession();
    return ok();
  });
}
