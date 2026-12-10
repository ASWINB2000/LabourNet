import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { TeamOnboarding } from "@/components/onboarding/team-onboarding";
import { requireRole } from "@/lib/auth/session";
import { getTeamForUser } from "@/lib/data/teams";

export const metadata = { title: "Set up your team" };

export default async function TeamOnboardingPage() {
  const user = await requireRole("CONTRACTOR");
  if (await getTeamForUser(user.id)) redirect("/c");
  return (
    <AuthShell title="Set up your team" subtitle="Builders see this when you bid. You can add your crew right after." wide>
      <TeamOnboarding defaultName={user.name ?? undefined} />
    </AuthShell>
  );
}
