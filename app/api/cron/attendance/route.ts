import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runAttendanceCron } from "@/lib/data/attendance";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorised(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  const a = Buffer.from(given);
  const b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Time-driven attendance work, called every 5 minutes by Vercel Cron (vercel.json) or any scheduler:
 * opens spot-check windows and notifies the team lead, raises no-show alerts, auto-confirms days nobody
 * acted on within 24 h, and deletes check-in photos older than 30 days. Requires `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET) return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  if (!authorised(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const result = await runAttendanceCron();
  return NextResponse.json({ ok: true, ...result });
}

export const POST = GET;
