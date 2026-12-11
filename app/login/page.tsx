import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginPhone } from "@/components/auth/login-phone";
import { destinationFor } from "@/lib/auth/destination";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(await destinationFor(user.id, next));
  return (
    <AuthShell
      title="Welcome to LabourNet"
      subtitle="Enter your mobile number to sign in or create an account."
      footer="By continuing you agree to the LabourNet terms. We only use your number to sign you in and contact you about jobs."
    >
      <LoginPhone next={next} />
    </AuthShell>
  );
}
