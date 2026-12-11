import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { RoleChoice } from "@/components/auth/role-choice";
import { destinationFor } from "@/lib/auth/destination";
import { requireUser } from "@/lib/auth/session";

export const metadata = { title: "How will you use LabourNet?" };

export default async function RolePage() {
  const user = await requireUser();
  if (user.role) {
    const to = await destinationFor(user.id);
    if (to !== "/role") redirect(to);
  }
  return (
    <AuthShell title="How will you use LabourNet?" subtitle="Pick one. You can use a different number for the other role.">
      <RoleChoice />
    </AuthShell>
  );
}
