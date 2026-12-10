import { NextResponse, type NextRequest } from "next/server";

// Next 16 "proxy" (formerly middleware): a cheap cookie-presence gate in front of the role areas.
// It cannot be the only check: layouts, loaders and every server action verify the session and role
// against the database (lib/auth/session.ts).
const SESSION_COOKIE = "ln_session";
const SESSION_SECONDS = 30 * 86_400;

export function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  // Rolling session: push the cookie's expiry forward on every visit (the DB expiry slides in session.ts).
  const res = NextResponse.next();
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
  return res;
}

export const config = {
  matcher: ["/b/:path*", "/c/:path*", "/onboarding/:path*", "/role"],
};
