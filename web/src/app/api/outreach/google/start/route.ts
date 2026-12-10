import { NextResponse, type NextRequest } from "next/server";
import { currentBrand, safeNext } from "@/lib/auth";
import { authUrl } from "@/lib/outreach/gmail";
import { GMAIL_STATE_COOKIE, gmailConfigured, newState } from "@/lib/outreach/secure";
import { publicOrigin } from "@/lib/origin";

/** GET /api/outreach/google/start?next=/results/<id>/contact: sends the signed-in brand to Google to allow
 *  "send email as me" (gmail.send). Comes back to /api/outreach/google/callback. */
export async function GET(req: NextRequest) {
  const origin = publicOrigin(req);
  const next = safeNext(req.nextUrl.searchParams.get("next"), "/dashboard");
  const brand = await currentBrand();
  if (!brand) return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(next)}`, origin));
  if (!gmailConfigured()) return NextResponse.redirect(new URL(`${next}${next.includes("?") ? "&" : "?"}gmail=setup`, origin));
  const state = newState();
  const res = NextResponse.redirect(authUrl(origin, state, brand.email || undefined));
  // Lax: the browser must send it back on the top-level redirect from accounts.google.com.
  res.cookies.set(GMAIL_STATE_COOKIE, `${state}.${Buffer.from(next).toString("base64url")}`, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
