import { requireContractor } from "@/lib/auth/guards";
import { getTodayEngagement } from "@/lib/data/presence";
import { TodayView } from "@/components/contractor/today-view";

export const metadata = { title: "Today" };
export const dynamic = "force-dynamic";

export default async function TodayPage() {
  const { user } = await requireContractor();
  const data = await getTodayEngagement(user.id);
  return <TodayView data={data} />;
}
