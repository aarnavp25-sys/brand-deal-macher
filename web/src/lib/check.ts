import "server-only";
import { admin } from "@/lib/supabase/admin";
import { normalizeHandle } from "@/lib/creators";
import { latestAudience } from "@/lib/creator/accounts";
import type { Audience } from "@/lib/creator/types";

/*
  "Check any creator" (user, 2026-12-06: "agar koi bhii aaye aur creator ka user name daale toh usse uske engagment aur
  saari cheeze dikh jaaye past collab aur sab aur sath mai usko fake followers aur woh sab bhii dikhe").

  A signed-in brand types a handle on /check. If Kindred has the account, the report is built at once from the database.
  If not, the handle goes into the same queue as "Add a creator" (creator_submissions, source 'lookup'); the Mac worker
  scrapes it in two stages (numbers first, then the reels + video AI) and the /check page polls checkState() and fills
  in as each stage lands. Scraping never happens inside this request (project rule: never scrape when a brand searches).

  "Fake followers": Kindred never opens a creator's follower list (that needs logged-in scraping, refused on
  2026-11-23). The report shows "Audience health" instead: measured signals (views vs followers, engagement and comments
  against creators of the same size on Kindred, viral spikes, hidden likes), each with its reason, never an invented
  "X% fake" number. Captions are never read here (project rule).
*/

const IN_FLIGHT = ["queued", "scraping", "profiling"] as const;

export type CheckState =
  | { state: "ready"; username: string; ai: "done" | "working" | "none"; note?: string }
  | { state: "working"; username: string; stage: "queued" | "numbers" | "ai"; numbersReady: boolean }
  | { state: "unavailable"; username: string; reason: string }
  | { state: "new"; username: string };

const GONE: Record<string, string> = {
  not_found: "No Instagram account with this handle. Check the spelling.",
  private: "This account is private, so its numbers can't be checked.",
  restricted: "Instagram hides this account's details, so it can't be checked.",
  over_100k: "Over 100K followers. Kindred checks creators with 5K to 100K followers.",
  under_min: "Under 5K followers. Kindred checks creators with 5K to 100K followers.",
  not_creator: "This isn't a creator account (it looks like a shop, brand or page).",
};

async function hasNumbers(username: string): Promise<boolean> {
  const { data, error } = await admin().from("creator_metrics").select("username").eq("username", username).limit(1);
  if (error) throw new Error(`metrics: ${error.message}`);
  return Boolean(data?.length);
}

async function deleted(username: string): Promise<boolean> {
  const { data } = await admin().from("creator_deletions").select("username").eq("source", "creator").eq("username", username).limit(1);
  return Boolean(data?.length);
}

/** Where a handle stands: ready to show, being checked (and how far), not checkable, or not started. */
export async function checkState(username: string): Promise<CheckState> {
  if (await deleted(username)) {
    return { state: "unavailable", username, reason: "This creator asked Kindred to remove their data." };
  }
  const db = admin();
  const [{ data: subs, error: e1 }, { data: st, error: e2 }, { data: ai, error: e3 }] = await Promise.all([
    db.from("creator_submissions").select("status,reason,decided_at").eq("username", username).order("created_at", { ascending: false }).limit(20),
    db.from("scrape_status").select("status").eq("username", username).limit(1),
    db.from("creator_ai").select("status").eq("username", username).limit(1),
  ]);
  if (e1 || e2 || e3) throw new Error(`check state: ${(e1 ?? e2 ?? e3)!.message}`);
  const inFlight = (subs ?? []).find((s) => (IN_FLIGHT as readonly string[]).includes(s.status as string));
  const numbers = await hasNumbers(username);
  if (inFlight) {
    const s = inFlight.status as string;
    const ready = s === "profiling" || numbers;
    return { state: "working", username, stage: s === "queued" ? "queued" : s === "scraping" ? "numbers" : "ai", numbersReady: ready };
  }
  if (numbers) {
    const aiStatus = (ai?.[0]?.status as string | undefined) ?? null;
    if (aiStatus === "done") return { state: "ready", username, ai: "done" };
    // Why the AI part did not run (e.g. "No reel in the last 45 days"), from the latest finished check.
    const last = (subs ?? []).find((s) => s.decided_at && s.reason && s.status !== "listed");
    return { state: "ready", username, ai: "none", note: (last?.reason as string) ?? undefined };
  }
  const gone = GONE[(st?.[0]?.status as string) ?? ""];
  if (gone) return { state: "unavailable", username, reason: gone };
  const lastNo = (subs ?? []).find((s) => s.status === "rejected" && s.reason);
  if (lastNo) return { state: "unavailable", username, reason: lastNo.reason as string };
  return { state: "new", username };
}

