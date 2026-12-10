import "server-only";
import { db } from "@/lib/db";

/**
 * Who may download a stored file. Keys are `jobs/<jobId>/...` (drawings, BOQ) and
 * `presence/<engagementId>/...` (check-in photos).
 *
 * - Job attachments: the owning builder; any contractor team that can see the job (open for bids), has bid
 *   on it, was invited, or is engaged on it.
 * - Presence photos: the builder who owns the job and the team lead of the engagement.
 */
export async function canReadFile(userId: string, key: string): Promise<boolean> {
  const [scope, id] = key.split("/");
  if (!id) return false;
  const user = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!user) return false;

  if (scope === "jobs") {
    const job = await db.job.findUnique({ where: { id }, select: { status: true, invitedTeamId: true, company: { select: { ownerId: true } } } });
    if (!job) return false;
    if (job.company.ownerId === userId) return true;
    if (user.role !== "CONTRACTOR") return false;
    const team = await db.team.findUnique({ where: { leadId: userId }, select: { id: true } });
    if (!team) return false;
    if (["OPEN", "BIDDING"].includes(job.status) && (!job.invitedTeamId || job.invitedTeamId === team.id)) return true;
    const related = await db.job.count({ where: { id, OR: [{ bids: { some: { teamId: team.id } } }, { engagement: { teamId: team.id } }] } });
    return related > 0;
  }

  if (scope === "presence") {
    const eng = await db.engagement.findUnique({
      where: { id },
      select: { team: { select: { leadId: true } }, job: { select: { company: { select: { ownerId: true } } } } },
    });
    if (!eng) return false;
    return eng.team?.leadId === userId || eng.job.company.ownerId === userId;
  }
  return false;
}
