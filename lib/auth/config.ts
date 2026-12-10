import "server-only";

export const SESSION_COOKIE = "ln_session";
export const SESSION_DAYS = 30;
export const OTP_TTL_MS = 5 * 60_000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_SENDS_PER_HOUR = 5;
export const DEV_OTP_CODE = "123456";

export function authSecret(): string {
  const s = process.env.AUTH_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET is required in production");
  return "dev-only-insecure-secret";
}

/** The fixed dev code 123456 is accepted only outside production and only when explicitly enabled. */
export function devOtpAllowed(): boolean {
  return process.env.ALLOW_DEV_OTP === "true" && process.env.NODE_ENV !== "production";
}
