import "server-only";
import { randomBytes } from "node:crypto";
import { admin } from "@/lib/supabase/admin";
import { CATEGORIES, LANGUAGES } from "@/lib/brief";
import { type Audience, type IgProfile, audience, instagramProfile } from "@/lib/creator/meta";
import { decryptToken, encryptToken } from "@/lib/creator/secure";
import { goneUsernames } from "@/lib/creators";

/*
  Creator accounts (table public.creator_accounts, migration 009). Server only: the service-role client bypasses RLS,
  so every function here is the access check (callers pass the account id from the signed session cookie).
*/

export type CreatorAccount = {
  id: string;
  ig_id: string;
  username: string;
  name: string | null;
  profile_picture_url: string | null;
  followers: number | null;
  media_count: number | null;
  status: "active" | "disconnected";
  show_audience: boolean;
  offers_opt_in: boolean;
  open_to_barter: boolean;
  contact_email: string | null;
  contact_whatsapp: string | null;
  prefs: { content?: string[]; languages?: string[] };
  paused: boolean;
  last_sync_at: string | null;
  connected_at: string;
};

const COLS =
  "id,ig_id,username,name,profile_picture_url,followers,media_count,status,show_audience,offers_opt_in,open_to_barter,contact_email,contact_whatsapp,prefs,paused,last_sync_at,connected_at";

const now = () => new Date().toISOString();

export async function getAccount(id: string): Promise<CreatorAccount | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await admin().from("creator_accounts").select(COLS).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as CreatorAccount | null) ?? null;
}

/** Saves (or refreshes) the account after a successful Instagram login and returns its id. */
export async function saveLogin(p: {
  profile: IgProfile;
  token: string;
  businessId?: string;
  appUserId?: string;
}): Promise<string> {
  const username = p.profile.username.toLowerCase();
  const row = {
    ig_id: p.profile.id,
    username,
    name: p.profile.name ?? null,
    profile_picture_url: p.profile.profile_picture_url ?? null,
    followers: p.profile.followers_count ?? null,
    media_count: p.profile.media_count ?? null,
    business_id: p.businessId ?? null,
    app_user_id: p.appUserId ?? null,
    token_enc: encryptToken(p.token),
    status: "active",
    last_login_at: now(),
    updated_at: now(),
  };
  const { data, error } = await admin().from("creator_accounts").upsert(row, { onConflict: "ig_id" }).select("id").single();
  if (error) throw new Error(error.message);
  // A creator who deleted their data earlier and signs in again is a fresh start.
  await admin().from("creator_deletions").delete().eq("username", username).eq("source", "creator");
  return data.id as string;
}

/** Pulls profile + audience from Instagram again and stores a snapshot. */
export async function syncFromInstagram(id: string, tokenPlain?: string): Promise<{ audience: Audience }> {
  const { data, error } = await admin().from("creator_accounts").select("ig_id,token_enc").eq("id", id).maybeSingle();
  if (error || !data) throw new Error(error?.message ?? "account not found");
  const token = tokenPlain ?? decryptToken(data.token_enc as string);
  if (!token) throw new Error("not connected");
  const prof = await instagramProfile(data.ig_id as string, token);
  const aud = (prof.followers_count ?? 0) >= 100 ? await audience(prof.id, token) : {};
  await admin()
    .from("creator_accounts")
    .update({
      username: prof.username.toLowerCase(),
      name: prof.name ?? null,
      profile_picture_url: prof.profile_picture_url ?? null,
      followers: prof.followers_count ?? null,
      media_count: prof.media_count ?? null,
      last_sync_at: now(),
      updated_at: now(),
    })
    .eq("id", id);
  await admin().from("creator_insights").insert({ account_id: id, followers: prof.followers_count ?? null, audience: aud });
  return { audience: aud };
}

