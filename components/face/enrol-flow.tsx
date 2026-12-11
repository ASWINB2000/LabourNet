"use client";

import { useState } from "react";
import { Lock, ScanFace, ShieldCheck, Trash2, UserCheck } from "lucide-react";
import { enrolFaceAction, optOutFaceAction } from "@/app/actions/face";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { FaceCapture } from "./face-capture";

export interface EnrolTarget {
  id: string;
  name: string;
  isSelf: boolean;
}

/**
 * Face enrolment with consent. Step 1 is a plain-language consent screen: "I agree" continues to the camera,
 * "Use supervisor approval instead" records the opt-out (no face data is kept). Step 2 is the liveness scan;
 * the embedding goes to the server, which stores it encrypted and never returns it.
 */
export function EnrolFlow({ worker, onClose, onDone }: { worker: EnrolTarget | null; onClose: () => void; onDone: () => void }) {
  const { toast } = useToast();
  const [stage, setStage] = useState<"consent" | "capture">("consent");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [key, setKey] = useState(0);

  const close = () => {
    setStage("consent");
    setError(undefined);
    onClose();
  };
  const optOut = async () => {
    if (!worker) return;
    setBusy(true);
    const res = await optOutFaceAction(worker.id);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    toast(`${worker.name} will use supervisor approval`);
    close();
    onDone();
  };

  const who = worker?.isSelf ? "you" : worker?.name;
  return (
    <>
      <BottomSheet
        open={!!worker && stage === "consent"}
        onOpenChange={(o) => !o && close()}
        title="Face check-in"
        snaps={["full"]}
        defaultSnap="full"
        footer={
          <div className="flex flex-col gap-2">
            <Button fullWidth size="lg" onClick={() => { setKey((k) => k + 1); setStage("capture"); }}>I agree</Button>
            <Button fullWidth variant="gray" loading={busy} onClick={optOut}>Use supervisor approval instead</Button>
            {error && <p role="alert" className="text-center text-footnote text-danger-ink">{error}</p>}
          </div>
        }
      >
        <div className="space-y-4 px-4 pb-4" data-testid="face-consent">
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-full bg-primary-tint text-primary-ink"><ScanFace className="size-6" aria-hidden /></span>
            <div>
              <h2 className="text-title-3">Check in with your face?</h2>
              <p className="text-footnote text-label-2">For {worker?.name}{worker?.isSelf ? " (you)" : ""}</p>
            </div>
          </div>
          <p className="text-callout text-label-2">
            Instead of typing names every morning, the phone can recognise {who} when the crew checks in. This is optional. Please read what it means.
          </p>
          <ul className="space-y-3">
            <Point icon={ScanFace} title="What we capture">A short camera scan. We ask you to blink and turn your head slightly, to be sure a real person is there.</Point>
            <Point icon={Lock} title="What we keep">Only a list of numbers made from the face (an &ldquo;embedding&rdquo;), stored encrypted. We do not keep the photo as your face record. One small photo is saved with each check-in for 30 days, in case of a dispute.</Point>
            <Point icon={ShieldCheck} title="What it is used for">Only to confirm {who} at work, for attendance. It is never sold, shared or used for anything else.</Point>
            <Point icon={Trash2} title="Deleted when you leave">The face data is deleted when {who} {worker?.isSelf ? "are" : "is"} removed from the team, or any time from the Team screen.</Point>
            <Point icon={UserCheck} title="You can say no">If you prefer, choose &ldquo;Use supervisor approval instead&rdquo;. The site supervisor then confirms {who} by hand. Nothing changes about pay or work.</Point>
          </ul>
        </div>
      </BottomSheet>

      {worker && stage === "capture" && (
        <FaceCapture
          key={key}
          open
          title={worker.name}
          successLabel="Face check-in set up"
          simulate={{ expected: { id: worker.id, name: worker.name }, options: [{ id: worker.id, name: worker.name }] }}
          onClose={close}
          onSuccessDone={() => {
            toast(`Face check-in set up for ${worker.name}`);
            close();
            onDone();
          }}
          onScan={async (r) => {
            const res = await enrolFaceAction({ workerId: worker.id, consent: true, embedding: r.embedding, livenessPassed: r.liveness.passed as true });
            return res.ok ? { ok: true, name: worker.name, detail: "Face check-in set up" } : { ok: false, message: res.error, attemptsLeft: 3 };
          }}
        />
      )}
    </>
  );
}

function Point({ icon: Icon, title, children }: { icon: typeof Lock; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-fill text-label-2"><Icon className="size-4" aria-hidden /></span>
      <div>
        <div className="text-subhead font-semibold">{title}</div>
        <p className="text-subhead text-label-2">{children}</p>
      </div>
    </li>
  );
}
