import "server-only";
import { admin } from "@/lib/supabase/admin";

/*
  Data for the admin Creators page, built like Kindred Board (kindred_board/server.py, 127.0.0.1:8791; user,
  2026-12-01: "creators mai ... purana local host pe admin dashboard tha uske jaisa karde"): one row per creator with
  metrics + profile + index categories + the flat AI fields, and the full record (all posts + reel notes) for the drawer.
  Accounts the AI found are not creators (status stopped_non_creator) are hidden, as on the board.
  Callers must have passed requireAdmin() / adminApi(): this reads with the secret key.
  Reel covers and videos live only on the Mac (instagram-scraper/media), so the website shows no reel media.
*/

const AI_LIST =
  "username,status,category,secondary_category,creator_gender,languages,main_language,niche,niche_status,creator_role," +
  "show_as_expert,brand_collabs,collab_brands,needs_review,flags,stop_reason";
const AI_FULL =
  "username,status,account_type,category,secondary_category,content_mix,format_mix,creator_gender,languages,main_language," +
  "niche,niche_status,creator_role,secondary_role,show_as_expert,credentials,audience_stated,audience_gender_est," +
  "audience_age_est,content_made_for,products_for,brand_collabs,collab_brands,sells_own_products,offers_services," +
  "what_they_do,summary,journeys,quality,in_india,needs_review,flags,reels_noted,reels_total,stopped_early,stop_reason," +
  "prompt_version,cost,error,updated_at";
const POSTS =
  "shortcode,kind,in_reels_tab,in_grid,is_pinned,reel_rank,taken_at,views,likes,likes_hidden,comments,caption,coauthors," +
  "music_title,music_artist,is_original_audio,location_name,duration_s";

export type BoardAI = {
  status: string | null;
  category: string | null;
  secondary_category: string | null;
  creator_gender: string | null;
  languages: Record<string, number> | null;
  main_language: string | null;
  niche: string | null;
  niche_status: string | null;
  creator_role: string | null;
  show_as_expert: boolean | null;
  brand_collabs: string | null;
  collab_brands: string[] | null;
  needs_review: boolean | null;
  flags: string[] | null;
  stop_reason: string | null;
};

export type BoardRow = {
  username: string;
  photo: string | null;
  bio: string | null;
  is_verified: boolean | null;
  categories: string[];
  followers: number | null;
  reels_count: number | null;
  fewer_than_12: boolean | null;
  median_views: number | null;
  reach_ratio: number | null;
  engagement_rate: number | null;
  engagement_estimated: boolean | null;
  likes_hidden_share: number | null;
  comment_rate: number | null;
  reels_per_week: number | null;
  days_since_last_reel: number | null;
  last_reel_at: string | null;
  activity: string | null;
  content_format: string | null;
  collab_share: number | null;
  viral_reels: number | null;
  calc_at: string | null;
  ai: BoardAI | null;
};

type Rec = Record<string, unknown>;

