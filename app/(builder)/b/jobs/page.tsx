import { BriefcaseBusiness } from "lucide-react";
import { PlaceholderPage } from "@/components/ui/placeholder-page";

export const metadata = { title: "Jobs" };

export default function JobsPage() {
  return (
    <PlaceholderPage
      title="Jobs"
      icon={BriefcaseBusiness}
      heading="Your jobs will live here"
      description="Active, upcoming and completed jobs arrive in the next sprint. Post a job to get started."
    />
  );
}
