import { NextResponse, type NextRequest } from "next/server";
import { optOut } from "@/lib/outreach";
import { readOptoutToken } from "@/lib/outreach/secure";
import { publicOrigin } from "@/lib/origin";

/**
 * POST /api/outreach/optout?t=<token>: "no more brand offers by email". Used by the button on /optout and by mail
 * apps' one-click unsubscribe (RFC 8058: List-Unsubscribe-Post), which post without an Origin header, so proxy.ts lets
 * this path through; the signed token is the check. GET (an old mail app opening the link) shows the /optout page.
 */
export async function POST(req: NextRequest) {
  const email = readOptoutToken(req.nextUrl.searchParams.get("t"));
  if (!email) return NextResponse.json({ error: "This link is not valid." }, { status: 400 });
  try {
    await optOut(email);
  } catch (e) {
    console.error("optout:", e);
    return NextResponse.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

export async function GET(req: NextRequest) {
  return NextResponse.redirect(new URL(`/optout?t=${encodeURIComponent(req.nextUrl.searchParams.get("t") ?? "")}`, publicOrigin(req)));
}
