import { JobsView } from "@/components/builder/jobs-view";
import { requireBuilder } from "@/lib/auth/guards";
import { listBuilderJobs } from "@/lib/data/jobs";
import { istDay } from "@/lib/dates";

export const metadata = { title: "Jobs" };

export default async function JobsPage() {
  const { user } = await requireBuilder();
  const jobs = await listBuilderJobs(user.id);
  return <JobsView jobs={jobs} today={istDay()} />;
}
