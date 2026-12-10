import { Users } from "lucide-react";
import { PlaceholderPage } from "@/components/ui/placeholder-page";

export const metadata = { title: "Team" };

export default function Page() {
  return <PlaceholderPage title="Team" icon={Users} heading="Your crew will live here" description="Add crew members by phone and mark who is available for work." />;
}
