import { ContractorShell } from "@/components/shells/contractor-shell";
import { requireContractor } from "@/lib/auth/guards";

export default async function ContractorLayout({ children }: { children: React.ReactNode }) {
  await requireContractor();
  return <ContractorShell>{children}</ContractorShell>;
}
