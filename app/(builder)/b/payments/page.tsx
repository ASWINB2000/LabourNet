import { Wallet } from "lucide-react";
import { PlaceholderPage } from "@/components/ui/placeholder-page";

export const metadata = { title: "Payments" };

export default function PaymentsPage() {
  return (
    <PlaceholderPage
      title="Payments"
      icon={Wallet}
      heading="No payments yet"
      description="Advances, escrow and invoices show up here once you accept a bid."
    />
  );
}
