import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getCompanyForUser, type CompanyView } from "@/lib/data/companies";
import { getTeamForUser } from "@/lib/data/teams";
import type { TeamSummary } from "@/lib/types";
import { requireRole, type CurrentUser } from "./session";

const company = cache((userId: string) => getCompanyForUser(userId));
const team = cache((userId: string) => getTeamForUser(userId));

/** Builder pages: signed in, role BUILDER, onboarding finished (company and at least one site). */
export async function requireBuilder(): Promise<{ user: CurrentUser; company: CompanyView }> {
  const user = await requireRole("BUILDER");
  const c = await company(user.id);
  if (!c || c.sites.length === 0) redirect("/onboarding/company");
  return { user, company: c };
}

/** Contractor pages: signed in, role CONTRACTOR, team set up. */
export async function requireContractor(): Promise<{ user: CurrentUser; team: TeamSummary }> {
  const user = await requireRole("CONTRACTOR");
  const t = await team(user.id);
  if (!t) redirect("/onboarding/team");
  return { user, team: t };
}
