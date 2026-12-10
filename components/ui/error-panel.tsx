"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "./button";
import { EmptyState } from "./empty-state";

/** Shared body of the route error boundaries. */
export function ErrorPanel({ error, reset, homeHref }: { error: Error & { digest?: string }; reset: () => void; homeHref: string }) {
  useEffect(() => {
    console.error("[route error]", error.digest ?? error.message);
  }, [error]);
  return (
    <main className="gutter mx-auto w-full max-w-[1120px]">
      <EmptyState
        icon={TriangleAlert}
        title="Something went wrong"
        description="We could not load this screen. Check your connection and try again."
        className="py-24"
        action={
          <div className="flex gap-2">
            <Button onClick={reset}>Try again</Button>
            <Button variant="gray" href={homeHref}>
              Go home
            </Button>
          </div>
        }
      />
    </main>
  );
}
