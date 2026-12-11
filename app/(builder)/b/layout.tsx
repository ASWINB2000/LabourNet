import { BuilderShell } from "@/components/shells/builder-shell";
import { requireBuilder } from "@/lib/auth/guards";

export default async function BuilderLayout({ children }: { children: React.ReactNode }) {
  await requireBuilder();
  return <BuilderShell>{children}</BuilderShell>;
}
