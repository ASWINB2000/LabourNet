import { CircleUserRound } from "lucide-react";
import { PlaceholderPage } from "@/components/ui/placeholder-page";

export const metadata = { title: "Profile" };

export default function Page() {
  return <PlaceholderPage title="Profile" icon={CircleUserRound} heading="Your public profile" description="Preview what builders see when they review your bid." />;
}
