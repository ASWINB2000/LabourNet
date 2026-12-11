"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import { InsetGroupedList, ListRow } from "@/components/ui/list";

export function SignOutRow() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <InsetGroupedList>
      <ListRow
        icon={LogOut}
        iconColor="#DC2626"
        title={pending ? "Signing out…" : "Sign out"}
        destructive
        onClick={() =>
          start(async () => {
            await signOutAction();
            router.replace("/login");
            router.refresh();
          })
        }
      />
    </InsetGroupedList>
  );
}
