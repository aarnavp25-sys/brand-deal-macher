"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { KINDS, MAX_BODY, type Offer, OfferSchema, dmText, emailBody, subjectFor } from "@/lib/outreach/compose";
import { dateShort } from "@/lib/format";

type Target = {
  username: string;
  email: string | null;
  name: string | null;
  reel: string | null;
  no_email: string | null;
  contacted: { channel: "email" | "instagram"; status: string; at: string } | null;
};
type Tracked = {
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
};
type State = { gmail: { email: string } | null; targets: Target[]; messages: Tracked[]; sent_today: number; per_day: number };
type Draft = { brand: string; sender: string; website: string; product: string; kind: Offer["kind"]; budget: string; deliverables: string; timeline: string };

const GMAIL_NOTE: Record<string, string> = {
  connected: "Gmail connected. You can send now.",
  cancelled: "Gmail was not connected. Connect again when you're ready.",
  no_send: "Google did not give permission to send email. Connect again and keep the \"Send email on your behalf\" box ticked.",
  failed: "Could not connect Gmail. Please try again.",
  expired: "That took too long. Please connect again.",
  setup: "Sending from Gmail is not switched on yet. You can still copy messages for Instagram below.",
};

const STATUS: Record<string, [string, string]> = {
  queued: ["Waiting to send", "text-muted"],
  sending: ["Sending", "text-muted"],
  sent: ["Sent", "text-ok"],
  failed: ["Not sent", "text-accent-text"],
  replied: ["Replied", "text-ok"],
  opted_out: ["Opted out", "text-muted"],
  copied: ["Copied for Instagram", "text-muted"],
};

