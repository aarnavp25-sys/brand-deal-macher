import { NextResponse, type NextRequest } from "next/server";
import { sendDue, siteUrl } from "@/lib/outreach";
import { cronAllowed } from "@/lib/outreach/secure";
import { publicOrigin } from "@/lib/origin";

export const maxDuration = 60;

/**
 * GET /api/outreach/cron (Vercel Cron, once a day; web/vercel.json): sends queued emails the brands' pages did not
 * finish (closed tab, daily limit) and the follow-ups that are due. Only Vercel (Authorization: Bearer CRON_SECRET).
 */
export async function GET(req: NextRequest) {
  if (!cronAllowed(req.headers.get("authorization"))) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const out = await sendDue({ site: siteUrl(publicOrigin(req)), deadline: Date.now() + 50_000, max: 40, followups: true });
  console.log("outreach cron:", JSON.stringify(out));
  return NextResponse.json(out, { headers: { "Cache-Control": "no-store" } });
}
