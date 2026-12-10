"use client";

import { Building2, FileText, HelpCircle, Languages, LogOut, MapPin, Receipt } from "lucide-react";
import { company } from "@/lib/mock";
import { LargeTitleNav } from "@/components/ui/large-title-nav";
import { InsetGroupedList, ListRow } from "@/components/ui/list";
import { Avatar } from "@/components/ui/avatar";

export default function AccountPage() {
  return (
    <>
      <LargeTitleNav title="Account" containerClassName="max-w-2xl" />
      <main className="gutter mx-auto w-full max-w-2xl space-y-6 pb-10 pt-1">
        <InsetGroupedList>
          <div className="flex items-center gap-4 p-4">
            <Avatar name={company.name} size="lg" />
            <div>
              <div className="text-title-3">{company.name}</div>
              <div className="text-subhead text-label-2">{company.city}, Kerala</div>
            </div>
          </div>
        </InsetGroupedList>
        <InsetGroupedList header="Company">
          <ListRow icon={Building2} title="Company details" chevron href="/b/account" />
          <ListRow icon={Receipt} iconColor="#0F766E" title="GST" value="32AAAC…1Z5" chevron href="/b/account" />
          <ListRow icon={MapPin} iconColor="#2563EB" title="Sites" value="2" chevron href="/b/account" />
        </InsetGroupedList>
        <InsetGroupedList header="Preferences">
          <ListRow icon={Languages} iconColor="#7C3AED" title="Language" value="English" chevron href="/" />
          <ListRow icon={FileText} iconColor="#64748B" title="Invoices" chevron href="/b/payments" />
          <ListRow icon={HelpCircle} iconColor="#D97706" title="Help and support" chevron href="/b/account" />
        </InsetGroupedList>
        <InsetGroupedList>
          <ListRow icon={LogOut} iconColor="#DC2626" title="Switch role" destructive href="/" />
        </InsetGroupedList>
      </main>
    </>
  );
}
