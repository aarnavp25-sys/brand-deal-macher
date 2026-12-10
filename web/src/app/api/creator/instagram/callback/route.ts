import { NextResponse, type NextRequest } from "next/server";
import { MetaError, exchangeCode, instagramProfile, sharedInstagramAccounts, tokenUserId, whoAmI } from "@/lib/creator/meta";
import { saveLogin, syncFromInstagram } from "@/lib/creator/accounts";
import { CREATOR_COOKIE, STATE_COOKIE, creatorConfigured, makeCreatorSession, sameState } from "@/lib/creator/secure";
import { publicOrigin } from "@/lib/origin";

// The code exchange and the first Instagram sync make several calls to Meta.
export const maxDuration = 30;

/**
 * GET /api/creator/instagram/callback?code=..&state=..  (Meta sends the creator here after "Save").
 * Checks state against the cookie, exchanges the code for the creator's token on the server, finds the Instagram
 * account they shared, stores it (token encrypted) and signs them in. Errors go back to /creators?error=...
 */
export async function GET(req: NextRequest) {
  const origin = publicOrigin(req);
  const sp = req.nextUrl.searchParams;
  const back = (error: string) => {
    const r = NextResponse.redirect(new URL(`/creators?error=${error}`, origin));
    r.cookies.delete(STATE_COOKIE);
    return r;
  };
  if (!creatorConfigured()) return back("setup");
  if (sp.get("error")) return back("cancelled");
  if (!sameState(sp.get("state"), req.cookies.get(STATE_COOKIE)?.value)) return back("expired");
  const code = sp.get("code");
  if (!code || code.length > 2000) return back("expired");

  try {
    const token = await exchangeCode(code, origin);
    const me = await whoAmI(token);
    const accounts = await sharedInstagramAccounts(token);
    if (!accounts.length) return back("no_account");
    const profile = await instagramProfile(accounts[0].id, token);
    // Meta's deletion/deauthorize callbacks name the person by user id; /me gives none for a system-user token.
    const appUserId = me.id ?? (await tokenUserId(token).catch(() => undefined));
    const id = await saveLogin({ profile, token, businessId: me.client_business_id, appUserId });
    try {
      await syncFromInstagram(id, token);
    } catch (e) {
      console.error("first Instagram sync:", (e as Error).message); // the dashboard can retry later
    }
    const s = makeCreatorSession(id);
    const r = NextResponse.redirect(new URL("/creator?welcome=1", origin));
    r.cookies.delete(STATE_COOKIE);
    r.cookies.set(CREATOR_COOKIE, s.token, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: s.maxAge });
    return r;
  } catch (e) {
    console.error("Instagram login:", e instanceof MetaError ? `${e.code} ${e.message}` : e);
    return back("meta");
  }
}
