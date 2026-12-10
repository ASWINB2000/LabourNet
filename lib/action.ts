import "server-only";
import { ZodError } from "zod";
import { AuthError } from "@/lib/auth/session";
import { UserError } from "@/lib/errors";

export { UserError };

/** What every server action returns: never throws to the client, never leaks internals. */
export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

export const ok = <T>(data?: T): ActionResult<T> => ({ ok: true, data: data as T });
export const fail = (error: string): ActionResult<never> => ({ ok: false, error });

export async function run<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof UserError || e instanceof AuthError) return fail(e.message);
    if (e instanceof ZodError) return fail(e.issues[0]?.message ?? "Please check the details and try again.");
    // Next's redirect()/notFound() signal through exceptions; let them through.
    if (e && typeof e === "object" && "digest" in e) throw e;
    console.error("[action] unexpected error:", e instanceof Error ? e.message : "unknown");
    return fail("Something went wrong. Please try again.");
  }
}
