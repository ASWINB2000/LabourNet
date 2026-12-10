import { Suspense } from "react";
import { requireBuilder } from "@/lib/auth/guards";
import { istDay } from "@/lib/dates";
import { PostJobFlow } from "./post-flow";

export const metadata = { title: "Post a job" };

export default async function PostJobPage() {
  const { company } = await requireBuilder();
  return (
    <Suspense fallback={null}>
      <PostJobFlow sites={company.sites} today={istDay()} />
    </Suspense>
  );
}
