import "server-only";
import { admin } from "@/lib/supabase/admin";
import { llmEnabled, spentTotal, totalCap } from "@/lib/llm";
import { type Results, resultCount } from "@/lib/searches";

/*
  Read-only queries for the admin dashboard. Every caller must have passed requireAdmin() / adminApi() first:
  the secret-key client here bypasses RLS and reads every brand's data.
*/

const TEST_DOMAIN = "@kindred-test.example.com"; // test brands made by web/db/test_login.py
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string) => UUID.test(s);

/** Start of today in India, as ISO. */
export function istDayStart(): string {
  const ist = new Date(Date.now() + 5.5 * 3600_000);
  ist.setUTCHours(0, 0, 0, 0);
  return new Date(ist.getTime() - 5.5 * 3600_000).toISOString();
}

/* ---------------- credits ---------------- */

export type OpenRouter =
  | {
      ok: true;
      bought: number;
      used: number;
      left: number;
      key: { daily: number; weekly: number; monthly: number; total: number };
      budget: { limit: number; spent: number; left: number; resetsAt: string | null; interval: string } | null;
    }
  | { ok: false; error: string };

/** The OpenRouter account balance (all keys) and this key's usage + the workspace daily budget. Free GET calls. */
export async function openRouter(): Promise<OpenRouter> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return { ok: false, error: "OPENROUTER_API_KEY is not set on this server" };
  try {
    const h = { Authorization: `Bearer ${key}` };
    const [c, k] = await Promise.all([
      fetch("https://openrouter.ai/api/v1/credits", { headers: h, cache: "no-store", signal: AbortSignal.timeout(10_000) }),
      fetch("https://openrouter.ai/api/v1/key", { headers: h, cache: "no-store", signal: AbortSignal.timeout(10_000) }),
    ]);
    if (!c.ok) return { ok: false, error: `OpenRouter credits: HTTP ${c.status}` };
    const cd = ((await c.json()) as { data?: { total_credits?: number; total_usage?: number } }).data ?? {};
    const kd = k.ok ? (((await k.json()) as { data?: Record<string, unknown> }).data ?? {}) : {};
    const b = (kd.effective_budget ?? null) as { limit_usd?: number; spend_usd?: number; remaining_usd?: number; resets_at?: string; reset_interval?: string } | null;
    const bought = Number(cd.total_credits ?? 0);
    const used = Number(cd.total_usage ?? 0);
    return {
      ok: true,
      bought,
      used,
      left: bought - used,
      key: {
        daily: Number(kd.usage_daily ?? 0),
        weekly: Number(kd.usage_weekly ?? 0),
        monthly: Number(kd.usage_monthly ?? 0),
        total: Number(kd.usage ?? 0),
      },
      budget: b
        ? {
            limit: Number(b.limit_usd ?? 0),
            spent: Number(b.spend_usd ?? 0),
            left: Number(b.remaining_usd ?? 0),
            resetsAt: b.resets_at ?? null,
            interval: b.reset_interval ?? "",
          }
        : null,
    };
  } catch (e) {
    return { ok: false, error: `OpenRouter not reachable: ${(e as Error).message}` };
  }
}

export type SiteAI = {
  enabled: boolean;
  cap: number;
  spent: number;
  today: number;
  calls: number;
  failed: number;
  byKind: { kind: string; calls: number; cost: number }[];
};

/** The website's own AI (brand chat + creator review), against the LLM_TOTAL_CAP_USD cap. */
export async function siteAI(): Promise<SiteAI> {
  const { data, error } = await admin().from("llm_calls").select("kind,ok,cost,created_at").limit(100000);
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  const start = istDayStart();
  const kinds = new Map<string, { calls: number; cost: number }>();
  let today = 0;
  for (const r of rows) {
    const k = kinds.get(r.kind as string) ?? { calls: 0, cost: 0 };
    k.calls++;
    k.cost += Number(r.cost ?? 0);
    kinds.set(r.kind as string, k);
    if ((r.created_at as string) >= start) today += Number(r.cost ?? 0);
  }
  return {
    enabled: llmEnabled(),
    cap: totalCap(),
    spent: await spentTotal(),
    today,
    calls: rows.length,
    failed: rows.filter((r) => !r.ok).length,
    byKind: [...kinds].map(([kind, v]) => ({ kind, ...v })).sort((a, b) => b.cost - a.cost),
  };
}

