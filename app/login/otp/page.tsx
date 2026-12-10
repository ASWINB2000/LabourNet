import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginOtp } from "@/components/auth/login-otp";
import { devOtpAllowed } from "@/lib/auth/config";
import { formatPhone, normalizePhone } from "@/lib/auth/phone";
import Link from "next/link";

export const metadata = { title: "Enter code" };

export default async function OtpPage({ searchParams }: { searchParams: Promise<{ phone?: string; next?: string }> }) {
  const { phone: raw, next } = await searchParams;
  const phone = raw ? normalizePhone(raw) : null;
  if (!phone) redirect("/login");
  return (
    <AuthShell
      title="Enter the code"
      subtitle={`We sent a 6-digit code to ${formatPhone(phone)}.`}
      footer={
        <Link href="/login" className="font-semibold text-primary-ink">
          Use a different number
        </Link>
      }
    >
      <LoginOtp phone={phone} next={next} devHint={devOtpAllowed()} />
    </AuthShell>
  );
}
