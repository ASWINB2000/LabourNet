import { requireContractor } from "@/lib/auth/guards";
import { listRoster } from "@/lib/data/teams";
import { TeamView } from "@/components/contractor/team-view";

export const metadata = { title: "Team" };
export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const { user, team } = await requireContractor();
  const roster = await listRoster(user.id);
  return <TeamView team={team} roster={roster} />;
}