/** "Add a creator" AI. Rows of the same handle share one AI run, so each handle counts once (as the worker does). */
export async function workerAI(): Promise<{ total: number; today: number; handles: number }> {
  const { data, error } = await admin().from("creator_submissions").select("username,cost_usd,decided_at").limit(100000);
  if (error) throw new Error(error.message);
  const start = istDayStart();
  const all = new Map<string, number>();
  const day = new Map<string, number>();
  for (const r of data ?? []) {
    const c = Number(r.cost_usd ?? 0);
    all.set(r.username, Math.max(all.get(r.username) ?? 0, c));
    if (r.decided_at && (r.decided_at as string) >= start) day.set(r.username, Math.max(day.get(r.username) ?? 0, c));
  }
  const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
  return { total: sum(all), today: sum(day), handles: [...all.values()].filter((c) => c > 0).length };
}

/** The video-AI profiles of the creator database (ai/gemini_run.py and the worker), from creator_ai.cost. */
export async function profilesAI(): Promise<{ total: number; creators: number }> {
  const { data, error } = await admin().from("creator_ai").select("cost").limit(100000);
  if (error) return { total: 0, creators: 0 };
  return { total: (data ?? []).reduce((a, r) => a + Number(r.cost ?? 0), 0), creators: (data ?? []).length };
}

export type DbStats = {
  db_bytes: number;
  storage_bytes: number;
  storage_objects: number;
  auth_users: number;
  tables: { name: string; kind: "table" | "view" | "matview"; rows: number | null; bytes: number | null }[];
};

export async function dbStats(): Promise<DbStats> {
  const { data, error } = await admin().rpc("admin_db_stats");
  if (error) throw new Error(error.message);
  return data as DbStats;
}

/* ---------------- people ---------------- */

export type AdminUser = {
  id: string;
  email: string;
  name: string;
  chatName: string;
  avatar: string | null;
  provider: string;
  kind: "real" | "test" | "anonymous";
  created_at: string;
  last_sign_in_at: string | null;
  searches: number;
  searchesDone: number;
  submissions: number;
  aiCost: number;
};

type AuthUser = {
  id: string;
  email?: string;
  is_anonymous?: boolean;
  created_at: string;
  last_sign_in_at?: string | null;
  app_metadata?: { provider?: string };
  user_metadata?: Record<string, unknown>;
};

async function authUsers(): Promise<AuthUser[]> {
  const out: AuthUser[] = [];
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin().auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(error.message);
    out.push(...(data.users as AuthUser[]));
    if (data.users.length < 1000) break;
  }
  return out;
}

function toUser(u: AuthUser): Omit<AdminUser, "searches" | "searchesDone" | "submissions" | "aiCost"> {
  const m = u.user_metadata ?? {};
  const email = u.email ?? "";
  return {
    id: u.id,
    email,
    name: (m.full_name as string) || (m.name as string) || "",
    chatName: typeof m.kindred_name === "string" ? m.kindred_name : "",
    avatar: ((m.avatar_url ?? m.picture) as string) ?? null,
    provider: u.is_anonymous ? "anonymous" : u.app_metadata?.provider ?? "-",
    kind: u.is_anonymous ? "anonymous" : email.endsWith(TEST_DOMAIN) ? "test" : "real",
    created_at: u.created_at,
    last_sign_in_at: u.last_sign_in_at ?? null,
  };
}

/** Every account with its searches, added creators and AI spend. */
export async function listUsers(): Promise<AdminUser[]> {
  const db = admin();
  const [users, s, c, l] = await Promise.all([
    authUsers(),
    db.from("brand_searches").select("user_id,status").limit(100000),
    db.from("creator_submissions").select("submitted_by").limit(100000),
    db.from("llm_calls").select("user_id,cost").limit(100000),
  ]);
  for (const r of [s, c, l]) if (r.error) throw new Error(r.error.message);
  const n = new Map<string, { s: number; d: number; c: number; ai: number }>();
  const get = (id: string) => n.get(id) ?? (n.set(id, { s: 0, d: 0, c: 0, ai: 0 }), n.get(id)!);
  for (const r of s.data ?? []) {
    const x = get(r.user_id);
    x.s++;
    if (r.status === "done") x.d++;
  }
  for (const r of c.data ?? []) get(r.submitted_by).c++;
  for (const r of l.data ?? []) if (r.user_id) get(r.user_id).ai += Number(r.cost ?? 0);
  return users
    .map((u) => {
      const x = n.get(u.id) ?? { s: 0, d: 0, c: 0, ai: 0 };
      return { ...toUser(u), searches: x.s, searchesDone: x.d, submissions: x.c, aiCost: x.ai };
    })
    .sort((a, b) => (b.last_sign_in_at ?? b.created_at).localeCompare(a.last_sign_in_at ?? a.created_at));
}

