import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { unreadCount } from "@/lib/data/notifications";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ count: await unreadCount(user.id) }, { headers: { "Cache-Control": "no-store" } });
}
