import { NextResponse, type NextRequest } from "next/server";
import { currentBrand, safeNext } from "@/lib/auth";
import { GmailError, SEND_SCOPE, exchangeCode } from "@/lib/outreach/gmail";
import { saveGmail } from "@/lib/outreach";
import { GMAIL_STATE_COOKIE, gmailConfigured, sameState } from "@/lib/outreach/secure";
import { publicOrigin } from "@/lib/origin";

export const maxDuration = 30;

/**
 * GET /api/outreach/google/callback?code=..&state=..  Google sends the brand back here. Checks state against the
 * cookie, exchanges the code on the server, checks that "send email" was really allowed (Google lets people untick
 * it), stores the refresh token encrypted, and returns to the page the brand came from with ?gmail=<result>.
 */
export async function GET(req: NextRequest) {
  const origin = publicOrigin(req);
  const sp = req.nextUrl.searchParams;
  const raw = req.cookies.get(GMAIL_STATE_COOKIE)?.value ?? "";
  const [state, nextEnc] = raw.split(".");
  let next = "/dashboard";
  try {
    next = safeNext(nextEnc ? Buffer.from(nextEnc, "base64url").toString() : null, "/dashboard");
  } catch {}
  const back = (result: string) => {
    const r = NextResponse.redirect(new URL(`${next}${next.includes("?") ? "&" : "?"}gmail=${result}`, origin));
    r.cookies.delete(GMAIL_STATE_COOKIE);
    return r;
  };
  const brand = await currentBrand();
  if (!brand) return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(next)}`, origin));
  if (!gmailConfigured()) return back("setup");
  if (sp.get("error")) return back("cancelled");
  if (!sameState(sp.get("state"), state)) return back("expired");
  const code = sp.get("code");
  if (!code || code.length > 2000) return back("expired");
  try {
    const g = await exchangeCode(code, origin);
    if (!g.scopes.includes(SEND_SCOPE)) return back("no_send");
    await saveGmail(brand.id, g.email, g.refresh);
    return back("connected");
  } catch (e) {
    console.error("Gmail connect:", e instanceof GmailError ? `${e.kind} ${e.message}` : e);
    return back("failed");
  }
}
