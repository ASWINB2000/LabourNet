"use server";

import { ok, run, type ActionResult } from "@/lib/action";
import { getCurrentUser } from "@/lib/auth/session";
import { markAllRead } from "@/lib/data/notifications";

export async function markNotificationsReadAction(): Promise<ActionResult> {
  return run(async () => {
    const user = await getCurrentUser();
    if (user) await markAllRead(user.id);
    return ok();
  });
}
