"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ok, run, type ActionResult } from "@/lib/action";
import { assertRole } from "@/lib/auth/session";
import { addJobAttachments, completeJob, createJob, rebookTeam } from "@/lib/data/jobs";
import { UserError } from "@/lib/errors";
import { getStorage, saveUpload, type SavedFile } from "@/lib/storage";
import { checkUpload } from "@/lib/storage/validate";
import { jobInputSchema } from "@/lib/validation";

const MAX_FILES = 4;

/** FormData: `payload` (JSON, see jobInputSchema) plus up to 4 `files`. */
export async function postJobAction(formData: FormData): Promise<ActionResult<{ jobId: string }>> {
  return run(async () => {
    const user = await assertRole("BUILDER");
    const payload = z.string().parse(formData.get("payload"));
    const input = jobInputSchema.parse(JSON.parse(payload));
    const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    if (files.length > MAX_FILES) throw new UserError(`Attach at most ${MAX_FILES} files.`);
    // Reject bad files before anything is created.
    for (const f of files) {
      const c = checkUpload({ name: f.name, size: f.size, bytes: new Uint8Array(await f.slice(0, 16).arrayBuffer()) });
      if (!c.ok) throw new UserError(c.error);
    }
    const { jobId } = await createJob(user.id, input);
    const saved: SavedFile[] = [];
    try {
      for (const f of files) saved.push(await saveUpload(`jobs/${jobId}`, f));
      if (saved.length) await addJobAttachments(user.id, jobId, saved);
    } catch (e) {
      await Promise.all(saved.map((s) => getStorage().delete(s.key).catch(() => {})));
      // The job exists; tell the builder the files did not make it rather than losing the post.
      if (e instanceof UserError) throw new UserError(`Job posted, but ${e.message} Add the file again from the job page.`);
      throw e;
    }
    revalidatePath("/b", "layout");
    return ok({ jobId });
  });
}

export async function completeJobAction(jobId: string): Promise<ActionResult> {
  return run(async () => {
    const user = await assertRole("BUILDER");
    await completeJob(user.id, z.string().min(1).parse(jobId));
    revalidatePath("/b", "layout");
    revalidatePath("/c", "layout");
    return ok();
  });
}

export async function rebookTeamAction(jobId: string): Promise<ActionResult<{ jobId: string; teamName: string }>> {
  return run(async () => {
    const user = await assertRole("BUILDER");
    const res = await rebookTeam(user.id, z.string().min(1).parse(jobId));
    revalidatePath("/b", "layout");
    return ok(res);
  });
}
