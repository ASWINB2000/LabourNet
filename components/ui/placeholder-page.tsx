import type { LucideIcon } from "lucide-react";
import { LargeTitleNav } from "./large-title-nav";
import { EmptyState } from "./empty-state";

export function PlaceholderPage({
  title,
  icon,
  heading,
  description,
}: {
  title: string;
  icon: LucideIcon;
  heading: string;
  description: string;
}) {
  return (
    <>
      <LargeTitleNav title={title} />
      <main className="gutter mx-auto w-full max-w-[1120px]">
        <EmptyState icon={icon} title={heading} description={description} className="py-24" />
      </main>
    </>
  );
}