/**
 * Starts a check for the signed-in brand. Known creators are ready at once; new handles are queued for the worker.
 * `refresh` queues a known creator again for fresh numbers.
 */
export async function startCheck(userId: string, raw: unknown, refresh = false): Promise<CheckState> {
  const username = normalizeHandle(raw);
  const now = await checkState(username);
  const go = now.state === "new" || (refresh && now.state === "ready");
  if (!go) return now;

  const db = admin();
  const { data: mine, error } = await db
    .from("creator_submissions")
    .select("id,status")
    .eq("submitted_by", userId)
    .eq("username", username)
    .limit(1);
  if (error) throw new Error(error.message);
  if (mine?.[0]) {
    if (!(IN_FLIGHT as readonly string[]).includes(mine[0].status as string)) {
      const { error: e } = await db
        .from("creator_submissions")
        .update({ status: "queued", reason: null, detail: null, attempts: 0, claimed_at: null, decided_at: null, updated_at: new Date().toISOString() })
        .eq("id", mine[0].id);
      if (e) throw new Error(e.message);
    }
  } else {
    const { error: e } = await db.from("creator_submissions").insert({ submitted_by: userId, username, status: "queued", source: "lookup" });
    if (e && e.code !== "23505") throw new Error(e.message);
  }
  return checkState(username);
}

/* ---------------- the report ---------------- */

type Num = number | null;
export type Level = "good" | "info" | "watch";
export type Signal = { level: Level; title: string; detail: string };
export type Health = { label: "Healthy" | "Mixed" | "Watch out" | "Not enough data"; signals: Signal[] };

export type Report = {
  username: string;
  photo: string | null;
  bio: string | null;
  followers: Num;
  following: Num;
  posts: Num;
  instagramVerified: boolean;
  kindredVerified: boolean;
  openToBarter: boolean;
  scrapedAt: string | null;
  numbers: {
    medianViews: Num;
    maxViews: Num;
    reachRatio: Num;
    engagementRate: Num;
    commentRate: Num;
    reelsPerWeek: Num;
    lastReelAt: string | null;
    daysSinceLastReel: Num;
    reelsCount: Num;
    likesHiddenShare: Num;
  };
  compare: {
    band: string;
    size: number;
    reachPct: Num;
    engagementPct: Num;
    commentPct: Num;
    reachMedian: Num;
    engagementMedian: Num;
  } | null;
  content: {
    summary: string | null;
    whatTheyDo: string | null;
    category: string | null;
    secondary: string | null;
    niche: string | null;
    languages: string[];
    formats: [string, number][];
    topics: [string, number][];
    audienceGender: string | null;
    audienceAge: string | null;
  } | null;
  collabs: {
    brands: string[];
    collabPosts: number | null;
    promoReels: number;
    promoExamples: string[];
    reelsSeen: number;
  };
  topReels: { url: string; views: Num; likes: Num; comments: Num; takenAt: string | null; topic: string | null }[];
  audience: Audience | null;
  health: Health;
  aiDone: boolean;
};

