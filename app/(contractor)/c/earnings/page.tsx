import { Wallet } from "lucide-react";
import { PlaceholderPage } from "@/components/ui/placeholder-page";

export const metadata = { title: "Earnings" };

export default function Page() {
  return <PlaceholderPage title="Earnings" icon={Wallet} heading="No earnings yet" description="Balance, payouts and history appear after your first completed day." />;
}
