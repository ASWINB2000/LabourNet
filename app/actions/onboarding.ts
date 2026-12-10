"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, run, type ActionResult } from "@/lib/action";
import { assertRole, getCurrentUser } from "@/lib/auth/session";
import { addSite, createCompany, updateProfileName } from "@/lib/data/companies";
import { createTeam } from "@/lib/data/teams";
import { companyInputSchema, siteInputSchema, teamInputSchema, type CompanyInput, type SiteInput, type TeamInput } from "@/lib/validation";
import type { Site } from "@/lib/types";
import { z } from "zod";

export async function createCompanyAction(input: CompanyInput): Promise<ActionResult<{ to: string }>> {
  return run(async () => {
    const user = await assertRole("BUILDER");
    await createCompany(user.id, companyInputSchema.parse(input));
    revalidatePath("/b", "layout");
    return ok({ to: "/b" });
  });
}

export async function createTeamAction(input: TeamInput): Promise<ActionResult<{ to: string }>> {
  return run(async () => {
    const user = await assertRole("CONTRACTOR");
    await createTeam(user.id, teamInputSchema.parse(input));
    revalidatePath("/c", "layout");
    return ok({ to: "/c" });
  });
}

export async function addSiteAction(input: SiteInput): Promise<ActionResult<Site>> {
  return run(async () => {
    const user = await assertRole("BUILDER");
    const site = await addSite(user.id, siteInputSchema.parse(input));
    revalidatePath("/b", "layout");
    return ok(site);
  });
}

export async function updateNameAction(name: string): Promise<ActionResult> {
  return run(async () => {
    const user = await getCurrentUser();
    if (!user) return fail("Please sign in again.");
    const parsed = z.string().trim().min(2, "Enter your name.").max(80).parse(name);
    await updateProfileName(user.id, parsed);
    revalidatePath("/", "layout");
    return ok();
  });
}
