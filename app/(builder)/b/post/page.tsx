import { Suspense } from "react";
import { PostJobFlow } from "./post-flow";

export const metadata = { title: "Post a job" };

export default function PostJobPage() {
  return (
    <Suspense fallback={null}>
      <PostJobFlow />
    </Suspense>
  );
}
