"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { requestOtpAction, verifyOtpAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { formatPhone } from "@/lib/auth/phone";
import { OtpInput } from "./otp-input";

const RESEND_SECONDS = 30;

export function LoginOtp({ phone, next, devHint }: { phone: string; next?: string; devHint?: boolean }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const [left, setLeft] = useState(RESEND_SECONDS);
  const [resending, setResending] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    if (left <= 0) return;
    const t = window.setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => window.clearTimeout(t);
  }, [left]);

  const verify = (value: string) => {
    if (busy.current || value.length !== 6) return;
    busy.current = true;
    setError(undefined);
    start(async () => {
      const res = await verifyOtpAction({ phone, code: value, next });
      if (!res.ok) {
        busy.current = false;
        setError(res.error);
        setCode("");
        return;
      }
      router.replace(res.data.to);
      router.refresh();
    });
  };

  const resend = async () => {
    setResending(true);
    setError(undefined);
    const res = await requestOtpAction(phone);
    setResending(false);
    if (!res.ok) return setError(res.error);
    setCode("");
    setLeft(RESEND_SECONDS);
  };

  return (
    <div className="space-y-5">
      <OtpInput value={code} onChange={setCode} onComplete={verify} disabled={pending} error={!!error} autoFocus />
      <div aria-live="polite" className="min-h-5 px-1 text-footnote">
        {error ? <p className="text-danger-ink">{error}</p> : devHint ? <p className="text-label-2">Dev mode: use 123456, or the code printed in the server console.</p> : null}
      </div>
      <Button fullWidth size="lg" loading={pending} disabled={code.length !== 6} onClick={() => verify(code)}>
        Verify and continue
      </Button>
      <div className="flex items-center justify-between text-subhead">
        <span className="text-label-2">Sent to {formatPhone(phone)}</span>
        {left > 0 ? (
          <span className="tabular-nums text-label-2">Resend in {left}s</span>
        ) : (
          <button type="button" onClick={resend} disabled={resending} className="h-11 font-semibold text-primary-ink outline-none disabled:opacity-50">
            Resend code
          </button>
        )}
      </div>
    </div>
  );
}
