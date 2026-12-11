import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { hashOtp, sendOtp, verifyOtp } from "@/lib/auth/otp";
import type { OtpProvider } from "@/lib/auth/otp-provider";

let last = "";
const provider: OtpProvider = { send: async (_p, code) => void (last = code) };
const phone = "+919111111111";

beforeEach(async () => {
  await db.otpCode.deleteMany({ where: { phone } });
});

describe("otp", () => {
  it("hashes deterministically, bound to the phone", () => {
    expect(hashOtp(phone, "111111")).toBe(hashOtp(phone, "111111"));
    expect(hashOtp(phone, "111111")).not.toBe(hashOtp("+919222222222", "111111"));
    expect(hashOtp(phone, "111111")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("stores only a hash, never the code", async () => {
    await sendOtp(phone, { provider });
    const row = await db.otpCode.findFirstOrThrow({ where: { phone } });
    expect(row.codeHash).not.toContain(last);
    expect(row.codeHash).toBe(hashOtp(phone, last));
  });

  it("verifies the right code once", async () => {
    await sendOtp(phone, { provider });
    expect((await verifyOtp(phone, last)).ok).toBe(true);
    expect((await verifyOtp(phone, last)).ok).toBe(false);
  });

  it("expires after 5 minutes", async () => {
    const t0 = new Date("2026-12-10T10:00:00Z");
    await sendOtp(phone, { provider, now: t0 });
    expect((await verifyOtp(phone, last, { now: new Date(t0.getTime() + 5 * 60_000 + 1) })).ok).toBe(false);
  });

  it("is still valid just before expiry", async () => {
    const t0 = new Date("2026-12-10T10:00:00Z");
    await sendOtp(phone, { provider, now: t0 });
    expect((await verifyOtp(phone, last, { now: new Date(t0.getTime() + 4 * 60_000) })).ok).toBe(true);
  });

  it("locks after 5 wrong attempts, even for the right code", async () => {
    await sendOtp(phone, { provider });
    const right = last === "000000" ? "000001" : "000000";
    for (let i = 0; i < 5; i++) expect((await verifyOtp(phone, right === last ? "999998" : "999999")).ok).toBe(false);
    const res = await verifyOtp(phone, last);
    expect(res.ok).toBe(false);
  });

  it("limits sends to 5 per hour", async () => {
    const now = new Date();
    for (let i = 0; i < 5; i++) expect((await sendOtp(phone, { provider, now })).ok).toBe(true);
    const sixth = await sendOtp(phone, { provider, now });
    expect(sixth.ok).toBe(false);
    const later = await sendOtp(phone, { provider, now: new Date(now.getTime() + 61 * 60_000) });
    expect(later.ok).toBe(true);
  });

  it("accepts the dev code only when ALLOW_DEV_OTP is true", async () => {
    await sendOtp(phone, { provider });
    process.env.ALLOW_DEV_OTP = "false";
    try {
      expect((await verifyOtp(phone, "123456")).ok).toBe(false);
    } finally {
      process.env.ALLOW_DEV_OTP = "true";
    }
    await sendOtp(phone, { provider });
    expect((await verifyOtp(phone, "123456")).ok).toBe(true);
  });
});
