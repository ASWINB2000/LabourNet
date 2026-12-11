import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function NotFound() {
  return (
    <main className="gutter mx-auto w-full max-w-[1120px]">
      <EmptyState icon={SearchX} title="Job not found" description="It may have been removed, or it belongs to another account." className="py-24" action={<Button href="/b/jobs">Back to jobs</Button>} />
    </main>
  );
}
