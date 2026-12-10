"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, ScanFace, Trash2, Users } from "lucide-react";
import { addWorkerAction, removeWorkerAction, setAvailabilityAction } from "@/app/actions/team";
import { removeFaceAction } from "@/app/actions/face";
import { EnrolFlow, type EnrolTarget } from "@/components/face/enrol-flow";
import { StatusPill } from "@/components/ui/status-pill";
import type { RosterMember, TeamSummary, TradeSlug } from "@/lib/types";
import { trades, tradeById } from "@/lib/trades";
import { cn } from "@/lib/utils";
import { LargeTitleNav } from "@/components/ui/large-title-nav";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { TextField } from "@/components/ui/text-field";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeader } from "@/components/ui/section-header";
import { RatingStars } from "@/components/ui/rating-stars";
import { useToast } from "@/components/ui/toast";
import { ShowUpBadge } from "@/components/domain/show-up-badge";
import { WorkerBadges } from "@/components/domain/worker-badges";

export function TeamView({ team, roster }: { team: TeamSummary; roster: RosterMember[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [tradeId, setTradeId] = useState<TradeSlug>("mason");
  const [error, setError] = useState<string>();
  const [confirmId, setConfirmId] = useState<string>();
  const [enrol, setEnrol] = useState<EnrolTarget | null>(null);
  const [faceId, setFaceId] = useState<string>();
  const [pending, start] = useTransition();
  const [optimistic, setOptimistic] = useState<Record<string, boolean>>({});

  const add = () =>
    start(async () => {
      setError(undefined);
      const res = await addWorkerAction({ name, phone, tradeId });
      if (!res.ok) return setError(res.error);
      setAdding(false);
      setName("");
      setPhone("");
      toast("Added to your team");
      router.refresh();
    });

  const toggle = (m: RosterMember, v: boolean) => {
    setOptimistic((o) => ({ ...o, [m.id]: v }));
    start(async () => {
      const res = await setAvailabilityAction(m.id, v);
      if (!res.ok) {
        toast(res.error, "danger");
      }
      setOptimistic((o) => {
        const { [m.id]: _drop, ...rest } = o;
        void _drop;
        return rest;
      });
      router.refresh();
    });
  };

  const remove = () => {
    const id = confirmId;
    if (!id) return;
    start(async () => {
      const res = await removeWorkerAction(id);
      setConfirmId(undefined);
      if (!res.ok) return toast(res.error, "danger");
      toast("Removed from your team");
      router.refresh();
    });
  };

  const removeFace = () => {
    const id = faceId;
    if (!id) return;
    start(async () => {
      const res = await removeFaceAction(id);
      setFaceId(undefined);
      if (!res.ok) return toast(res.error, "danger");
      toast("Face data removed");
      router.refresh();
    });
  };

  const available = roster.filter((m) => optimistic[m.id] ?? m.available).length;
  const target = roster.find((m) => m.id === confirmId);

  return (
    <>
      <LargeTitleNav
        title="Team"
        subtitle={team.name}
        containerClassName="max-w-2xl"
        right={
          <button type="button" aria-label="Add worker" onClick={() => setAdding(true)} className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-primary-ink outline-none">
            <Plus className="size-6" strokeWidth={2} aria-hidden />
          </button>
        }
      />
      <main className="gutter mx-auto w-full max-w-2xl space-y-5 pb-10 pt-1">
        <Card className="flex items-center justify-around p-4 text-center">
          <div>
            <div className="text-title-3 tabular-nums">{roster.length}</div>
            <div className="text-caption text-label-2">On roster</div>
          </div>
          <div>
            <div className="text-title-3 tabular-nums">{available}</div>
            <div className="text-caption text-label-2">Available</div>
          </div>
          <div className="flex flex-col items-center">
            <RatingStars value={team.rating} size={14} showValue count={team.ratingCount} />
            <ShowUpBadge rate={team.showUpRate} />
          </div>
        </Card>

        <div>
          <SectionHeader title="Crew" />
          {roster.length === 0 ? (
            <EmptyState icon={Users} title="Add your crew" description="Builders see your crew when you bid. Add each worker with a name, phone and trade." action={<Button onClick={() => setAdding(true)}>Add worker</Button>} />
          ) : (
            <Card className="p-0">
              <ul>
                {roster.map((m) => {
                  const on = optimistic[m.id] ?? m.available;
                  return (
                    <li key={m.id} className="flex items-center gap-3 border-b border-separator px-4 py-3 last:border-0">
                      <Avatar name={m.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-body">{m.name}{m.isLead && <span className="ml-1.5 text-footnote text-label-2">(you)</span>}</div>
                        <div className="text-footnote text-label-2">{tradeById(m.tradeId).nameEn} · {m.phone}</div>
                        <WorkerBadges idVerified={m.idVerified} athidhiVerified={m.athidhiVerified} className="mt-0.5" />
                        <div className="mt-1">
                          {m.face === "enrolled" ? (
                            <button type="button" onClick={() => setFaceId(m.id)} aria-label={`Face check-in options for ${m.name}`} className="inline-flex min-h-8 items-center outline-none">
                              <StatusPill tone="teal" dot={false}><ScanFace className="size-3" aria-hidden /> Face set up</StatusPill>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setEnrol({ id: m.id, name: m.name, isSelf: m.isLead })}
                              data-testid={`face-setup-${m.id}`}
                              className="inline-flex min-h-8 items-center gap-1.5 text-footnote font-semibold text-primary-ink outline-none"
                            >
                              <ScanFace className="size-4" aria-hidden />
                              Set up face check-in
                              {m.face === "opted_out" && <span className="font-normal text-label-2">· uses supervisor approval</span>}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Switch label={`${m.name} available`} checked={on} onCheckedChange={(v) => toggle(m, v)} />
                        {!m.isLead && (
                          <button type="button" aria-label={`Remove ${m.name}`} onClick={() => setConfirmId(m.id)} className="grid size-11 place-items-center rounded-full text-label-2 outline-none active:bg-fill">
                            <Trash2 className="size-5" aria-hidden />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </div>
      </main>

      <BottomSheet open={adding} onOpenChange={setAdding} title="Add worker" snaps={["full"]} defaultSnap="full">
        <div className="space-y-4 px-4 pb-6">
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
          <TextField label="Mobile number" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" prefix="+91" placeholder="98765 43210" />
          <div>
            <div className="mb-2 text-subhead font-medium">Trade</div>
            <div className="flex flex-wrap gap-2">
              {trades.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={tradeId === t.id}
                  onClick={() => setTradeId(t.id)}
                  className={cn("h-10 rounded-full px-4 text-subhead font-medium outline-none", tradeId === t.id ? "bg-primary text-white" : "bg-fill text-label")}
                >
                  {t.nameEn}
                </button>
              ))}
            </div>
          </div>
          {error && <p role="alert" className="text-subhead text-danger-ink">{error}</p>}
          <Button fullWidth loading={pending} onClick={add}>Add to team</Button>
        </div>
      </BottomSheet>

      <EnrolFlow worker={enrol} onClose={() => setEnrol(null)} onDone={() => router.refresh()} />

      <BottomSheet open={!!faceId} onOpenChange={(o) => !o && setFaceId(undefined)} title="Face check-in" snaps={["half"]} defaultSnap="half">
        <div className="space-y-3 px-4 pb-6">
          <p className="text-callout text-label-2">{roster.find((m) => m.id === faceId)?.name} checks in with their face. Only encrypted numbers are stored, never the photo.</p>
          <Button fullWidth variant="tinted" onClick={() => { const m = roster.find((r) => r.id === faceId); setFaceId(undefined); if (m) setEnrol({ id: m.id, name: m.name, isSelf: m.isLead }); }}>Scan face again</Button>
          <Button fullWidth variant="destructive" loading={pending} onClick={removeFace}>Remove face data</Button>
        </div>
      </BottomSheet>

      <BottomSheet open={!!confirmId} onOpenChange={(o) => !o && setConfirmId(undefined)} title={`Remove ${target?.name ?? "worker"}?`} snaps={["half"]} defaultSnap="half">
        <div className="space-y-3 px-4 pb-6">
          <p className="text-callout text-label-2">They will no longer appear on your roster. Their face data is deleted. Past attendance is kept.</p>
          <Button fullWidth variant="destructive" loading={pending} onClick={remove}>Remove</Button>
          <Button fullWidth variant="tinted" onClick={() => setConfirmId(undefined)}>Keep</Button>
        </div>
      </BottomSheet>
    </>
  );
}