export async function latestAudience(id: string): Promise<{ audience: Audience; taken_at: string } | null> {
  const { data } = await admin()
    .from("creator_insights")
    .select("audience,taken_at")
    .eq("account_id", id)
    .order("taken_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ? { audience: (data.audience ?? {}) as Audience, taken_at: data.taken_at as string } : null;
}

/* ---------------- listing status ---------------- */

export type Listing =
  | { kind: "live" }
  | { kind: "adding" }
  | { kind: "checking" }
  | { kind: "not_listed"; reason: string };

const FIRST_LISTING_RULES =
  "Kindred lists public, India-based creators with 5K to 100K followers and a reel in the last 45 days.";

/** Where the creator stands on Kindred. A creator who is not in the database yet is sent to the "Add a creator"
 *  pipeline (same rules as everyone else). */
export async function listing(username: string, followers: number | null): Promise<Listing> {
  const db = admin();
  const { data: ov } = await db
    .from("creator_overview")
    .select("username,ai_status,activity,in_india,account_type,quality")
    .eq("username", username)
    .maybeSingle();
  if (ov && ov.ai_status === "done" && ov.activity === "active" && ov.in_india !== "no" && ov.quality !== "weak") {
    return { kind: "live" };
  }
  const { data: subs } = await db
    .from("creator_submissions")
    .select("status,reason,created_at")
    .eq("username", username)
    .order("created_at", { ascending: false })
    .limit(1);
  const sub = subs?.[0];
  if (sub && ["queued", "scraping", "profiling"].includes(sub.status as string)) return { kind: "adding" };
  if (sub?.status === "review") return { kind: "checking" };
  if (sub?.status === "rejected") return { kind: "not_listed", reason: (sub.reason as string) || FIRST_LISTING_RULES };
  if (ov) return { kind: "not_listed", reason: FIRST_LISTING_RULES };
  if (followers != null && followers > 100_000) {
    return { kind: "not_listed", reason: "Kindred is built for growing creators, up to 100K followers." };
  }
  if (followers != null && followers < 5_000) {
    return { kind: "not_listed", reason: "Kindred lists creators from 5K followers. Come back when you get there!" };
  }
  // Not in the database yet: add through the same pipeline (no Google user behind this row).
  const { error } = await db.from("creator_submissions").insert({ submitted_by: null, username, source: "creator_login" });
  if (error) console.error("creator_login submission:", error.message);
  return { kind: "adding" };
}

/* ---------------- brand interest (categories only, never brand names) ---------------- */

type AnyResults = {
  version?: number;
  top?: { username: string }[];
  groups?: Record<string, { username: string }[]>;
  creators?: { username: string }[];
};

function usernamesOf(r: AnyResults | null): string[] {
  if (!r) return [];
  if (r.version === 5) return (r.top ?? []).map((c) => c.username);
  if (r.version === 4) return Object.values(r.groups ?? {}).flat().map((c) => c.username);
  return (r.creators ?? []).map((c) => c.username);
}

/** One brand search that showed the creator: only the kind of product and its category, never the brand's name or
 *  the search title (titles can carry the brand's name; brands are told their searches stay private). */
export type InterestSearch = { product: string; category: string; at: string };

/** Brand searches of the last 30 days that showed this creator, counted by the brand's product category, plus the
 *  latest 10 of them (user, 2026-12-12: "kaun-kaun se brand ke search mein tu aaya hai"). */
export async function brandInterest(username: string): Promise<{ total: number; byCategory: [string, number][]; searches: InterestSearch[] }> {
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
  const { data, error } = await admin()
    .from("brand_searches")
    .select("results,brief,created_at")
    .eq("status", "done")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error) throw new Error(error.message);
  const counts = new Map<string, number>();
  const searches: InterestSearch[] = [];
  let total = 0;
  for (const row of data ?? []) {
    if (!usernamesOf(row.results as AnyResults).includes(username)) continue;
    total++;
    const b = (row.brief ?? {}) as { product_info?: { category?: string; product_type?: string }; categories?: string[] };
    const r = (row.results ?? {}) as { product?: { product_type?: string; category?: string } };
    const cat = b.product_info?.category || r.product?.category || b.categories?.[0] || "Other";
    counts.set(cat, (counts.get(cat) ?? 0) + 1);
    const product = (r.product?.product_type || b.product_info?.product_type || "").trim();
    if (searches.length < 10) searches.push({ product: product || cat, category: cat, at: row.created_at as string });
  }
  return { total, byCategory: [...counts.entries()].sort((a, b) => b[1] - a[1]), searches };
}

/* ---------------- what Kindred knows about the creator (its AI profile) ---------------- */

