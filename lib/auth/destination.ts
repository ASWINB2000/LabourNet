import "server-only";
import { db } from "@/lib/db";
import { homeFor } from "./session";

/** Only same-site paths inside the role areas are honoured. */
function safeNext(next: string | undefined, role: "BUILDER" | "CONTRACTOR" | null): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null;
  if (role === "BUILDER" && (next === "/b" || next.startsWith("/b/"))) return next;
  if (role === "CONTRACTOR" && (next === "/c" || next.startsWith("/c/"))) return next;
  return null;
}

/** Where a signed-in user belongs next: role choice, onboarding, or their home. */
export async function destinationFor(userId: string, next?: string): Promise<string> {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { role: true, companies: { select: { id: true, sites: { select: { id: true }, take: 1 } }, take: 1 }, team: { select: { id: true } } },
  });
  if (!user.role) return "/role";
  if (user.role === "BUILDER") {
    const company = user.companies[0];
    if (!company || company.sites.length === 0) return "/onboarding/company";
    return safeNext(next, "BUILDER") ?? "/b";
  }
  if (user.role === "CONTRACTOR") {
    if (!user.team) return "/onboarding/team";
    return safeNext(next, "CONTRACTOR") ?? "/c";
  }
  return homeFor(user.role);
}

