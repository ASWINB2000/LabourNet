"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ok, run, type ActionResult } from "@/lib/action";
import { assertRole } from "@/lib/auth/session";
import { addWorker, removeWorker, setWorkerAvailable } from "@/lib/data/teams";
import { workerInputSchema, type WorkerInput } from "@/lib/validation";

export async function addWorkerAction(input: WorkerInput): Promise<ActionResult> {
  return run(async () => {
    const user = await assertRole("CONTRACTOR");
    await addWorker(user.id, workerInputSchema.parse(input));
    revalidatePath("/c/team");
    return ok();
  });
}

export async function setAvailabilityAction(workerId: string, available: boolean): Promise<ActionResult> {
  return run(async () => {
    const user = await assertRole("CONTRACTOR");
    await setWorkerAvailable(user.id, z.string().min(1).parse(workerId), z.boolean().parse(available));
    revalidatePath("/c/team");
    return ok();
  });
}

export async function removeWorkerAction(workerId: string): Promise<ActionResult> {
  return run(async () => {
    const user = await assertRole("CONTRACTOR");
    await removeWorker(user.id, z.string().min(1).parse(workerId));
    revalidatePath("/c/team");
    return ok();
  });
}
