import { notFound } from "next/navigation";
import { getJob } from "@/lib/mock";
import { BidsView } from "./bids-view";

export const metadata = { title: "Bids" };

export default async function BidsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = getJob(id);
  if (!job) notFound();
  return <BidsView jobId={job.id} />;
}
