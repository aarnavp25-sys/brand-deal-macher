import "server-only";
import { admin } from "@/lib/supabase/admin";
import { UserError } from "@/lib/errors";

/*
  "Add a creator" (user, 2026-11-30): anyone signed in can suggest an Instagram handle. This file only queues it, or
  answers at once when Kindred already knows the account. The worker on the Mac (worker/creator_worker.py) does the
  rest: scrape, video AI, and the listing rules:
    real creator account, public, 5K to 100K followers, a reel in the last 45 days, India-based.
  Every function takes the signed-in user's id; the secret-key client bypasses RLS, so that filter is the access check.
*/

export const MIN_FOLLOWERS = 5_000; // user, 2026-11-30: "minimum creators 5K se neeche nahi hona chahiye"
const MAX_PER_DAY = 5;

export type SubmissionStatus = "queued" | "scraping" | "profiling" | "listed" | "review" | "rejected" | "already_listed";
export type Submission = {
  id: string;
  username: string;
  status: SubmissionStatus;
  reason: string | null;
  created_at: string;
  decided_at: string | null;
};

const COLS = "id,username,status,reason,created_at,decided_at";
const IN_FLIGHT: SubmissionStatus[] = ["queued", "scraping", "profiling"];

/** "@Some.Creator", "instagram.com/some.creator/", "https://www.instagram.com/some.creator?igsh=…" -> "some.creator". */
export function normalizeHandle(raw: unknown): string {
  if (typeof raw !== "string") throw new UserError("Type an Instagram handle, like @creator.name");
  let s = raw.trim();
  const url = s.match(/instagram\.com\/([^/?#\s]+)/i);
  if (url) s = url[1];
  s = s.replace(/^@+/, "").trim().toLowerCase();
  if (!s) throw new UserError("Type an Instagram handle, like @creator.name");
  if (["p", "reel", "reels", "stories", "explore", "accounts"].includes(s)) {
    throw new UserError("That looks like a post link. Paste the creator's profile link or handle instead.");
  }
  if (!/^[a-z0-9._]{1,30}$/.test(s) || s.startsWith(".") || s.endsWith(".") || s.includes("..")) {
    throw new UserError("That isn't a valid Instagram handle. Handles use letters, numbers, dots and underscores.");
  }
  return s;
}

type Known = {
  ai_status: string | null;
  activity: string | null;
  followers: number | null;
  account_type: string | null;
  in_india: string | null;
  quality: string | null;
  flags: string[] | null;
};

/** What Kindred already knows about a handle, if it can answer without the worker. */
async function knownAnswer(username: string): Promise<{ status: SubmissionStatus; reason: string } | null> {
  const db = admin();
  const [{ data: rows, error }, { data: st, error: e2 }] = await Promise.all([
    db
      .from("creator_overview")
      .select("ai_status,activity,followers,account_type,in_india,quality,flags")
      .eq("username", username)
      .limit(1),
    db.from("scrape_status").select("status").eq("username", username).limit(1),
  ]);
  if (error) throw new Error(`creator lookup: ${error.message}`);
  if (e2) throw new Error(`status lookup: ${e2.message}`);
  if (st?.[0]?.status === "not_creator") {
    return { status: "rejected", reason: "We checked this account before: it isn't a creator account." };
  }
  const k = (rows?.[0] ?? null) as Known | null;
  if (!k) return null;
  if (k.ai_status === "stopped_non_creator") {
    return { status: "rejected", reason: "We checked this account before: it looks like a shop, business or page, not a creator." };
  }
  if (k.ai_status !== "done") return null; // inactive or never profiled: the worker checks it again
  if (k.in_india === "no") return { status: "rejected", reason: "Kindred lists India-based creators only." };
  const creator = k.account_type === "creator" || k.account_type === "professional";
  if (!creator) {
    return { status: "rejected", reason: "We checked this account before: it looks like a shop, business or personal account." };
  }
  if (k.activity === "active" && (k.followers ?? 0) >= MIN_FOLLOWERS) {
    return { status: "already_listed", reason: "Already on Kindred. Brands can find this creator now." };
  }
  return null; // known but inactive now: check again
}

/** Adds a handle for the signed-in user. Returns the stored row (new or existing). */
export async function submitCreator(userId: string, raw: unknown): Promise<Submission> {
  const username = normalizeHandle(raw);
  const db = admin();

  const { data: mine, error: e1 } = await db
    .from("creator_submissions")
    .select(COLS)
    .eq("submitted_by", userId)
    .eq("username", username)
    .limit(1);
  if (e1) throw new Error(e1.message);
  if (mine?.[0]) return mine[0] as Submission;

  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count, error: e2 } = await db
    .from("creator_submissions")
    .select("id", { count: "exact", head: true })
    .eq("submitted_by", userId)
    .gte("created_at", since);
  if (e2) throw new Error(e2.message);
  if ((count ?? 0) >= MAX_PER_DAY) {
    throw new UserError(`You can add ${MAX_PER_DAY} creators a day. Please come back tomorrow.`, 429);
  }

  // Someone else already added it and the worker hasn't finished: ride along with that check.
  const { data: other, error: e3 } = await db
    .from("creator_submissions")
    .select("status")
    .eq("username", username)
    .in("status", IN_FLIGHT)
    .limit(1);
  if (e3) throw new Error(e3.message);

  let row: { status: SubmissionStatus; reason: string | null; decided_at?: string } = { status: "queued", reason: null };
  if (other?.[0]) {
    row = { status: other[0].status as SubmissionStatus, reason: null };
  } else {
    const known = await knownAnswer(username);
    if (known) row = { ...known, decided_at: new Date().toISOString() };
  }

  const { data, error } = await db
    .from("creator_submissions")
    .insert({ submitted_by: userId, username, ...row })
    .select(COLS)
    .single();
  if (error) {
    if (error.code === "23505") {
      const { data: again } = await db.from("creator_submissions").select(COLS).eq("submitted_by", userId).eq("username", username).limit(1);
      if (again?.[0]) return again[0] as Submission;
    }
    throw new Error(error.message);
  }
  return data as Submission;
}

/** The signed-in user's added creators, newest first. */
export async function listSubmissions(userId: string): Promise<Submission[]> {
  const { data, error } = await admin()
    .from("creator_submissions")
    .select(COLS)
    .eq("submitted_by", userId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return (data ?? []) as Submission[];
}

/**
 * Handles kept out of brand searches: waiting for a hand check ('review') or turned down by one ('rejected'), unless
 * another row for the same handle says it is listed.
 */
export async function heldUsernames(): Promise<Set<string>> {
  const { data, error } = await admin()
    .from("creator_submissions")
    .select("username,status,reason")
    .in("status", ["review", "rejected", "listed", "already_listed"])
    .limit(20000);
  if (error) throw new Error(`submissions: ${error.message}`);
  const held = new Set<string>();
  const ok = new Set<string>();
  for (const r of (data ?? []) as { username: string; status: SubmissionStatus; reason: string | null }[]) {
    // The worker gave up for a technical reason (lanes down, blocked): that says nothing about the creator.
    if (r.status === "rejected" && r.reason?.startsWith("We couldn't check this account right now")) continue;
    if (r.status === "listed" || r.status === "already_listed") ok.add(r.username);
    else held.add(r.username);
  }
  ok.forEach((u) => held.delete(u));
  (await goneUsernames()).forEach((u) => held.add(u));
  return held;
}

/** Creators whose Instagram page no longer opens (table creator_gone, migration 017; user, 2026-12-12). They stay out of
 *  searches and saved results. If the table cannot be read, nobody is hidden rather than search breaking. */
export async function goneUsernames(): Promise<Set<string>> {
  const { data, error } = await admin().from("creator_gone").select("username").limit(20000);
  if (error) return new Set();
  return new Set(((data ?? []) as { username: string }[]).map((r) => r.username));
}