type Bench = { followers: number; reach_ratio: Num; engagement_rate: Num; comment_rate: Num };
let benchCache: { at: number; rows: Bench[] } | null = null;

async function benchmarks(): Promise<Bench[]> {
  if (benchCache && Date.now() - benchCache.at < 10 * 60_000) return benchCache.rows;
  const { data, error } = await admin()
    .from("creator_metrics")
    .select("followers,reach_ratio,engagement_rate,comment_rate,reels_count")
    .gte("followers", 5000)
    .gt("reels_count", 0)
    .limit(20000);
  if (error) throw new Error(`benchmarks: ${error.message}`);
  benchCache = { at: Date.now(), rows: (data ?? []) as Bench[] };
  return benchCache.rows;
}

// 5-10K has too few creators on Kindred to compare against, so it shares a group with 10-25K.
const BANDS: [number, number, string][] = [
  [0, 25_000, "5K–25K"],
  [25_000, 50_000, "25K–50K"],
  [50_000, Infinity, "50K–100K"],
];

function pctRank(values: number[], x: Num): Num {
  if (x == null || !values.length) return null;
  const below = values.filter((v) => v < x).length;
  return Math.round((below / values.length) * 100);
}

function median(values: number[]): Num {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const pctText = (x: Num) => (x == null ? "-" : `${(x * 100).toFixed(x < 0.1 ? 1 : 0).replace(/\.0$/, "")}%`);

/** Audience health: measured signals only, each with its reason. Never a "% fake" figure. */
function health(n: Report["numbers"], c: Report["compare"], kindredVerified: boolean, hasAudience: boolean): Health {
  const signals: Signal[] = [];
  if (!n.reelsCount || n.reelsCount < 4 || !c) {
    return { label: "Not enough data", signals: [{ level: "info", title: "Too few reels to judge", detail: "Kindred needs at least 4 recent reels to read the audience." }] };
  }
  if (c.reachPct != null) {
    if (c.reachPct < 15) {
      signals.push({ level: "watch", title: "Low views for the follower count", detail: `A typical reel reaches ${pctText(n.reachRatio)} of followers; creators of this size on Kindred reach ${pctText(c.reachMedian)}. Many followers may be inactive or bought.` });
    } else if (c.reachPct < 35) {
      signals.push({ level: "info", title: "Views a bit below similar creators", detail: `A typical reel reaches ${pctText(n.reachRatio)} of followers (similar creators: ${pctText(c.reachMedian)}).` });
    } else {
      signals.push({ level: "good", title: "Views match the follower count", detail: `A typical reel reaches ${pctText(n.reachRatio)} of followers, in line with or above similar creators (${pctText(c.reachMedian)}).` });
    }
  }
  if (c.engagementPct != null) {
    if (c.engagementPct < 15) {
      signals.push({ level: "watch", title: "Few likes and comments for the views", detail: `${pctText(n.engagementRate)} of viewers like or comment; similar creators get ${pctText(c.engagementMedian)}.` });
    } else if (c.engagementPct > 97) {
      signals.push({ level: "info", title: "Unusually high engagement", detail: `${pctText(n.engagementRate)} of viewers like or comment, higher than almost every creator of this size. Worth a look at whether the comments read like real people.` });
    } else {
      signals.push({ level: "good", title: "Healthy likes and comments", detail: `${pctText(n.engagementRate)} of viewers like or comment (similar creators: ${pctText(c.engagementMedian)}).` });
    }
  }
  if (c.commentPct != null && c.engagementPct != null) {
    if (c.commentPct < 10 && c.engagementPct >= 50) {
      signals.push({ level: "watch", title: "Likes, but almost no comments", detail: "Plenty of likes with very few comments can mean bought likes." });
    } else if (c.commentPct >= 50) {
      signals.push({ level: "good", title: "People talk in the comments", detail: "Comments per view are at or above similar creators." });
    }
  }
  if (n.maxViews != null && n.medianViews && n.maxViews / n.medianViews > 50) {
    signals.push({ level: "info", title: "One or two viral reels", detail: "Their best reel got far more views than a typical one. Kindred uses the typical reel, not the viral one." });
  }
  if (n.likesHiddenShare != null && n.likesHiddenShare > 0.5) {
    signals.push({ level: "info", title: "Likes hidden on most reels", detail: "The creator hides like counts, so engagement can only be partly checked." });
  }
  if (n.daysSinceLastReel != null && n.daysSinceLastReel > 45) {
    signals.push({ level: "info", title: "No reel in the last 45 days", detail: "Numbers are from older reels." });
  }
  if (kindredVerified) {
    signals.push({ level: "good", title: "Verified with Instagram", detail: hasAudience ? "The creator signed in to Kindred and shares their real Instagram audience." : "The creator signed in to Kindred with Instagram, so the account is really theirs." });
  }
  const watch = signals.filter((s) => s.level === "watch").length;
  return { label: watch === 0 ? "Healthy" : watch === 1 ? "Mixed" : "Watch out", signals };
}

function topEntries(o: unknown, n: number): [string, number][] {
  if (!o || typeof o !== "object") return [];
  return Object.entries(o as Record<string, number>)
    .filter(([, v]) => typeof v === "number" && v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n);
}

/** The full report for one handle, or null when Kindred has no numbers for it. */
export async function creatorReport(username: string): Promise<Report | null> {
  const db = admin();
  const [p, m, o, reels, notes, pic, acc] = await Promise.all([
    db.from("scrape_profiles").select("username,followers,following,total_posts,bio,is_verified,scraped_at").eq("username", username).maybeSingle(),
    db.from("creator_metrics").select("*").eq("username", username).maybeSingle(),
    db.from("creator_overview").select("ai_status,summary,what_they_do,category,secondary_category,niche,languages,format_mix,content_mix,audience_gender_est,audience_age_est,collab_brands").eq("username", username).maybeSingle(),
    db.from("scrape_reels").select("shortcode,reel_rank,taken_at,views,likes,comments").eq("username", username).not("reel_rank", "is", null).limit(60),
    db.from("reel_ai").select("shortcode,note").eq("username", username).limit(60),
    db.storage.from("creator-photos").createSignedUrl(`${username}.jpg`, 3600),
    db.from("creator_accounts").select("id,show_audience,open_to_barter,paused,profile_picture_url").eq("username", username).maybeSingle(),
  ]);
  if (p.error) throw new Error(p.error.message);
  if (!p.data || !m.data) return null;
  const prof = p.data as Record<string, unknown>;
  const met = m.data as Record<string, unknown>;
  const ov = (o.data as Record<string, unknown> | null) ?? null;
  const num = (k: string): Num => (typeof met[k] === "number" ? (met[k] as number) : met[k] == null ? null : Number(met[k]));

  const numbers: Report["numbers"] = {
    medianViews: num("median_views"),
    maxViews: num("max_views"),
    reachRatio: num("reach_ratio"),
    engagementRate: num("engagement_rate"),
    commentRate: num("comment_rate"),
    reelsPerWeek: num("reels_per_week"),
    lastReelAt: (met.last_reel_at as string) ?? null,
    daysSinceLastReel: num("days_since_last_reel"),
    reelsCount: num("reels_count"),
    likesHiddenShare: num("likes_hidden_share"),
  };

  const followers = (prof.followers as number) ?? null;
  let compare: Report["compare"] = null;
  if (followers) {
    const [lo, hi, band] = BANDS.find(([a, b]) => followers >= a && followers < b) ?? BANDS[BANDS.length - 1];
    const peers = (await benchmarks()).filter((b) => b.followers >= lo && b.followers < hi);
    const col = (k: keyof Bench) => peers.map((b) => b[k]).filter((v): v is number => typeof v === "number");
    compare = {
      band,
      size: peers.length,
      reachPct: pctRank(col("reach_ratio"), numbers.reachRatio),
      engagementPct: pctRank(col("engagement_rate"), numbers.engagementRate),
      commentPct: pctRank(col("comment_rate"), numbers.commentRate),
      reachMedian: median(col("reach_ratio")),
      engagementMedian: median(col("engagement_rate")),
    };
  }

  const aiDone = ov?.ai_status === "done";
  const noteBy = new Map<string, Record<string, unknown>>();
  for (const n of (notes.data ?? []) as { shortcode: string; note: Record<string, unknown> | null }[]) noteBy.set(n.shortcode, n.note ?? {});
  const ranked = ((reels.data ?? []) as { shortcode: string; reel_rank: number; taken_at: string | null; views: Num; likes: Num; comments: Num }[]).sort(
    (a, b) => a.reel_rank - b.reel_rank,
  );
  const promos = ranked.map((r) => String(noteBy.get(r.shortcode)?.sponsored_signs ?? "").trim()).filter(Boolean);
  const reelsCount = numbers.reelsCount ?? ranked.length;
  const collabShare = num("collab_share");

  const account = (acc.data as { id: string; show_audience: boolean; open_to_barter: boolean; paused: boolean } | null) ?? null;
  const kindredVerified = Boolean(account && !account.paused);
  let audience: Audience | null = null;
  if (account?.show_audience && !account.paused) {
    const la = await latestAudience(account.id);
    if (la && Object.keys(la.audience).length) audience = la.audience;
  }

  return {
    username,
    photo: pic.data?.signedUrl ?? null,
    bio: (prof.bio as string) ?? null,
    followers,
    following: (prof.following as number) ?? null,
    posts: (prof.total_posts as number) ?? null,
    instagramVerified: Boolean(prof.is_verified),
    kindredVerified,
    openToBarter: Boolean(kindredVerified && account?.open_to_barter),
    scrapedAt: (prof.scraped_at as string) ?? null,
    numbers,
    compare,
    content: aiDone
      ? {
          summary: (ov?.summary as string) ?? null,
          whatTheyDo: (ov?.what_they_do as string) ?? null,
          category: (ov?.category as string) ?? null,
          secondary: (ov?.secondary_category as string) ?? null,
          niche: (ov?.niche as string) ?? null,
          languages: Array.isArray(ov?.languages) ? (ov?.languages as string[]) : [],
          formats: topEntries(ov?.format_mix, 4),
          topics: topEntries(ov?.content_mix, 5),
          audienceGender: (ov?.audience_gender_est as string) ?? null,
          audienceAge: (ov?.audience_age_est as string) ?? null,
        }
      : null,
    collabs: {
      brands: aiDone && Array.isArray(ov?.collab_brands) ? (ov?.collab_brands as string[]) : [],
      collabPosts: collabShare != null && reelsCount ? Math.round(collabShare * reelsCount) : null,
      promoReels: promos.length,
      // Text seen in the video can hold a phone number; never repeat those (6+ digits) on the report.
      promoExamples: [...new Set(promos)].filter((s) => (s.match(/\d/g) ?? []).length < 6).slice(0, 4),
      reelsSeen: aiDone ? ranked.filter((r) => noteBy.has(r.shortcode)).length : 0,
    },
    topReels: [...ranked]
      .sort((a, b) => (b.views ?? 0) - (a.views ?? 0))
      .slice(0, 3)
      .map((r) => ({
        url: `https://www.instagram.com/reel/${r.shortcode}/`,
        views: r.views,
        likes: r.likes,
        comments: r.comments,
        takenAt: r.taken_at,
        topic: (noteBy.get(r.shortcode)?.topic as string) ?? null,
      })),
    audience,
    health: health(numbers, compare, kindredVerified, Boolean(audience)),
    aiDone,
  };
}
