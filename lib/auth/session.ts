import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { SESSION_COOKIE, SESSION_DAYS } from "./config";

const DAY_MS = 86_400_000;

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export interface CurrentUser {
  id: string;
  phone: string;
  name: string | null;
  role: Role | null;
  locale: string;
}

/** Creates the session row and returns the raw token for the cookie. Only the sha256 is stored. */
export async function createSessionRecord(userId: string, now = new Date()): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await db.session.create({
    data: { userId, tokenHash: hashToken(token), expiresAt: new Date(now.getTime() + SESSION_DAYS * DAY_MS), lastSeenAt: now },
  });
  return token;
}

/** Resolves a cookie token to its user, sliding the 30-day expiry forward once a day. */
export async function findUserBySessionToken(token: string, now = new Date()): Promise<CurrentUser | null> {
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, phone: true, name: true, role: true, locale: true } } },
  });
  if (!session || session.expiresAt <= now) return null;
  if (now.getTime() - session.lastSeenAt.getTime() > DAY_MS) {
    await db.session.update({
      where: { id: session.id },
      data: { lastSeenAt: now, expiresAt: new Date(now.getTime() + SESSION_DAYS * DAY_MS) },
    });
  }
  return session.user;
}

export const cookieOptions = () =>
  ({
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  }) as const;

/** Server actions only: signs `userId` in by setting the session cookie. */
export async function startSession(userId: string) {
  const token = await createSessionRecord(userId);
  (await cookies()).set(SESSION_COOKIE, token, cookieOptions());
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  jar.delete(SESSION_COOKIE);
}

/** The signed-in user, or null. Memoised per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return findUserBySessionToken(token);
});

export function homeFor(role: Role | null): string {
  if (role === "BUILDER") return "/b";
  if (role === "CONTRACTOR") return "/c";
  return role ? "/" : "/role";
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Pages and layouts: redirect when signed out or in the wrong role. */
export async function requireRole(role: Role): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== role) redirect(homeFor(user.role));
  return user;
}

export class AuthError extends Error {
  constructor(message = "You need to sign in again.") {
    super(message);
  }
}

/** Server actions: throw instead of redirecting, so callers can return a typed error. */
export async function assertRole(role: Role): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError();
  if (user.role !== role) throw new AuthError("You do not have access to this.");
  return user;
}
