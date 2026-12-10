import { WifiOff } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main className="grid min-h-dvh place-items-center px-safe pb-safe pt-safe">
      <EmptyState
        icon={WifiOff}
        title="You're offline"
        description="No signal on site? Your check-ins are saved and will sync when you're back online."
        action={<Button href="/">Try again</Button>}
      />
    </main>
  );
}