export type CreatorProfile = {
  /** false = Kindred has the creator's numbers but has not read their reels yet (no category, collabs, audience) */
  read: boolean;
  category: string | null;
  secondary_category: string | null;
  niche: string | null;
  what_they_do: string | null;
  languages: string[];
  content_format: string | null;
  audience_gender_est: string | null;
  audience_age_est: string | null;
  brand_collabs: string | null;
  collab_brands: string[];
  median_views: number | null;
  engagement_rate: number | null;
  reels_per_week: number | null;
};

/** The creator's profile as brands see it (creator_overview): the numbers always, the reel-reading part once the AI
 *  has read their reels. null when Kindred has nothing on them yet. */
export async function creatorProfile(username: string): Promise<CreatorProfile | null> {
  const { data } = await admin()
    .from("creator_overview")
    .select("category,secondary_category,niche,niche_status,what_they_do,languages,content_format,audience_gender_est,audience_age_est,brand_collabs,collab_brands,median_views,engagement_rate,reels_per_week,ai_status")
    .eq("username", username)
    .maybeSingle();
  if (!data) return null;
  const d = data as Record<string, unknown>;
  const read = d.ai_status === "done";
  const str = (k: string) => (typeof d[k] === "string" && (d[k] as string).trim() ? (d[k] as string).trim() : null);
  const num = (k: string) => (typeof d[k] === "number" ? (d[k] as number) : null);
  return {
    read,
    category: str("category"),
    secondary_category: str("secondary_category"),
    niche: d.niche_status === "niche" || d.niche_status === "near_niche" ? str("niche") : null,
    what_they_do: str("what_they_do"),
    languages: Array.isArray(d.languages) ? (d.languages as string[]) : [],
    content_format: str("content_format"),
    audience_gender_est: str("audience_gender_est"),
    audience_age_est: str("audience_age_est"),
    brand_collabs: str("brand_collabs"),
    collab_brands: Array.isArray(d.collab_brands) ? (d.collab_brands as string[]).filter(Boolean) : [],
    median_views: num("median_views"),
    engagement_rate: num("engagement_rate"),
    reels_per_week: num("reels_per_week"),
  };
}

/* ---------------- settings ---------------- */

const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

export type Settings = {
  contact_email?: string;
  contact_whatsapp?: string;
  offers_opt_in?: boolean;
  open_to_barter?: boolean;
  show_audience?: boolean;
  paused?: boolean;
  content?: string[];
  languages?: string[];
};

/** Validates and saves the dashboard settings. Throws a readable message on bad input. */
export async function saveSettings(id: string, s: Settings): Promise<void> {
  const patch: Record<string, unknown> = { updated_at: now() };
  if (s.contact_email !== undefined) {
    const e = s.contact_email.trim().toLowerCase();
    if (e && (!EMAIL.test(e) || e.length > 200)) throw new Error("That email doesn't look right.");
    patch.contact_email = e || null;
  }
  if (s.contact_whatsapp !== undefined) {
    const digits = s.contact_whatsapp.replace(/[\s()-]/g, "").replace(/^\+?91/, "");
    if (digits && !/^[6-9]\d{9}$/.test(digits)) throw new Error("Use a 10-digit Indian mobile number for WhatsApp.");
    patch.contact_whatsapp = digits ? `+91${digits}` : null;
  }
  if (typeof s.show_audience === "boolean") patch.show_audience = s.show_audience;
  if (typeof s.open_to_barter === "boolean") patch.open_to_barter = s.open_to_barter;
  if (typeof s.paused === "boolean") patch.paused = s.paused;
  if (typeof s.offers_opt_in === "boolean") {
    patch.offers_opt_in = s.offers_opt_in;
    patch.offers_opt_in_at = s.offers_opt_in ? now() : null;
  }
  if (s.content || s.languages) {
    const cur = await getAccount(id);
    const prefs = { ...(cur?.prefs ?? {}) };
    if (s.content) prefs.content = s.content.filter((c) => (CATEGORIES as readonly string[]).includes(c)).slice(0, 6);
    if (s.languages) prefs.languages = s.languages.filter((l) => LANGUAGES.some((x) => x.id === l)).slice(0, 8);
    patch.prefs = prefs;
  }
  const { error } = await admin().from("creator_accounts").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
}

