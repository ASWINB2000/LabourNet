"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateNameAction } from "@/app/actions/onboarding";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";

export function NameForm({ initial }: { initial: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = useState(initial);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const dirty = name.trim() !== initial && name.trim().length >= 2;
  return (
    <Card className="space-y-3 p-4">
      <TextField label="Your name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" error={error} />
      <Button
        fullWidth
        variant="tinted"
        disabled={!dirty}
        loading={pending}
        onClick={() =>
          start(async () => {
            setError(undefined);
            const res = await updateNameAction(name);
            if (!res.ok) return setError(res.error);
            toast("Name updated");
            router.refresh();
          })
        }
      >
        Save name
      </Button>
    </Card>
  );
}
