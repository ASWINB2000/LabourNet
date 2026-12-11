import { FeedView } from "@/components/contractor/feed-view";
import { requireContractor } from "@/lib/auth/guards";
import { nearbyJobs } from "@/lib/data/feed";

export const metadata = { title: "Jobs near you" };

export default async function ContractorFeed({ searchParams }: { searchParams: Promise<{ job?: string }> }) {
  const { user, team } = await requireContractor();
  const [initial, { job }] = await Promise.all([nearbyJobs(user.id), searchParams]);
  return <FeedView initial={initial} team={team} openJobId={job} />;
}
