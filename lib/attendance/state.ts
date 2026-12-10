/** Pure helpers that turn a worker's presence rows for one day into a single status. */

export interface PresenceRow {
  workerId: string;
  kind: "CHECK_IN" | "SPOT_CHECK" | "CHECK_OUT";
  method: string;
  at: Date;
  faceScore: number | null;
  approvalStatus: "PENDING" | "APPROVED" | "REJECTED" | null;
  spotCheckId?: string | null;
}

/** Whether a row counts as verified presence: face match, legacy GPS-only (step 3), or supervisor-approved. */
export function isVerified(r: Pick<PresenceRow, "method" | "approvalStatus">): boolean {
  if (r.method === "supervisor") return r.approvalStatus === "APPROVED";
  return r.approvalStatus === null || r.approvalStatus === "APPROVED";
}

export type InStatus = "none" | "verified" | "pending" | "rejected";

export interface WorkerDay {
  workerId: string;
  inStatus: InStatus;
  /** How the check-in was made, when there is one */
  inMethod: "face" | "supervisor" | "gps" | null;
  inAt: Date | null;
  inScore: number | null;
  outStatus: InStatus;
  outAt: Date | null;
}

function best(rows: PresenceRow[]): { status: InStatus; row: PresenceRow | null } {
  const ok = rows.find((r) => isVerified(r));
  if (ok) return { status: "verified", row: ok };
  const pending = rows.find((r) => r.approvalStatus === "PENDING");
  if (pending) return { status: "pending", row: pending };
  const rejected = rows.find((r) => r.approvalStatus === "REJECTED");
  if (rejected) return { status: "rejected", row: rejected };
  return { status: "none", row: null };
}

export function workerDay(workerId: string, rows: PresenceRow[]): WorkerDay {
  const mine = rows.filter((r) => r.workerId === workerId).sort((a, b) => a.at.getTime() - b.at.getTime());
  const i = best(mine.filter((r) => r.kind === "CHECK_IN"));
  const o = best(mine.filter((r) => r.kind === "CHECK_OUT"));
  return {
    workerId,
    inStatus: i.status,
    inMethod: i.row ? (i.row.method === "supervisor" ? "supervisor" : i.row.method === "face" ? "face" : "gps") : null,
    inAt: i.row?.at ?? null,
    inScore: i.row?.faceScore ?? null,
    outStatus: o.status,
    outAt: o.row?.at ?? null,
  };
}

/** "On site" = verified or waiting for approval, and not yet out. Rejected people are not on site. */
export function isOnSite(d: WorkerDay): boolean {
  return (d.inStatus === "verified" || d.inStatus === "pending") && d.outStatus === "none";
}
