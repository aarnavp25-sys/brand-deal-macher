import "server-only";
import { createHmac } from "node:crypto";

/*
  Meta's "Instagram API with Unified login" (read 2026-12-04, Graph API v27.0):
    login     https://www.facebook.com/dialog/oauth?client_id=<Meta app id>&config_id=<configuration id>&redirect_uri=..
              &response_type=code&override_default_response_type=true&state=..
    exchange  GET graph.facebook.com/v27.0/oauth/access_token (Meta app id + secret, from the server only). With a
              system-user configuration the token belongs to the creator's business portfolio and does not expire.
    /me?fields=id,client_business_id                     the creator's portfolio. With the system-user token /me gives
                                                         NO id (seen on the live login 2026-12-04), so the user id comes
    /debug_token?input_token=..  (app token)              from debug_token (data.user_id = the system user)
    /me/assigned_instagram_accounts?fields=id,username   the Instagram professional account(s) the creator shared
    /<ig id>?fields=...                                   profile (host graph.facebook.com for Unified login)
    /<ig id>/insights?metric=follower_demographics&period=lifetime&timeframe=last_30_days&breakdown=age&metric_type=total_value
              top 45 values per breakdown; nothing under 100 followers.
  Every call sends appsecret_proof (HMAC-SHA256 of the token with the app secret).
*/

const VERSION = "v27.0";
const GRAPH = `https://graph.facebook.com/${VERSION}`;

export class MetaError extends Error {
  constructor(message: string, public code?: number) {
    super(message);
  }
}

export function redirectUri(origin: string): string {
  return process.env.META_REDIRECT_URI || `${origin}/api/creator/instagram/callback`;
}

export function loginUrl(origin: string, state: string): string {
  const q = new URLSearchParams({
    client_id: process.env.META_APP_ID ?? "",
    config_id: process.env.META_LOGIN_CONFIG_ID ?? "",
    redirect_uri: redirectUri(origin),
    response_type: "code",
    override_default_response_type: "true",
    state,
  });
  // The same address as the Login URL the App Dashboard generates (tested by the user on 2026-12-04).
  return `https://www.facebook.com/dialog/oauth?${q}`;
}

function proof(token: string): string {
  return createHmac("sha256", process.env.META_APP_SECRET ?? "").update(token).digest("hex");
}

async function get<T>(path: string, params: Record<string, string>, token?: string): Promise<T> {
  const q = new URLSearchParams(params);
  if (token) {
    q.set("access_token", token);
    q.set("appsecret_proof", proof(token));
  }
  const r = await fetch(`${GRAPH}/${path}?${q}`, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  const j = (await r.json().catch(() => ({}))) as { error?: { message?: string; code?: number } } & T;
  if (!r.ok || j.error) throw new MetaError(j.error?.message ?? `Meta answered ${r.status}`, j.error?.code);
  return j;
}

export async function exchangeCode(code: string, origin: string): Promise<string> {
  const j = await get<{ access_token?: string }>("oauth/access_token", {
    client_id: process.env.META_APP_ID ?? "",
    client_secret: process.env.META_APP_SECRET ?? "",
    redirect_uri: redirectUri(origin),
    code,
  });
  if (!j.access_token) throw new MetaError("Meta returned no access token");
  return j.access_token;
}

export async function whoAmI(token: string): Promise<{ id?: string; client_business_id?: string }> {
  return get("me", { fields: "id,client_business_id" }, token);
}

/** The user id the token belongs to (Meta's debug_token, asked with the app token from the server only). */
export async function tokenUserId(token: string): Promise<string | undefined> {
  const j = await get<{ data?: { user_id?: string } }>("debug_token", {
    input_token: token,
    access_token: `${process.env.META_APP_ID ?? ""}|${process.env.META_APP_SECRET ?? ""}`,
  });
  return j.data?.user_id;
}

export async function sharedInstagramAccounts(token: string): Promise<{ id: string; username: string }[]> {
  const j = await get<{ data?: { id: string; username: string }[] }>("me/assigned_instagram_accounts", { fields: "id,username" }, token);
  return j.data ?? [];
}

export type IgProfile = {
  id: string;
  username: string;
  name?: string;
  profile_picture_url?: string;
  followers_count?: number;
  media_count?: number;
};

export async function instagramProfile(igId: string, token: string): Promise<IgProfile> {
  return get(igId, { fields: "id,username,name,profile_picture_url,followers_count,media_count" }, token);
}

import type { Audience } from "@/lib/creator/types";
export type { Audience };

type InsightsAnswer = {
  data?: { total_value?: { breakdowns?: { results?: { dimension_values?: string[]; value?: number }[] }[] } }[];
};

/** Follower age, gender, city and country (last 30 days). Empty parts when Meta has nothing (e.g. < 100 followers). */
export async function audience(igId: string, token: string): Promise<Audience> {
  const out: Audience = {};
  for (const b of ["age", "gender", "city", "country"] as const) {
    try {
      const j = await get<InsightsAnswer>(`${igId}/insights`, {
        metric: "follower_demographics",
        period: "lifetime",
        timeframe: "last_30_days",
        breakdown: b,
        metric_type: "total_value",
      }, token);
      const rows = j.data?.[0]?.total_value?.breakdowns?.[0]?.results ?? [];
      const pairs = rows
        .map((r) => [String(r.dimension_values?.[r.dimension_values.length - 1] ?? ""), Number(r.value ?? 0)] as [string, number])
        .filter(([k, v]) => k && v > 0)
        .sort((x, y) => y[1] - x[1]);
      if (pairs.length) out[b] = pairs;
    } catch (e) {
      // One missing breakdown must not fail the sign-in; the rest is still useful.
      console.error(`follower_demographics ${b}:`, (e as Error).message);
    }
  }
  return out;
}
