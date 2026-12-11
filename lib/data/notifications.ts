import "server-only";
import { db } from "@/lib/db";
import { timeAgo } from "@/lib/job-utils";
import type { NotificationView } from "@/lib/types";
import type { Client } from "./mappers";

export type NotificationType =
  | "BID_RECEIVED"
  | "BID_ACCEPTED"
  | "BID_REJECTED"
  | "CREW_CHECKED_IN"
  | "JOB_INVITED"
  | "JOB_COMPLETED"
  | "SPOT_CHECK"
  | "NO_SHOW"
  | "APPROVAL_NEEDED"
  | "CHECK_REJECTED"
  | "DAY_FLAGGED";

export async function notify(
  client: Client,
  n: { userId: string; type: NotificationType; title: string; body: string; href?: string },
) {
  await client.notification.create({ data: { userId: n.userId, type: n.type, title: n.title, body: n.body, href: n.href } });
}

export const unreadCount = (userId: string) => db.notification.count({ where: { userId, readAt: null } });

export async function listNotifications(userId: string, limit = 50): Promise<NotificationView[]> {
  const rows = await db.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: limit });
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    title: r.title,
    body: r.body,
    href: r.href,
    read: !!r.readAt,
    createdAt: r.createdAt.toISOString(),
    ago: timeAgo(r.createdAt),
  }));
}

export async function markAllRead(userId: string) {
  await db.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
}
