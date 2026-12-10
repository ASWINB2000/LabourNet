import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { CompanyOnboarding } from "@/components/onboarding/company-onboarding";
import { getCompanyForUser } from "@/lib/data/companies";
import { requireRole } from "@/lib/auth/session";

export const metadata = { title: "Set up your company" };

export default async function CompanyOnboardingPage() {
  const user = await requireRole("BUILDER");
  const company = await getCompanyForUser(user.id);
  if (company && company.sites.length > 0) redirect("/b");
  return (
    <AuthShell title="Set up your company" subtitle="Two quick steps: your company details, then your first site." wide>
      <CompanyOnboarding defaultName={user.name ?? undefined} />
    </AuthShell>
  );
}
