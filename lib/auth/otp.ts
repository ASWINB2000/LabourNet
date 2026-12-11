import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import {
  DEV_OTP_CODE,
  OTP_MAX_ATTEMPTS,
  OTP_MAX_SENDS_PER_HOUR,
  OTP_TTL_MS,
  authSecret,
  devOtpAllowed,
} from "./config";
import { getOtpProvider, type OtpProvider } from "./otp-provider";

/** HMAC-SHA256 keyed with AUTH_SECRET; binds the code to the phone so a hash cannot be replayed elsewhere. */
export function hashOtp(phone: string, code: string): string {
  return createHmac("sha256", authSecret()).update(`${phone}:${code}`).digest("hex");
}

const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export type SendOtpResult = { ok: true; expiresAt: Date } | { ok: false; error: string };

export async function sendOtp(
  phone: string,
  opts: { now?: Date; provider?: OtpProvider } = {},
): Promise<SendOtpResult> {
  const now = opts.now ?? new Date();
  const sentLastHour = await db.otpCode.count({
    where: { phone, createdAt: { gt: new Date(now.getTime() - 3_600_000) } },
  });
  if (sentLastHour >= OTP_MAX_SENDS_PER_HOUR) {
    return { ok: false, error: "Too many codes requested. Please try again in an hour." };
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);
  const row = await db.otpCode.create({
    data: { phone, codeHash: hashOtp(phone, code), expiresAt, createdAt: now },
  });
  try {
    await (opts.provider ?? getOtpProvider()).send(phone, code);
  } catch {
    await db.otpCode.delete({ where: { id: row.id } }).catch(() => {});
    return { ok: false, error: "We could not send the code right now. Please try again." };
  }
  return { ok: true, expiresAt };
}

export type VerifyOtpResult = { ok: true } | { ok: false; error: string };

/** Checks a code against the latest live OTP for the phone. Consumes it on success. */
export async function verifyOtp(phone: string, code: string, opts: { now?: Date } = {}): Promise<VerifyOtpResult> {
  const now = opts.now ?? new Date();
  const row = await db.otpCode.findFirst({
    where: { phone, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!row || row.expiresAt <= now) {
    return { ok: false, error: "This code has expired. Request a new one." };
  }
  if (row.attempts >= OTP_MAX_ATTEMPTS) {
    return { ok: false, error: "Too many wrong attempts. Request a new code." };
  }
  // Count the attempt first so parallel guesses cannot beat the limit.
  const { count } = await db.otpCode.updateMany({
    where: { id: row.id, attempts: { lt: OTP_MAX_ATTEMPTS }, consumedAt: null },
    data: { attempts: { increment: 1 } },
  });
  if (count === 0) return { ok: false, error: "Too many wrong attempts. Request a new code." };

  const matches = safeEqual(hashOtp(phone, code), row.codeHash) || (devOtpAllowed() && code === DEV_OTP_CODE);
  if (!matches) {
    const left = OTP_MAX_ATTEMPTS - (row.attempts + 1);
    return { ok: false, error: left > 0 ? `Wrong code. ${left} ${left === 1 ? "try" : "tries"} left.` : "Too many wrong attempts. Request a new code." };
  }
  const consumed = await db.otpCode.updateMany({ where: { id: row.id, consumedAt: null }, data: { consumedAt: now } });
  if (consumed.count === 0) return { ok: false, error: "This code was already used. Request a new one." };
  return { ok: true };
}
