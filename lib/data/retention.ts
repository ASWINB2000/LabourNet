import "server-only";
import { db } from "@/lib/db";
import { getStorage } from "@/lib/storage";

export const PHOTO_RETENTION_DAYS = 30;

/**
 * Deletes check-in photos older than 30 days: the stored file goes first, then `photoUrl` is nulled on every
 * row that pointed at it (older group photos were shared by several rows). Newer photos are untouched.
 */
export async function deleteExpiredPhotos(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - PHOTO_RETENTION_DAYS * 86_400_000);
  const old = await db.presenceCheck.findMany({ where: { photoUrl: { not: null }, at: { lt: cutoff } }, select: { photoUrl: true }, distinct: ["photoUrl"] });
  let n = 0;
  for (const { photoUrl } of old) {
    if (!photoUrl) continue;
    // Keep the key if a newer row still uses the same file.
    const stillUsed = await db.presenceCheck.count({ where: { photoUrl, at: { gte: cutoff } } });
    if (stillUsed > 0) continue;
    await getStorage().delete(photoUrl).catch(() => {});
    const res = await db.presenceCheck.updateMany({ where: { photoUrl }, data: { photoUrl: null } });
    n += res.count;
  }
  return n;
}
