import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getJobBids } from "@/lib/data/bids";

export const dynamic = "force-dynamic";

/** Polled every 15 s by the bids screen. Scoped to the signed-in builder's own jobs. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "BUILDER") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const data = await getJobBids(user.id, (await ctx.params).id);
  if (!data) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
