import { Building2, FileText, HelpCircle, Languages, MapPin, Phone, Receipt } from "lucide-react";
import { requireBuilder } from "@/lib/auth/guards";
import { formatPhone } from "@/lib/auth/phone";
import { LargeTitleNav } from "@/components/ui/large-title-nav";
import { InsetGroupedList, ListRow } from "@/components/ui/list";
import { Avatar } from "@/components/ui/avatar";
import { NameForm } from "@/components/shells/name-form";
import { SignOutRow } from "@/components/shells/sign-out-row";

export const metadata = { title: "Account" };

export default async function AccountPage() {
  const { user, company } = await requireBuilder();
  return (
    <>
      <LargeTitleNav title="Account" containerClassName="max-w-2xl" />
      <main className="gutter mx-auto w-full max-w-2xl space-y-6 pb-10 pt-1">
        <InsetGroupedList>
          <div className="flex items-center gap-4 p-4">
            <Avatar name={company.name} size="lg" />
            <div className="min-w-0">
              <div className="truncate text-title-3">{company.name}</div>
              <div className="text-subhead text-label-2">{company.city}, Kerala</div>
            </div>
          </div>
        </InsetGroupedList>
        <NameForm initial={user.name ?? ""} />
        <InsetGroupedList header="Company">
          <ListRow icon={Building2} title="Company" value={company.name} />
          <ListRow icon={Receipt} iconColor="#0F766E" title="GSTIN" value={company.gstin ?? "Not added"} />
          <ListRow icon={Phone} iconColor="#2563EB" title="Mobile" value={formatPhone(user.phone)} />
        </InsetGroupedList>
        <InsetGroupedList header={`Sites · ${company.sites.length}`} footer="Add more sites while posting a job.">
          {company.sites.map((s) => (
            <ListRow key={s.id} icon={MapPin} iconColor="#2563EB" title={s.name} subtitle={`${s.area} · ${s.radiusM} m check-in radius`} />
          ))}
        </InsetGroupedList>
        <InsetGroupedList header="Preferences">
          <ListRow icon={Languages} iconColor="#7C3AED" title="Language" value="English" />
          <ListRow icon={FileText} iconColor="#64748B" title="Invoices" chevron href="/b/payments" />
          <ListRow icon={HelpCircle} iconColor="#D97706" title="Help and support" value="support@labournet.in" />
        </InsetGroupedList>
        <SignOutRow />
      </main>
    </>
  );
}