export async function getUser(id: string) {
  if (!isUuid(id)) return null;
  const { data, error } = await admin().auth.admin.getUserById(id);
  if (error || !data.user) return null;
  return toUser(data.user as AuthUser);
}

/** id -> email for a set of user ids (one listUsers call; the account list is small). */
export async function emailMap(): Promise<Map<string, { email: string; kind: AdminUser["kind"] }>> {
  const users = await authUsers();
  return new Map(users.map((u) => [u.id, { email: u.email || "(anonymous)", kind: toUser(u).kind }]));
}

/* ---------------- searches ---------------- */

export type SearchRow = {
  id: string;
  user_id: string;
  title: string | null;
  status: string;
  creators: number | null;
  ai_cost: number;
  error: string | null;
  categories: string | null;
  created_at: string;
  updated_at: string;
};

export async function listSearches(opts: { status?: string; userId?: string; limit?: number; offset?: number } = {}) {
  let q = admin()
    .from("brand_searches")
    .select("id,user_id,title,status,brief,results,ai_cost,error,created_at,updated_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(opts.offset ?? 0, (opts.offset ?? 0) + (opts.limit ?? 50) - 1);
  if (opts.status) q = q.eq("status", opts.status);
  if (opts.userId) q = q.eq("user_id", opts.userId);
  const { data, error, count } = await q;
  if (error) throw new Error(error.message);
  const rows: SearchRow[] = (data ?? []).map((r) => {
    const b = (r.brief ?? {}) as { categories?: string[]; category?: string };
    return {
      id: r.id,
      user_id: r.user_id,
      title: r.title,
      status: r.status,
      creators: resultCount(r.results as Results | null),
      ai_cost: Number(r.ai_cost ?? 0),
      error: r.error,
      categories: b.categories ? (b.categories.length ? b.categories.join(", ") : "All") : b.category ?? null,
      created_at: r.created_at,
      updated_at: r.updated_at,
    };
  });
  return { rows, total: count ?? rows.length };
}

export async function searchCounts(): Promise<{ total: number; today: number; byStatus: Record<string, number> }> {
  const { data, error } = await admin().from("brand_searches").select("status,created_at").limit(100000);
  if (error) throw new Error(error.message);
  const start = istDayStart();
  const byStatus: Record<string, number> = {};
  let today = 0;
  for (const r of data ?? []) {
    byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
    if ((r.created_at as string) >= start) today++;
  }
  return { total: (data ?? []).length, today, byStatus };
}

export async function getSearchFull(id: string) {
  if (!isUuid(id)) return null;
  const { data, error } = await admin().from("brand_searches").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const { data: calls } = await admin()
    .from("llm_calls")
    .select("kind,ok,cost,tokens_in,tokens_out,created_at")
    .eq("search_id", id)
    .order("created_at", { ascending: true });
  return { search: data as Record<string, unknown>, calls: calls ?? [] };
}

/** One flat list of the creators a search showed, for any results version (3, 4 or 5). */
export function flatResults(r: unknown): { username: string; followers: number | null; score: number | null; group: string | null; note: string | null }[] {
  if (!r || typeof r !== "object") return [];
  const res = r as Record<string, unknown>;
  type C = { username: string; followers?: number; score?: number; why?: string; verdict?: string; label?: string | null; reasons?: string[] };
  if (res.version === 5) {
    return ((res.top as C[]) ?? []).map((c) => ({
      username: c.username,
      followers: c.followers ?? null,
      score: c.score ?? null,
      group: c.label ?? null,
      note: (c.reasons ?? []).join(" · ") || null,
    }));
  }
  if (res.version === 4) {
    return Object.entries((res.groups as Record<string, C[]>) ?? {}).flatMap(([g, list]) =>
      list.map((c) => ({ username: c.username, followers: c.followers ?? null, score: c.score ?? null, group: `${g} · ${c.verdict ?? ""}`, note: c.why ?? null })),
    );
  }
  return ((res.creators as C[]) ?? []).map((c) => ({ username: c.username, followers: c.followers ?? null, score: null, group: null, note: null }));
}

/* ---------------- add a creator ---------------- */

export async function listSubmissions(opts: { status?: string; userId?: string; limit?: number; offset?: number } = {}) {
  let q = admin()
    .from("creator_submissions")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(opts.offset ?? 0, (opts.offset ?? 0) + (opts.limit ?? 50) - 1);
  if (opts.status) q = q.eq("status", opts.status);
  if (opts.userId) q = q.eq("submitted_by", opts.userId);
  const { data, error, count } = await q;
  if (error) throw new Error(error.message);
  return { rows: (data ?? []) as Record<string, unknown>[], total: count ?? 0 };
}

export async function submissionCounts(): Promise<Record<string, number>> {
  const { data, error } = await admin().from("creator_submissions").select("status").limit(100000);
  if (error) throw new Error(error.message);
  const out: Record<string, number> = {};
  for (const r of data ?? []) out[r.status] = (out[r.status] ?? 0) + 1;
  return out;
}

/* ---------------- creators ---------------- */

export const CREATOR_COLS =
  "username,followers,activity,last_reel_at,median_views,engagement_rate,engagement_estimated,reels_per_week,ai_status,account_type,category,secondary_category,niche,quality,in_india,needs_review,ai_cost";

export async function listCreators(opts: { q?: string; category?: string; activity?: string; ai?: string; sort?: string; limit: number; offset: number }) {
  const sorts: Record<string, [string, boolean]> = {
    followers: ["followers", false],
    views: ["median_views", false],
    engagement: ["engagement_rate", false],
    recent: ["last_reel_at", false],
    name: ["username", true],
  };
  const [col, asc] = sorts[opts.sort ?? "followers"] ?? sorts.followers;
  let q = admin()
    .from("creator_overview")
    .select(CREATOR_COLS, { count: "exact" })
    .order(col, { ascending: asc, nullsFirst: false })
    .range(opts.offset, opts.offset + opts.limit - 1);
  const term = (opts.q ?? "").trim().toLowerCase().replace(/[^a-z0-9._]/g, "");
  if (term) q = q.ilike("username", `%${term}%`);
  if (opts.category) q = q.eq("category", opts.category);
  if (opts.activity) q = q.eq("activity", opts.activity);
  if (opts.ai) q = q.eq("ai_status", opts.ai);
  const { data, error, count } = await q;
  if (error) throw new Error(error.message);
  return { rows: (data ?? []) as unknown as Record<string, unknown>[], total: count ?? 0 };
}

export async function creatorFacets(): Promise<{ categories: string[]; activities: string[]; aiStatuses: string[] }> {
  const { data, error } = await admin().from("creator_overview").select("category,activity,ai_status").limit(100000);
  if (error) throw new Error(error.message);
  const uniq = (k: "category" | "activity" | "ai_status") =>
    [...new Set((data ?? []).map((r) => r[k]).filter((x): x is string => typeof x === "string" && x.length > 0))].sort();
  return { categories: uniq("category"), activities: uniq("activity"), aiStatuses: uniq("ai_status") };
}

export async function getCreator(username: string) {
  if (!/^[a-z0-9._]{1,30}$/.test(username)) return null;
  const db = admin();
  const [o, p, r] = await Promise.all([
    db.from("creator_overview").select("*").eq("username", username).maybeSingle(),
    db.from("scrape_profiles").select("username,ig_id,followers,following,total_posts,bio,bio_links,is_verified,is_private,lane,scraped_at,last_post_at,last_reel_at,activity").eq("username", username).maybeSingle(),
    db.from("reel_ai").select("*").eq("username", username).limit(50),
  ]);
  if (o.error) throw new Error(o.error.message);
  if (!o.data && !p.data) return null;
  return { overview: o.data as Record<string, unknown> | null, profile: p.data as Record<string, unknown> | null, reels: (r.data ?? []) as Record<string, unknown>[] };
}

/* ---------------- raw tables ---------------- */

export async function tableRows(name: string, limit: number, offset: number) {
  const { data, error } = await admin()
    .from(name)
    .select("*")
    .range(offset, offset + limit - 1);
  if (error) return { rows: [] as Record<string, unknown>[], error: error.message };
  return { rows: (data ?? []) as Record<string, unknown>[], error: null };
}

export async function loginAttempts(limit = 15) {
  const { data, error } = await admin().from("admin_login_attempts").select("at,ok,ip,user_agent").order("at", { ascending: false }).limit(limit);
  if (error) return [];
  return data ?? [];
}
