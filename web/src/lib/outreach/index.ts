import "server-only";
import { admin } from "@/lib/supabase/admin";
import { UserError } from "@/lib/errors";
import { getSearch, type Results } from "@/lib/searches";
import { contactFrom } from "@/lib/contact";
import { brandView } from "@/lib/creator/accounts";
import type { FitReel } from "@/lib/review";
import { type CreatorFacts, MAX_BODY, type Offer, OfferSchema, emailBody, followupBody, footer, subjectFor } from "@/lib/outreach/compose";
import { GmailError, accessToken, revoke, send, validEmail } from "@/lib/outreach/gmail";
import { decryptToken, encryptToken, fakeGmail, optoutToken } from "@/lib/outreach/secure";

/** Fake-Gmail test servers share the real database: they only ever touch test addresses. */
const TEST_ADDRESSES = "%kindred-test.example.com";

/*
  Email outreach data (tables from migration 012). Server only: the service-role client bypasses RLS, so every function
  takes the signed-in brand's id and touches only that brand's rows. Recipients always come from the server (the
  creators on that brand's own results page), never from the browser.

  Rules (docs/outreach-and-meta-apis.md, phase 1):
  - one message per brand per creator, ever (unique user_id + username);
  - at most NEW_PER_DAY new emails per brand in 24 hours; the rest stay queued and go out later (cron or next visit);
  - one follow-up FOLLOWUP_DAYS after the first email, in the same thread, unless the brand marked "Replied";
  - never email an address that opted out, a creator who signed in and did not turn on "Send me brand offers by
    email", or a paused / deleted creator.
*/

export const NEW_PER_DAY = 50;
export const FOLLOWUP_DAYS = 3;
const GAP_MS = 1200; // between two emails from the same Gmail

const now = () => new Date().toISOString();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function siteUrl(origin: string): string {
  return (process.env.SITE_URL || origin).replace(/\/+$/, "");
}

export function optoutUrl(site: string, email: string): string {
  return `${site}/optout?t=${encodeURIComponent(optoutToken(email))}`;
}

/* ---------------- Gmail connection ---------------- */

export async function getGmail(userId: string): Promise<{ email: string; connected_at: string } | null> {
  const { data, error } = await admin().from("brand_gmail").select("email,connected_at").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as { email: string; connected_at: string } | null) ?? null;
}

export async function saveGmail(userId: string, email: string, refresh: string): Promise<void> {
  const { error } = await admin()
    .from("brand_gmail")
    .upsert({ user_id: userId, email, token_enc: encryptToken(refresh), connected_at: now(), updated_at: now() }, { onConflict: "user_id" });
  if (error) throw new Error(error.message);
}

export async function disconnectGmail(userId: string, revokeAtGoogle = true): Promise<void> {
  const { data } = await admin().from("brand_gmail").select("token_enc").eq("user_id", userId).maybeSingle();
  const refresh = decryptToken(data?.token_enc as string | undefined);
  if (refresh && revokeAtGoogle) await revoke(refresh);
  await admin().from("brand_gmail").delete().eq("user_id", userId);
}

/* ---------------- who can be contacted ---------------- */

export type Target = {
  username: string;
  email: string | null;
  name: string | null;
  reel: string | null;
  /** null = can be emailed; otherwise why not (Instagram DM still possible unless "hidden") */
  no_email: string | null;
  contacted: { channel: "email" | "instagram"; status: string; at: string } | null;
};

type Shown = { username: string; reels?: FitReel[]; contact?: { email?: string } };

function shownOf(r: Results): Shown[] {
  if (r.version === 4) return Object.values(r.groups).flat();
  if (r.version === 5) return r.top;
  return r.creators;
}

/** Link to one past reel of the creator that fits the product (real evidence from the results), for the email. */
function bestReel(c: Shown): string | null {
  const fit = (c.reels ?? []).filter((x) => x.code && /^[A-Za-z0-9_-]{5,20}$/.test(x.code));
  const r = fit.find((x) => x.kind === "product") ?? fit.find((x) => x.kind === "fit") ?? null;
  return r ? `https://www.instagram.com/reel/${r.code}/` : null;
}

