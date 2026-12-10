import { requireContractor } from "@/lib/auth/guards";
import { listMyBids } from "@/lib/data/bids";
import { MyBidsView } from "@/components/contractor/my-bids-view";

export const metadata = { title: "My bids" };
export const dynamic = "force-dynamic";

export default async function MyBidsPage() {
  const { user } = await requireContractor();
  const bids = await listMyBids(user.id);
  return <MyBidsView bids={bids} />;
}
