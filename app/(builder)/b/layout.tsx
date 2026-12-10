import { BuilderShell } from "@/components/shells/builder-shell";

export default function BuilderLayout({ children }: { children: React.ReactNode }) {
  return <BuilderShell>{children}</BuilderShell>;
}
