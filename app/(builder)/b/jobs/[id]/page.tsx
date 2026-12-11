import { notFound } from "next/navigation";
import { JobDetailView } from "@/components/builder/job-detail-view";
import { requireBuilder } from "@/lib/auth/guards";
import { getBuilderJob } from "@/lib/data/jobs";

export const metadata = { title: "Job" };

export default async function BuilderJobPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireBuilder();
  const detail = await getBuilderJob(user.id, (await params).id);
  if (!detail) notFound();
  return <JobDetailView detail={detail} />;
}