/* ---------------- delete / disconnect ---------------- */

function code(): string {
  return randomBytes(9).toString("base64url").replace(/[-_]/g, "x");
}

/** The creator's own "Delete my data": removes the account, token, audience and settings, and keeps them off brand
 *  results from now on. Returns the confirmation code. */
export async function deleteByCreator(id: string): Promise<string> {
  const acc = await getAccount(id);
  const c = code();
  await admin().from("creator_deletions").insert({ code: c, username: acc?.username ?? null, source: "creator", done_at: now() });
  const { error } = await admin().from("creator_accounts").delete().eq("id", id);
  if (error) throw new Error(error.message);
  return c;
}

/** Meta's data deletion callback (the person removed Kindred in their Meta settings and asked for deletion). */
export async function deleteByMeta(userId: string): Promise<string> {
  const c = code();
  const match = metaMatch(userId);
  const { data } = match ? await admin().from("creator_accounts").select("id,username").or(match) : { data: null };
  await admin()
    .from("creator_deletions")
    .insert({ code: c, username: data?.[0]?.username ?? null, source: "meta", done_at: now() });
  if (data?.length) await admin().from("creator_accounts").delete().in("id", data.map((r) => r.id));
  return c;
}

/** Which account a Meta callback's user_id names. Meta does not document which id a Unified-login callback carries,
 *  so it is matched against the token's user id and the Instagram account id. Digits only (it goes into a filter). */
function metaMatch(userId: string): string | null {
  return /^\d{1,30}$/.test(userId) ? `app_user_id.eq.${userId},ig_id.eq.${userId}` : null;
}

/** Meta's deauthorize callback: the token no longer works, so it is dropped; settings stay until deletion. */
export async function disconnectByMeta(userId: string): Promise<void> {
  const match = metaMatch(userId);
  if (!match) return;
  await admin().from("creator_accounts").update({ token_enc: null, status: "disconnected", updated_at: now() }).or(match);
}

export async function deletionStatus(c: string): Promise<{ done: boolean; at: string | null } | null> {
  if (!/^[A-Za-z0-9]{6,20}$/.test(c)) return null;
  const { data } = await admin().from("creator_deletions").select("done_at").eq("code", c).maybeSingle();
  return data ? { done: Boolean(data.done_at), at: (data.done_at as string) ?? null } : null;
}

/* ---------------- brand side ---------------- */

export type CreatorExtra = {
  verified: true;
  barter?: boolean;
  audience?: Audience;
  contact?: { email?: string; whatsapp?: string };
};

/** For the brand results page: which shown creators signed in, what they allow brands to see, and who is hidden
 *  (paused, or deleted their data on Kindred). */
export async function brandView(usernames: string[]): Promise<{ extras: Record<string, CreatorExtra>; hidden: Set<string> }> {
  const extras: Record<string, CreatorExtra> = {};
  const hidden = new Set<string>();
  if (!usernames.length) return { extras, hidden };
  const db = admin();
  const [{ data: accs }, { data: dels }, gone] = await Promise.all([
    db.from("creator_accounts").select("id,username,show_audience,open_to_barter,contact_email,contact_whatsapp,paused,status").in("username", usernames),
    db.from("creator_deletions").select("username").eq("source", "creator").in("username", usernames),
    goneUsernames(),
  ]);
  for (const d of dels ?? []) if (d.username) hidden.add(d.username as string);
  for (const u of usernames) if (gone.has(u)) hidden.add(u); // Instagram page no longer opens (creator_gone)
  for (const a of accs ?? []) {
    const u = a.username as string;
    if (a.paused) {
      hidden.add(u);
      continue;
    }
    const x: CreatorExtra = { verified: true, ...(a.open_to_barter ? { barter: true } : {}) };
    if (a.contact_email || a.contact_whatsapp) {
      x.contact = {
        email: (a.contact_email as string) || undefined,
        whatsapp: a.contact_whatsapp ? `https://wa.me/${String(a.contact_whatsapp).replace(/\D/g, "")}` : undefined,
      };
    }
    if (a.show_audience) {
      const la = await latestAudience(a.id as string);
      if (la && Object.keys(la.audience).length) x.audience = la.audience;
    }
    extras[u] = x;
  }
  return { extras, hidden };
}
