import { NextResponse, type NextRequest } from "next/server";
import { loginUrl } from "@/lib/creator/meta";
import { STATE_COOKIE, creatorConfigured, newState } from "@/lib/creator/secure";
import { publicOrigin } from "@/lib/origin";

/** GET /api/creator/instagram/start: sends the creator to Meta's Instagram login (Unified login configuration). */
export async function GET(req: NextRequest) {
  const origin = publicOrigin(req);
  if (!creatorConfigured()) return NextResponse.redirect(new URL("/creators?error=setup", origin));
  const state = newState();
  const res = NextResponse.redirect(loginUrl(origin, state));
  // Lax, not Strict: the browser must send it back on the top-level redirect from facebook.com.
  res.cookies.set(STATE_COOKIE, state, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
