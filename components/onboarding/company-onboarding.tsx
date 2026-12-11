"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createCompanyAction } from "@/app/actions/onboarding";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { SitePicker, type SitePickerResult } from "@/components/map/site-picker";
import { siteInputFromPicker } from "@/lib/geo/site-input";
import { gstinSchema } from "@/lib/validation";

const KOCHI = { lat: 10.0159, lng: 76.3419 };

export function CompanyOnboarding({ defaultName }: { defaultName?: string }) {
  const router = useRouter();
  const [step, setStep] = useState<"company" | "site">("company");
  const [ownerName, setOwnerName] = useState(defaultName ?? "");
  const [company, setCompany] = useState("");
  const [gstin, setGstin] = useState("");
  const [gstError, setGstError] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const next = () => {
    if (gstin.trim()) {
      const r = gstinSchema.safeParse(gstin);
      if (!r.success) return setGstError(r.error.issues[0].message);
    }
    setGstError(undefined);
    setStep("site");
  };

  const finish = (r: SitePickerResult) => {
    setError(undefined);
    start(async () => {
      const res = await createCompanyAction({
        ownerName,
        name: company,
        gstin: gstin.trim() || undefined,
        site: siteInputFromPicker(r),
      });
      if (!res.ok) return setError(res.error);
      router.replace(res.data.to);
      router.refresh();
    });
  };

  if (step === "site") {
    return (
      <div className="space-y-3">
        <button type="button" onClick={() => setStep("company")} className="-ml-1 inline-flex h-11 items-center gap-1 text-body text-primary-ink outline-none">
          <ArrowLeft className="size-5" aria-hidden /> Back
        </button>
        <p className="text-callout text-label-2">Drop the pin on your first site. Crews can only check in within the radius you set.</p>
        <div className="overflow-hidden rounded-card shadow-card">
          <SitePicker initial={KOCHI} initialRadiusM={200} confirmLabel={pending ? "Saving…" : "Save site and continue"} onConfirm={finish} />
        </div>
        {error && <p role="alert" className="px-1 text-footnote text-danger-ink">{error}</p>}
      </div>
    );
  }

  const ready = ownerName.trim().length >= 2 && company.trim().length >= 2;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) next();
      }}
      className="space-y-5"
    >
      <TextField label="Your name" name="ownerName" autoComplete="name" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Anoop Menon" />
      <TextField label="Company name" name="company" autoComplete="organization" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Coastline Builders" />
      <TextField
        label="GSTIN (optional)"
        name="gstin"
        autoCapitalize="characters"
        maxLength={15}
        value={gstin}
        onChange={(e) => setGstin(e.target.value.toUpperCase())}
        placeholder="32AAACC1206D1ZM"
        error={gstError}
        hint={gstError ? undefined : "Add it now or later. Needed for GST invoices."}
      />
      <Button type="submit" fullWidth size="lg" disabled={!ready}>
        Continue
      </Button>
    </form>
  );
}