/** Every row of a table (PostgREST returns at most 1000 rows per request). */
async function all(table: string, select: string): Promise<Rec[]> {
  const out: Rec[] = [];
  for (let from = 0; from < 100_000; from += 1000) {
    const { data, error } = await admin().from(table).select(select).range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...((data ?? []) as unknown as Rec[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/** Signed links (1 hour) to the profile photos in the private bucket; creators without a photo get null. */
async function photos(usernames: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let i = 0; i < usernames.length; i += 1000) {
    const batch = usernames.slice(i, i + 1000);
    const { data } = await admin().storage.from("creator-photos").createSignedUrls(batch.map((u) => `${u}.jpg`), 3600);
    (data ?? []).forEach((d, j) => {
      if (d.signedUrl && !d.error) out.set(batch[j], d.signedUrl);
    });
  }
  return out;
}

export async function loadBoard(): Promise<{ rows: BoardRow[]; hidden: number }> {
  const [metrics, profiles, groups, cats, ai] = await Promise.all([
    all(
      "creator_metrics",
      "username,calc_at,followers,reels_count,fewer_than_12,activity,last_reel_at,days_since_last_reel,median_views,reach_ratio," +
        "engagement_rate,engagement_estimated,comment_rate,likes_hidden_share,reels_per_week,viral_reels,collab_share,content_format",
    ),
    all("scrape_profiles", "username,bio,is_verified"),
    all("index_category_groups", "category,group_name"),
    all("index_creator_categories", "username,category"),
    all("creator_ai", AI_LIST),
  ]);
  const prof = new Map(profiles.map((p) => [p.username as string, p]));
  const group = new Map(groups.map((g) => [g.category as string, g.group_name as string]));
  const catsOf = new Map<string, string[]>();
  for (const c of cats) {
    const g = group.get(c.category as string);
    if (!g) continue;
    const list = catsOf.get(c.username as string) ?? [];
    if (!list.includes(g)) list.push(g);
    catsOf.set(c.username as string, list);
  }
  const aiOf = new Map(ai.map((a) => [a.username as string, a]));
  const hidden = new Set(ai.filter((a) => a.status === "stopped_non_creator").map((a) => a.username as string));
  const keep = metrics.filter((m) => !hidden.has(m.username as string));
  const pics = await photos(keep.map((m) => m.username as string));

  const rows = keep.map((m) => {
    const u = m.username as string;
    const p = prof.get(u) ?? {};
    const a = aiOf.get(u);
    return {
      ...(m as unknown as Omit<BoardRow, "photo" | "bio" | "is_verified" | "categories" | "ai">),
      username: u,
      photo: pics.get(u) ?? null,
      bio: (p.bio as string) ?? null,
      is_verified: (p.is_verified as boolean) ?? null,
      categories: (catsOf.get(u) ?? []).sort(),
      ai: a ? ({ ...a, username: undefined } as unknown as BoardAI) : null,
    } as BoardRow;
  });
  rows.sort((a, b) => a.username.localeCompare(b.username));
  return { rows, hidden: hidden.size };
}

export type CreatorFull = {
  profile: Rec;
  metrics: Rec | null;
  ai: Rec | null;
  posts: Rec[];
  notes: Record<string, { reel: string; note: Rec; trimmed_to_s: number | null }>;
  photo: string | null;
};

/** One creator for the drawer / page: profile, all metrics, the full AI profile, every scraped post and its AI note. */
export async function loadCreatorFull(username: string): Promise<CreatorFull | null> {
  if (!/^[a-z0-9._]{1,30}$/.test(username)) return null;
  const db = admin();
  const [p, m, a, posts, notes, pic] = await Promise.all([
    db.from("scrape_profiles").select("username,followers,following,total_posts,total_posts_text,bio,bio_links,is_verified,is_private,scraped_at,last_post_at").eq("username", username).maybeSingle(),
    db.from("creator_metrics").select("*").eq("username", username).maybeSingle(),
    db.from("creator_ai").select(AI_FULL).eq("username", username).maybeSingle(),
    db.from("scrape_reels").select(POSTS).eq("username", username).limit(200),
    db.from("reel_ai").select("shortcode,reel,note,trimmed_to_s").eq("username", username).limit(200),
    db.storage.from("creator-photos").createSignedUrl(`${username}.jpg`, 3600),
  ]);
  if (p.error) throw new Error(p.error.message);
  if (!p.data) return null;
  const byCode: CreatorFull["notes"] = {};
  for (const n of (notes.data ?? []) as Rec[]) {
    byCode[n.shortcode as string] = { reel: n.reel as string, note: (n.note ?? {}) as Rec, trimmed_to_s: (n.trimmed_to_s as number) ?? null };
  }
  return {
    profile: p.data as Rec,
    metrics: (m.data as Rec | null) ?? null,
    ai: (a.data as unknown as Rec | null) ?? null,
    posts: (posts.data ?? []) as unknown as Rec[],
    notes: byCode,
    photo: pic.data?.signedUrl ?? null,
  };
}

/** The board as CSV (same columns as the table), for the Export button. */
export function boardCsv(rows: BoardRow[]): string {
  const cols: [string, (r: BoardRow) => unknown][] = [
    ["username", (r) => r.username],
    ["categories", (r) => r.categories.join("; ")],
    ["followers", (r) => r.followers],
    ["reels", (r) => r.reels_count],
    ["median_views", (r) => r.median_views],
    ["reach_ratio", (r) => r.reach_ratio],
    ["engagement_rate", (r) => r.engagement_rate],
    ["engagement_estimated", (r) => r.engagement_estimated],
    ["comment_rate", (r) => r.comment_rate],
    ["reels_per_week", (r) => r.reels_per_week],
    ["days_since_last_reel", (r) => r.days_since_last_reel],
    ["activity", (r) => r.activity],
    ["content_format", (r) => r.content_format],
    ["ai_status", (r) => r.ai?.status],
    ["ai_category", (r) => r.ai?.category],
    ["ai_secondary_category", (r) => r.ai?.secondary_category],
    ["gender", (r) => r.ai?.creator_gender],
    ["main_language", (r) => r.ai?.main_language],
    ["niche_status", (r) => r.ai?.niche_status],
    ["niche", (r) => r.ai?.niche],
    ["role", (r) => r.ai?.creator_role],
    ["brand_collabs", (r) => r.ai?.brand_collabs],
    ["collab_brands", (r) => (r.ai?.collab_brands ?? []).join("; ")],
    ["needs_review", (r) => r.ai?.needs_review],
    ["collab_share", (r) => r.collab_share],
    ["viral_reels", (r) => r.viral_reels],
  ];
  const cell = (v: unknown) => {
    if (v == null) return "";
    let s = String(v);
    // no spreadsheet formulas from data (CSV injection)
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.map((c) => c[0]).join(","), ...rows.map((r) => cols.map(([, f]) => cell(f(r))).join(","))].join("\n");
}
