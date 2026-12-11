import { notFound } from "next/navigation";
import { requireBuilder } from "@/lib/auth/guards";
import { getJobBids } from "@/lib/data/bids";
import { BidsView } from "./bids-view";

export const metadata = { title: "Bids" };

export default async function BidsPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireBuilder();
  const data = await getJobBids(user.id, (await params).id);
  if (!data) notFound();
  return <BidsView initial={data} />;
}