/** The creators of this brand's results page, with the email Kindred may use for each. */
export async function targets(userId: string, searchId: string): Promise<{ title: string; brandName: string; product: string; list: Target[] }> {
  const search = await getSearch(userId, searchId);
  if (!search || search.status !== "done" || !search.results) throw new UserError("That search was not found.", 404);
  const shown = shownOf(search.results as Results);
  const names = shown.map((c) => c.username);
  const db = admin();
  const [{ hidden }, stats, accs, msgs] = await Promise.all([
    brandView(names),
    names.length ? db.from("creator_card_stats").select("username,bio,bio_links").in("username", names) : Promise.resolve({ data: [] }),
    names.length ? db.from("creator_accounts").select("username,name,offers_opt_in,contact_email").in("username", names) : Promise.resolve({ data: [] }),
    names.length
      ? db.from("outreach_messages").select("username,channel,status,sent_at,created_at").eq("user_id", userId).in("username", names)
      : Promise.resolve({ data: [] }),
  ]);
  const bio = new Map<string, string | undefined>();
  for (const r of (stats.data ?? []) as { username: string; bio: string | null; bio_links: { url?: string }[] | null }[]) {
    bio.set(r.username, contactFrom(r.bio, r.bio_links).email);
  }
  const acc = new Map<string, { name: string | null; offers_opt_in: boolean; contact_email: string | null }>();
  for (const a of (accs.data ?? []) as { username: string; name: string | null; offers_opt_in: boolean; contact_email: string | null }[]) acc.set(a.username, a);
  const done = new Map<string, Target["contacted"]>();
  for (const m of (msgs.data ?? []) as { username: string; channel: "email" | "instagram"; status: string; sent_at: string | null; created_at: string }[]) {
    done.set(m.username, { channel: m.channel, status: m.status, at: m.sent_at ?? m.created_at });
  }
  const emails = new Set<string>();
  const list: Target[] = [];
  for (const c of shown) {
    if (hidden.has(c.username)) continue;
    const a = acc.get(c.username);
    const email = ((a?.contact_email || bio.get(c.username)) ?? "").toLowerCase() || null;
    if (email) emails.add(email);
    let no_email: string | null = null;
    if (!email || !validEmail(email)) no_email = "No email in their bio";
    else if (a && !a.offers_opt_in) no_email = "Prefers not to get offers by email";
    list.push({ username: c.username, email: no_email === "No email in their bio" ? null : email, name: a?.name ?? null, reel: bestReel(c), no_email, contacted: done.get(c.username) ?? null });
  }
  if (emails.size) {
    const { data } = await db.from("outreach_optout").select("email").in("email", [...emails]);
    const out = new Set((data ?? []).map((r) => r.email as string));
    for (const t of list) if (t.email && out.has(t.email) && !t.no_email) t.no_email = "Opted out of brand emails";
  }
  const brief = (search.brief ?? {}) as { brand?: { name?: string } };
  return { title: search.title ?? "", brandName: brief.brand?.name ?? "", product: search.title ?? "", list };
}

