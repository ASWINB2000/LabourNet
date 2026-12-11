import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canReadFile } from "@/lib/data/access";
import { getStorage } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** Authenticated file download: only people related to the job (see lib/data/access.ts) can read a file. */
export async function GET(_req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const key = (await ctx.params).key.map(decodeURIComponent).join("/");
  if (key.includes("..") || !(await canReadFile(user.id, key))) return new NextResponse("Not found", { status: 404 });
  const file = await getStorage().get(key);
  if (!file) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `inline; filename="${key.split("/").pop()}"`,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