export function Outreach({
  searchId,
  initial,
  defaults,
  setup,
  gmailResult,
  preselect = [],
}: {
  searchId: string;
  initial: State;
  defaults: Omit<Draft, "timeline">;
  setup: boolean;
  gmailResult: string | null;
  /** creators the chat agent pre-selected (?pick=); the brand can untick them */
  preselect?: string[];
}) {
  const router = useRouter();
  const [s, setS] = useState<State>(initial);
  const [d, setD] = useState<Draft>({ ...defaults, timeline: "" });
  const [subject, setSubject] = useState<string | null>(null); // null = automatic from the offer
  const [picked, setPicked] = useState<Set<string>>(() => new Set(preselect));
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  // kept in state: the address bar is cleaned right away, the note stays until the page is left
  const [note] = useState(gmailResult ? (GMAIL_NOTE[gmailResult] ?? null) : null);

  // the ?gmail=... note is shown once; the address bar is cleaned so a reload does not show it again
  useEffect(() => {
    if (gmailResult) router.replace(`/results/${searchId}/contact`, { scroll: false });
  }, [gmailResult, router, searchId]);

  const parsed = OfferSchema.safeParse(d);
  const offer: Offer | null = parsed.success ? parsed.data : null;
  const offerError = parsed.success ? null : parsed.error.issues[0]?.message ?? null;
  const subj = subject ?? subjectFor({ brand: d.brand.trim(), kind: d.kind });

  const emailable = useMemo(() => s.targets.filter((t) => !t.contacted && !t.no_email && t.email), [s.targets]);
  const others = useMemo(() => s.targets.filter((t) => !t.contacted && (t.no_email || !t.email)), [s.targets]);
  const chosen = emailable.filter((t) => picked.has(t.username));
  const waiting = s.messages.filter((m) => m.status === "queued").length;
  const room = Math.max(0, s.per_day - s.sent_today);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const bodyFor = (t: Target) => edits[t.username] ?? (offer ? emailBody(offer, t) : "");

  async function refresh() {
    const r = await fetch(`/api/outreach/search/${searchId}`, { cache: "no-store" });
    if (r.status === 401) return router.replace(`/login?next=/results/${searchId}/contact`);
    const j = await r.json().catch(() => null);
    if (r.ok && j) setS(j as State);
  }

  async function post(path: string, body: unknown) {
    const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
    if (r.status === 401) {
      router.replace(`/login?next=/results/${searchId}/contact`);
      throw new Error("signed out");
    }
    const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    if (!r.ok) throw new Error((j.error as string) ?? "Something went wrong. Please try again.");
    return j;
  }

  async function sendLoop() {
    let rounds = 0;
    let total = 0;
    while (rounds++ < 20) {
      const j = (await post(`/api/outreach/search/${searchId}/send`, {})) as { sent: number; failed: number; waiting: number; stopped: string | null; messages: Tracked[] };
      total += j.sent;
      setS((x) => ({ ...x, messages: j.messages }));
      setProgress(`${total} sent${j.waiting ? `, ${j.waiting} waiting` : ""}...`);
      if (j.stopped) {
        setError(j.stopped);
        break;
      }
      if (!j.waiting || (j.sent === 0 && j.failed === 0)) break;
    }
    await refresh();
    setProgress(null);
  }

  async function sendAll() {
    if (!offer || !chosen.length || busy) return;
    setBusy(true);
    setError(null);
    try {
      const bodies: Record<string, string> = {};
      for (const t of chosen) if (edits[t.username] !== undefined) bodies[t.username] = edits[t.username];
      setProgress("Preparing...");
      const j = (await post(`/api/outreach/search/${searchId}`, { offer, subject: subj, usernames: chosen.map((t) => t.username), bodies })) as {
        queued: number;
        skipped: { username: string; why: string }[];
      };
      if (j.skipped?.length) setError(`Skipped: ${j.skipped.map((x) => `@${x.username} (${x.why.toLowerCase()})`).join(", ")}`);
      setPicked(new Set());
      setEdits({});
      await refresh();
      if (j.queued) await sendLoop();
    } catch (e) {
      if ((e as Error).message !== "signed out") setError((e as Error).message);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  async function resume() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await sendLoop();
    } catch (e) {
      if ((e as Error).message !== "signed out") setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copyDm(t: Target) {
    if (!offer) {
      setError(offerError ?? "Fill in your offer first.");
      return;
    }
    const text = dmText(offer, t, s.gmail?.email);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setError("Could not copy. Select the text in the preview and copy it by hand.");
      setOpen(t.username);
      return;
    }
    setCopied(t.username);
    window.open(`https://www.instagram.com/${encodeURIComponent(t.username)}/`, "_blank", "noopener,noreferrer");
    try {
      await post(`/api/outreach/search/${searchId}/instagram`, { offer, subject: subj, username: t.username, text });
      await refresh();
    } catch (e) {
      if ((e as Error).message !== "signed out") setError((e as Error).message);
    }
  }

  async function act(id: string, action: "replied" | "stop_followup" | "retry") {
    setError(null);
    try {
      await post(`/api/outreach/messages/${id}`, { action });
      await refresh();
      if (action === "retry") await resume();
    } catch (e) {
      if ((e as Error).message !== "signed out") setError((e as Error).message);
    }
  }

  async function disconnect() {
    if (!confirm("Disconnect Gmail? Emails waiting to be sent stay waiting until you connect again.")) return;
    try {
      await post("/api/outreach/google/disconnect", {});
      await refresh();
    } catch (e) {
      if ((e as Error).message !== "signed out") setError((e as Error).message);
    }
  }

  const connectHref = `/api/outreach/google/start?next=${encodeURIComponent(`/results/${searchId}/contact`)}`;

  return (
    <div className="mt-8 grid gap-8">
      {/* 1. Gmail */}
      <section className="rounded-[16px] bg-espresso p-6 text-espresso-ink md:p-8" aria-labelledby="o-gmail">
        <p className="text-sm font-semibold text-accent">Step 1</p>
        <h2 id="o-gmail" className="display mt-1 text-2xl font-bold">
          Send from your Gmail
        </h2>
        {note && (
          <p role="status" className="mt-3 rounded-[12px] bg-white/10 px-3 py-2 text-sm font-semibold">
            {note}
          </p>
        )}
        {s.gmail ? (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-white/10 px-4 py-2 text-sm">
              <span className="text-accent" aria-hidden>
                ✓{" "}
              </span>
              Sending as <span className="font-semibold break-all">{s.gmail.email}</span>
            </span>
            <button type="button" onClick={disconnect} className="text-sm opacity-75 underline-offset-2 hover:underline hover:opacity-100">
              Disconnect
            </button>
          </div>
        ) : setup ? (
          <div className="mt-4">
            <a href={connectHref} className="btn btn-accent inline-flex h-12 items-center px-7 text-base">
              Connect Gmail
            </a>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed opacity-80">
              Google asks you to allow &ldquo;Send email on your behalf&rdquo;. Kindred can only send the emails you approve here; it
              can never read your inbox. If Google says the app isn&rsquo;t verified yet, tap Advanced, then Go to Kindred.
            </p>
          </div>
        ) : (
          <p className="mt-4 text-sm opacity-80">Sending from Gmail is not switched on yet. You can still copy messages for Instagram below.</p>
        )}
      </section>

      {/* 2. Offer */}
      <section className="card p-6 md:p-8" aria-labelledby="o-offer">
        <p className="text-sm font-semibold text-accent-text">Step 2</p>
        <h2 id="o-offer" className="display mt-1 text-2xl font-bold">
          Your offer
        </h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Field label="Brand name" value={d.brand} onChange={(v) => set("brand", v)} max={60} placeholder="e.g. Glow & Co" />
          <Field label="Your name" value={d.sender} onChange={(v) => set("sender", v)} max={60} placeholder="e.g. Riya" />
          <Field label="Product they would feature" value={d.product} onChange={(v) => set("product", v)} max={120} placeholder="e.g. vitamin C face serum" />
          <Field label="Website or Instagram (optional)" value={d.website} onChange={(v) => set("website", v)} max={120} placeholder="e.g. glowandco.in" />
        </div>
        <fieldset className="mt-5">
          <legend className="text-sm font-semibold">Payment</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {KINDS.map((k) => (
              <button key={k.value} type="button" aria-pressed={d.kind === k.value} onClick={() => set("kind", k.value)} className="chip">
                {k.label}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {d.kind !== "barter" && <Field label="Budget (optional)" value={d.budget} onChange={(v) => set("budget", v)} max={80} placeholder="e.g. ₹3,000–5,000 per reel" />}
          <Field label="What you want" value={d.deliverables} onChange={(v) => set("deliverables", v)} max={200} placeholder="e.g. 1 reel + 2 stories" />
          <Field label="Timeline (optional)" value={d.timeline} onChange={(v) => set("timeline", v)} max={80} placeholder="e.g. post within 2 weeks" />
          <Field label="Email subject" value={subj} onChange={(v) => setSubject(v)} max={150} />
        </div>
      </section>

      {/* 3. Creators */}
      <section className="card p-6 md:p-8" aria-labelledby="o-creators">
        <p className="text-sm font-semibold text-accent-text">Step 3</p>
        <h2 id="o-creators" className="display mt-1 text-2xl font-bold">
          Pick creators and check each email
        </h2>
        {emailable.length === 0 && others.length === 0 ? (
          <p className="mt-4 text-muted">You have contacted every creator on this page. Their status is below.</p>
        ) : (
          <>
            {emailable.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
                <button
                  type="button"
                  className="chip"
                  aria-pressed={chosen.length === emailable.length}
                  onClick={() => setPicked(chosen.length === emailable.length ? new Set() : new Set(emailable.map((t) => t.username)))}
                >
                  {chosen.length === emailable.length ? "Clear all" : `Select all with email (${emailable.length})`}
                </button>
                <span className="text-muted">
                  {chosen.length} picked · you can send <span className="num-apple">{room}</span> more today
                </span>
              </div>
            )}
            <ul className="mt-4 grid gap-3">
              {[...emailable, ...others].map((t) => {
                const can = !t.no_email && Boolean(t.email);
                const isOpen = open === t.username;
                return (
                  <li key={t.username} className="rounded-[14px] border border-line bg-surface p-4">
                    <div className="flex flex-wrap items-center gap-3">
                      {can ? (
                        <input
                          type="checkbox"
                          aria-label={`Email @${t.username}`}
                          className="size-5 accent-[var(--accent)]"
                          checked={picked.has(t.username)}
                          onChange={(e) => {
                            const n = new Set(picked);
                            if (e.target.checked) n.add(t.username);
                            else n.delete(t.username);
                            setPicked(n);
                          }}
                        />
                      ) : (
                        <span className="size-5" aria-hidden />
                      )}
                      <div className="min-w-0 flex-1">
                        <a href={`https://www.instagram.com/${encodeURIComponent(t.username)}/`} target="_blank" rel="noopener noreferrer" className="font-semibold hover:text-accent-text">
                          @{t.username}
                        </a>
                        <p className="text-sm text-muted [overflow-wrap:anywhere]">{can ? t.email : t.no_email}</p>
                      </div>
                      {can && (
                        <button type="button" className="chip" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : t.username)}>
                          {isOpen ? "Hide email" : edits[t.username] !== undefined ? "Edited · view" : "View email"}
                        </button>
                      )}
                      <button type="button" className="chip" onClick={() => copyDm(t)} title="Copies a short message and opens their Instagram; you send it from your own account">
                        {copied === t.username ? "Copied ✓" : "Copy DM + open Instagram"}
                      </button>
                    </div>
                    {isOpen && !offer && can && <p className="mt-3 text-sm text-warn">{offerError} Then the email shows here.</p>}
                    {isOpen && offer && can && (
                      <div className="mt-4">
                        <p className="text-sm">
                          <span className="text-muted">Subject</span> {subj}
                        </p>
                        <textarea
                          aria-label={`Email to @${t.username}`}
                          className="field mt-2 min-h-[400px] w-full p-3 text-[15px] leading-relaxed"
                          maxLength={MAX_BODY}
                          value={bodyFor(t)}
                          onChange={(e) => setEdits((x) => ({ ...x, [t.username]: e.target.value }))}
                        />
                        <p className="mt-2 text-xs leading-relaxed text-muted">
                          Added under every email: &ldquo;Sent via Kindred, a platform that helps brands find Instagram creators.&rdquo; and
                          an unsubscribe link.
                          {edits[t.username] !== undefined && (
                            <>
                              {" "}
                              <button
                                type="button"
                                className="font-semibold text-accent-text hover:underline"
                                onClick={() =>
                                  setEdits((x) => {
                                    const n = { ...x };
                                    delete n[t.username];
                                    return n;
                                  })
                                }
                              >
                                Undo my edits
                              </button>
                            </>
                          )}
                        </p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {emailable.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button type="button" onClick={sendAll} disabled={busy || !offer || !chosen.length || !s.gmail || room === 0} className="btn btn-accent h-12 px-7 text-base">
            {busy ? "Sending..." : `Send ${chosen.length || ""} email${chosen.length === 1 ? "" : "s"}`.replace("  ", " ")}
          </button>
          {progress && (
            <span role="status" className="text-sm text-muted">
              {progress}
            </span>
          )}
          {!busy && offerError && chosen.length > 0 && <span className="text-sm text-warn">{offerError}</span>}
          {!busy && !s.gmail && chosen.length > 0 && <span className="text-sm text-warn">Connect Gmail in step 1 first.</span>}
        </div>
        )}
        <p className="mt-3 max-w-2xl text-xs leading-relaxed text-muted">
          Emails go out from your Gmail about a second apart, up to {s.per_day} a day. If a creator doesn&rsquo;t reply, one short
          follow-up goes 3 days later in the same thread. Tap &ldquo;They replied&rdquo; below to stop it. Each creator gets only one
          email from you.
        </p>
        {error && (
          <p role="alert" className="mt-3 text-sm text-accent-text">
            {error}
          </p>
        )}
      </section>

      {/* Tracker */}
      {s.messages.length > 0 && (
        <section aria-labelledby="o-sent">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="o-sent" className="display text-2xl font-bold">
              Contacted <span className="num-apple text-muted">{s.messages.length}</span>
            </h2>
            {waiting > 0 && s.gmail && (
              <button type="button" onClick={resume} disabled={busy} className="btn btn-primary h-10 px-5 text-sm">
                Send {waiting} waiting
              </button>
            )}
          </div>
          <ul className="mt-4 grid gap-3">
            {s.messages.map((m) => {
              const [label, tone] = STATUS[m.status] ?? [m.status, "text-muted"];
              return (
                <li key={m.id} className="card flex flex-col gap-3 p-4 md:flex-row md:items-center">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      @{m.username} <span className="text-sm font-normal text-muted">· {m.channel === "email" ? m.to_email : "Instagram DM"}</span>
                    </p>
                    <p className="text-sm">
                      <span className={`font-semibold ${tone}`}>{label}</span>
                      {m.sent_at && m.status !== "queued" && <span className="text-muted"> · {dateShort(m.sent_at)}</span>}
                      {m.channel === "email" && m.status === "sent" && (
                        <span className="text-muted">
                          {m.followup_sent_at ? " · follow-up sent" : m.followup_due_at ? ` · follow-up on ${dateShort(m.followup_due_at)}` : " · no follow-up"}
                        </span>
                      )}
                      {m.error && <span className="text-accent-text"> · {m.error}</span>}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(m.status === "sent" || m.status === "copied") && (
                      <button type="button" className="chip" onClick={() => act(m.id, "replied")}>
                        They replied
                      </button>
                    )}
                    {m.status === "sent" && m.followup_due_at && !m.followup_sent_at && (
                      <button type="button" className="chip" onClick={() => act(m.id, "stop_followup")}>
                        No follow-up
                      </button>
                    )}
                    {m.status === "failed" && m.channel === "email" && s.gmail && (
                      <button type="button" className="chip" onClick={() => act(m.id, "retry")}>
                        Try again
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

function Field({ label, value, onChange, max, placeholder }: { label: string; value: string; onChange: (v: string) => void; max: number; placeholder?: string }) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-semibold">{label}</span>
      <input className="field h-11 w-full px-3 text-base" value={value} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