/** The brand's last offer (any search), to prefill the form; the product always comes from the current search. */
export async function lastOffer(userId: string): Promise<Partial<Offer> | null> {
  const { data } = await admin().from("outreach_campaigns").select("offer").eq("user_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  return (data?.offer as Partial<Offer> | undefined) ?? null;
}

/* ---------------- queueing ---------------- */

async function campaignFor(userId: string, searchId: string, offer: Offer, subject: string): Promise<string> {
  const db = admin();
  const { data: last } = await db
    .from("outreach_campaigns")
    .select("id,offer,subject")
    .eq("user_id", userId)
    .eq("search_id", searchId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (last && last.subject === subject && JSON.stringify(last.offer) === JSON.stringify(offer)) return last.id as string;
  const { data, error } = await db.from("outreach_campaigns").insert({ user_id: userId, search_id: searchId, offer, subject }).select("id").single();
  if (error) throw new Error(error.message);
  return data.id as string;
}

function parseOffer(raw: unknown): Offer {
  const p = OfferSchema.safeParse(raw);
  if (!p.success) throw new UserError(p.error.issues[0]?.message ?? "Please check the offer.");
  return p.data;
}

function parseSubject(raw: unknown, offer: Offer): string {
  const s = typeof raw === "string" ? raw.replace(/[\r\n]+/g, " ").trim() : "";
  if (s.length > 150) throw new UserError("Keep the subject under 150 characters.");
  return s || subjectFor(offer);
}

const facts = (t: Target): CreatorFacts => ({ username: t.username, name: t.name, reel: t.reel });

/**
 * Queues one email per chosen creator. `bodies` holds the brand's own edits (username -> text); others get the
 * template. Returns how many were queued and which were skipped (with why).
 */
export async function queueEmails(
  userId: string,
  searchId: string,
  input: { offer: unknown; subject: unknown; usernames: unknown; bodies: unknown },
): Promise<{ campaign: string; queued: number; skipped: { username: string; why: string }[] }> {
  if (!(await getGmail(userId))) throw new UserError("Connect your Gmail first.", 409);
  const offer = parseOffer(input.offer);
  const subject = parseSubject(input.subject, offer);
  const wanted = Array.isArray(input.usernames) ? [...new Set(input.usernames.filter((u): u is string => typeof u === "string"))] : [];
  if (!wanted.length) throw new UserError("Pick at least one creator.");
  if (wanted.length > 30) throw new UserError("Too many creators at once.");
  const bodies = (input.bodies && typeof input.bodies === "object" ? input.bodies : {}) as Record<string, unknown>;

  const { list } = await targets(userId, searchId);
  const by = new Map(list.map((t) => [t.username, t]));
  const skipped: { username: string; why: string }[] = [];
  const rows: Record<string, unknown>[] = [];
  for (const u of wanted) {
    const t = by.get(u);
    if (!t) {
      skipped.push({ username: u, why: "Not on this results page" });
      continue;
    }
    if (t.contacted) {
      skipped.push({ username: u, why: "Already contacted" });
      continue;
    }
    if (t.no_email || !t.email) {
      skipped.push({ username: u, why: t.no_email ?? "No email" });
      continue;
    }
    const edited = typeof bodies[u] === "string" ? (bodies[u] as string).replace(/\r\n/g, "\n").trim() : "";
    if (edited.length > MAX_BODY) throw new UserError(`The email to @${u} is too long.`);
    if (typeof bodies[u] === "string" && edited.length < 20) throw new UserError(`The email to @${u} is too short.`);
    rows.push({
      user_id: userId,
      username: u,
      channel: "email",
      to_email: t.email,
      subject,
      body: edited || emailBody(offer, facts(t)),
      status: "queued",
    });
  }
  // the campaign row is made only after every email passed the checks (no empty campaigns from a rejected request)
  const campaign = rows.length ? await campaignFor(userId, searchId, offer, subject) : "";
  if (rows.length) {
    for (const r of rows) r.campaign_id = campaign;
    // ignoreDuplicates: a second click (or two tabs) can never queue the same creator twice
    const { error } = await admin().from("outreach_messages").upsert(rows, { onConflict: "user_id,username", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  return { campaign, queued: rows.length, skipped };
}

/** "Copy message + open Instagram": records that the brand took this creator's DM text (sent by hand). */
export async function recordInstagram(userId: string, searchId: string, input: { offer: unknown; subject: unknown; username: unknown; text: unknown }): Promise<void> {
  const offer = parseOffer(input.offer);
  const subject = parseSubject(input.subject, offer);
  const u = typeof input.username === "string" ? input.username : "";
  const text = typeof input.text === "string" ? input.text.trim().slice(0, MAX_BODY) : "";
  const { list } = await targets(userId, searchId);
  const t = list.find((x) => x.username === u);
  if (!t) throw new UserError("That creator is not on this results page.", 404);
  if (t.contacted) return;
  const campaign = await campaignFor(userId, searchId, offer, subject);
  const { error } = await admin()
    .from("outreach_messages")
    .upsert(
      { campaign_id: campaign, user_id: userId, username: u, channel: "instagram", subject, body: text || "(Instagram DM)", status: "copied", sent_at: now() },
      { onConflict: "user_id,username", ignoreDuplicates: true },
    );
  if (error) throw new Error(error.message);
}

/* ---------------- tracker ---------------- */

export type Tracked = {
  id: string;
  username: string;
  channel: "email" | "instagram";
  to_email: string | null;
  subject: string;
  body: string;
  status: string;
  error: string | null;
  sent_at: string | null;
  followup_due_at: string | null;
  followup_sent_at: string | null;
  replied_at: string | null;
  created_at: string;
};

export async function tracker(userId: string, searchId: string): Promise<Tracked[]> {
  const db = admin();
  const { data: camps } = await db.from("outreach_campaigns").select("id").eq("user_id", userId).eq("search_id", searchId);
  const ids = (camps ?? []).map((c) => c.id as string);
  if (!ids.length) return [];
  const { data, error } = await db
    .from("outreach_messages")
    .select("id,username,channel,to_email,subject,body,status,error,sent_at,followup_due_at,followup_sent_at,replied_at,created_at")
    .eq("user_id", userId)
    .in("campaign_id", ids)
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as Tracked[];
}

export async function brandSentToday(userId: string): Promise<number> {
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await admin()
    .from("outreach_messages")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("channel", "email")
    .gte("sent_at", since);
  return count ?? 0;
}

/** Tracker buttons: replied / stop follow-up / retry a failed email. */
export async function markMessage(userId: string, id: string, action: unknown): Promise<void> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new UserError("Not found.", 404);
  const db = admin();
  const { data: m } = await db.from("outreach_messages").select("id,status,channel").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!m) throw new UserError("Not found.", 404);
  let patch: Record<string, unknown>;
  if (action === "replied") patch = { status: "replied", replied_at: now(), followup_due_at: null };
  else if (action === "stop_followup") patch = { followup_due_at: null };
  else if (action === "retry" && m.status === "failed" && m.channel === "email") patch = { status: "queued", error: null };
  else throw new UserError("Bad request.");
  const { error } = await db.from("outreach_messages").update({ ...patch, updated_at: now() }).eq("id", id).eq("user_id", userId);
  if (error) throw new Error(error.message);
}

/* ---------------- sending ---------------- */

type Gmail = { email: string; access: string; fromName: string };

async function gmailFor(userId: string): Promise<Gmail | null> {
  const { data } = await admin().from("brand_gmail").select("email,token_enc").eq("user_id", userId).maybeSingle();
  const refresh = decryptToken(data?.token_enc as string | undefined);
  if (!data || !refresh) return null;
  const access = await accessToken(refresh);
  return { email: data.email as string, access, fromName: "" };
}

/** Still allowed to email this address / creator right now? (rules can change after queueing) */
async function stillAllowed(username: string, email: string): Promise<string | null> {
  const db = admin();
  const [{ data: opt }, { data: acc }, { data: del }] = await Promise.all([
    db.from("outreach_optout").select("email").eq("email", email).maybeSingle(),
    db.from("creator_accounts").select("offers_opt_in,paused").eq("username", username).maybeSingle(),
    db.from("creator_deletions").select("username").eq("username", username).eq("source", "creator").limit(1),
  ]);
  if (opt) return "opted_out";
  if (acc && (acc.paused || !acc.offers_opt_in)) return "creator turned off brand emails";
  if (del?.length) return "creator deleted their data";
  return null;
}

type Outcome = { sent: number; failed: number; waiting: number; stopped: string | null };

/**
 * Sends queued first emails (and, with followups, due follow-ups) for one brand or, from the cron, for every brand.
 * Stops before `deadline` (ms timestamp) so a Vercel function never times out halfway through a send.
 */
export async function sendDue(opts: { userId?: string; site: string; deadline: number; max: number; followups: boolean }): Promise<Outcome> {
  const db = admin();
  const out: Outcome = { sent: 0, failed: 0, waiting: 0, stopped: null };
  const host = new URL(opts.site).host;

  // 1. first emails
  let q = db.from("outreach_messages").select("id,user_id").eq("status", "queued").eq("channel", "email").order("created_at").limit(200);
  if (opts.userId) q = q.eq("user_id", opts.userId);
  if (fakeGmail()) q = q.like("to_email", TEST_ADDRESSES);
  const { data: queued } = await q;
  const byBrand = new Map<string, string[]>();
  for (const r of queued ?? []) byBrand.set(r.user_id as string, [...(byBrand.get(r.user_id as string) ?? []), r.id as string]);

  const gmails = new Map<string, Gmail | null>();
  const gmail = async (userId: string): Promise<Gmail | null> => {
    if (!gmails.has(userId)) {
      try {
        gmails.set(userId, await gmailFor(userId));
      } catch (e) {
        if (e instanceof GmailError && e.kind === "auth") await disconnectGmail(userId, false); // the brand reconnects
        gmails.set(userId, null);
      }
    }
    return gmails.get(userId) ?? null;
  };

  const handleError = async (userId: string, e: unknown): Promise<"stop" | "fail"> => {
    if (e instanceof GmailError && e.kind === "auth") {
      await disconnectGmail(userId, false);
      gmails.set(userId, null);
      out.stopped = "Gmail needs to be connected again.";
      return "stop";
    }
    if (e instanceof GmailError && e.kind === "limit") {
      out.stopped = "Gmail's sending limit was reached. The rest go out later.";
      return "stop";
    }
    return "fail";
  };

  for (const [userId, ids] of byBrand) {
    let room = NEW_PER_DAY - (await brandSentToday(userId));
    const g = await gmail(userId);
    if (!g) {
      out.waiting += ids.length;
      if (opts.userId) out.stopped ??= "Connect your Gmail to send.";
      continue;
    }
    for (const id of ids) {
      if (out.sent + out.failed >= opts.max || Date.now() > opts.deadline || room <= 0) {
        out.waiting += 1;
        if (room <= 0) out.stopped ??= `${NEW_PER_DAY} emails a day is the limit. The rest go out tomorrow.`;
        continue;
      }
      // claim: only one sender can move a row from queued to sending
      const { data: claimed } = await db
        .from("outreach_messages")
        .update({ status: "sending", updated_at: now() })
        .eq("id", id)
        .eq("status", "queued")
        .select("id,username,to_email,subject,body")
        .maybeSingle();
      if (!claimed) continue;
      const email = String(claimed.to_email ?? "");
      const block = await stillAllowed(claimed.username as string, email);
      if (block) {
        await db.from("outreach_messages").update({ status: block === "opted_out" ? "opted_out" : "failed", error: block === "opted_out" ? null : block, updated_at: now() }).eq("id", id);
        continue;
      }
      const { data: camp } = await db.from("outreach_messages").select("outreach_campaigns(offer)").eq("id", id).maybeSingle();
      const offer = ((camp as { outreach_campaigns?: { offer?: Offer } } | null)?.outreach_campaigns?.offer ?? null) as Offer | null;
      try {
        const res = await send(
          g.access,
          {
            fromName: offer ? `${offer.sender} from ${offer.brand}` : g.email,
            fromEmail: g.email,
            to: email,
            subject: claimed.subject as string,
            text: (claimed.body as string) + footer(optoutUrl(opts.site, email)),
            unsubscribeUrl: `${opts.site}/api/outreach/optout?t=${encodeURIComponent(optoutToken(email))}`,
          },
          host,
        );
        const sentAt = new Date();
        await db
          .from("outreach_messages")
          .update({
            status: "sent",
            error: null,
            gmail_id: res.id,
            thread_id: res.threadId,
            message_id: res.messageId,
            sent_at: sentAt.toISOString(),
            followup_due_at: new Date(sentAt.getTime() + FOLLOWUP_DAYS * 86400_000).toISOString(),
            updated_at: now(),
          })
          .eq("id", id);
        out.sent += 1;
        room -= 1;
      } catch (e) {
        const what = await handleError(userId, e);
        if (what === "stop") {
          await db.from("outreach_messages").update({ status: "queued", updated_at: now() }).eq("id", id);
          out.waiting += 1;
          break;
        }
        const recipient = e instanceof GmailError && e.kind === "recipient";
        await db
          .from("outreach_messages")
          .update({ status: "failed", error: recipient ? "Gmail could not deliver to this address." : "Gmail did not accept this email. Try again.", updated_at: now() })
          .eq("id", id);
        console.error("outreach send:", (e as Error).message);
        out.failed += 1;
      }
      await sleep(opts.userId ? GAP_MS : GAP_MS / 2);
    }
  }

  // 2. follow-ups (cron only)
  if (opts.followups) {
    let fq = db
      .from("outreach_messages")
      .select("id,user_id,username,to_email,subject,thread_id,message_id,outreach_campaigns(offer)")
      .eq("status", "sent")
      .eq("channel", "email")
      .is("followup_sent_at", null)
      .lte("followup_due_at", now())
      .order("followup_due_at")
      .limit(100);
    if (opts.userId) fq = fq.eq("user_id", opts.userId);
    if (fakeGmail()) fq = fq.like("to_email", TEST_ADDRESSES);
    const { data: due } = await fq;
    for (const m of (due ?? []) as unknown as {
      id: string;
      user_id: string;
      username: string;
      to_email: string;
      subject: string;
      thread_id: string | null;
      message_id: string | null;
      outreach_campaigns: { offer: Offer } | null;
    }[]) {
      if (out.sent + out.failed >= opts.max || Date.now() > opts.deadline) break;
      const g = await gmail(m.user_id);
      if (!g || !m.outreach_campaigns) continue;
      const { data: claimed } = await db
        .from("outreach_messages")
        .update({ followup_sent_at: now(), updated_at: now() })
        .eq("id", m.id)
        .is("followup_sent_at", null)
        .eq("status", "sent")
        .select("id")
        .maybeSingle();
      if (!claimed) continue;
      if (await stillAllowed(m.username, m.to_email)) {
        await db.from("outreach_messages").update({ followup_due_at: null, followup_sent_at: null }).eq("id", m.id);
        continue;
      }
      const offer = m.outreach_campaigns.offer;
      const { data: acc } = await db.from("creator_accounts").select("name").eq("username", m.username).maybeSingle();
      try {
        await send(
          g.access,
          {
            fromName: `${offer.sender} from ${offer.brand}`,
            fromEmail: g.email,
            to: m.to_email,
            subject: m.subject.startsWith("Re: ") ? m.subject : `Re: ${m.subject}`,
            text: followupBody(offer, { username: m.username, name: (acc?.name as string) ?? null }) + footer(optoutUrl(opts.site, m.to_email)),
            unsubscribeUrl: `${opts.site}/api/outreach/optout?t=${encodeURIComponent(optoutToken(m.to_email))}`,
            inReplyTo: m.message_id ?? undefined,
            threadId: m.thread_id ?? undefined,
          },
          host,
        );
        out.sent += 1;
      } catch (e) {
        const what = await handleError(m.user_id, e);
        // a limit or auth problem: try this follow-up again next run; anything else: give up on this follow-up
        if (what === "stop") await db.from("outreach_messages").update({ followup_sent_at: null }).eq("id", m.id);
        else await db.from("outreach_messages").update({ error: "The follow-up could not be sent." }).eq("id", m.id);
        console.error("outreach follow-up:", (e as Error).message);
        if (what === "stop") continue;
        out.failed += 1;
      }
      await sleep(GAP_MS / 2);
    }
  }

  // 3. a send that crashed halfway (function killed) stays "sending": after 15 minutes it is shown as failed with a
  //    note, never re-sent automatically (it may have gone out).
  let stale = db
    .from("outreach_messages")
    .update({ status: "failed", error: "Not sure this one went out. Check your Gmail Sent folder before retrying.", updated_at: now() })
    .eq("status", "sending")
    .lt("updated_at", new Date(Date.now() - 15 * 60_000).toISOString());
  if (fakeGmail()) stale = stale.like("to_email", TEST_ADDRESSES);
  await stale;
  return out;
}

/* ---------------- opt-out ---------------- */

export async function optOut(email: string): Promise<void> {
  const db = admin();
  const e = email.toLowerCase();
  const { error } = await db.from("outreach_optout").upsert({ email: e }, { onConflict: "email", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
  await db.from("outreach_messages").update({ status: "opted_out", updated_at: now() }).eq("to_email", e).eq("status", "queued");
  await db.from("outreach_messages").update({ followup_due_at: null, updated_at: now() }).eq("to_email", e).is("followup_sent_at", null);
}

export async function isOptedOut(email: string): Promise<boolean> {
  const { data } = await admin().from("outreach_optout").select("email").eq("email", email.toLowerCase()).maybeSingle();
  return Boolean(data);
}
