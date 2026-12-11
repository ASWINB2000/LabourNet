"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { requestOtpAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";

export function LoginPhone({ next }: { next?: string }) {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const digits = phone.replace(/\D/g, "");
  const submit = () => {
    setError(undefined);
    start(async () => {
      const res = await requestOtpAction(digits);
      if (!res.ok) return setError(res.error);
      const q = new URLSearchParams({ phone: res.data.phone });
      if (next) q.set("next", next);
      router.push(`/login/otp?${q}`);
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (digits.length === 10) submit();
      }}
      className="space-y-5"
    >
      <TextField
        label="Mobile number"
        prefix="+91"
        type="tel"
        name="phone"
        inputMode="numeric"
        autoComplete="tel-national"
        autoFocus
        maxLength={12}
        placeholder="98765 43210"
        value={phone}
        onChange={(e) => {
          const d = e.target.value.replace(/\D/g, "").slice(0, 10);
          setPhone(d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d);
        }}
        error={error}
        hint={error ? undefined : "We will text you a 6-digit code."}
      />
      <Button type="submit" fullWidth size="lg" loading={pending} disabled={digits.length !== 10}>
        Send code
      </Button>
    </form>
  );
}
