"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Form = {
  contact_email: string;
  contact_whatsapp: string;
  offers_opt_in: boolean;
  open_to_barter: boolean;
  show_audience: boolean;
  paused: boolean;
  content: string[];
  languages: string[];
};

async function post(path: string, body?: unknown): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  const r = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: r.ok, data };
}

/** Settings the creator controls: contact, offers, audience consent, "creator says", refresh, pause, delete, sign out. */
export function CreatorDashboard({
  initial,
  categories,
  languages,
  connected,
}: {
  initial: Form;
  categories: string[];
  languages: { id: string; label: string }[];
  connected: boolean;
}) {
  const router = useRouter();
  // Facebook's login redirect leaves "#_=_" on the address; remove it.
  useEffect(() => {
    if (window.location.hash === "#_=_") history.replaceState(null, "", window.location.pathname + window.location.search);
  }, []);
  const [f, setF] = useState<Form>(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const toggle = (key: "content" | "languages", v: string) =>
    setF((p) => ({ ...p, [key]: p[key].includes(v) ? p[key].filter((x) => x !== v) : [...p[key], v] }));

  async function run(name: string, fn: () => Promise<{ ok: boolean; data: Record<string, unknown> }>, okText: string) {
    setBusy(name);
    setNote(null);
    const r = await fn();
    setBusy(null);
    if (r.data.error === "Please sign in with Instagram again.") return router.replace("/creators");
    setNote(r.ok ? { text: okText } : { text: String(r.data.error ?? "That didn't work. Try again."), bad: true });
    if (r.ok) router.refresh();
  }

  const save = (patch?: Partial<Form>) => {
    const next = { ...f, ...patch };
    if (patch) setF(next);
    return run("save", () => post("/api/creator/settings", next), "Saved.");
  };

  return (
    <div className="mt-5 grid gap-5 md:grid-cols-2">
      <section className="card p-6">
        <h2 className="label">Contact & offers</h2>
        <label className="mt-4 block text-sm font-semibold" htmlFor="c-email">Email brands can see</label>
        <input
          id="c-email"
          type="email"
          className="field mt-1.5 h-11 w-full px-3"
          placeholder="collabs@yourmail.com"
          value={f.contact_email}
          onChange={(e) => setF({ ...f, contact_email: e.target.value })}
        />
        <label className="mt-4 block text-sm font-semibold" htmlFor="c-wa">WhatsApp (optional)</label>
        <div className="mt-1.5 flex items-center gap-2">
          <span className="text-muted">+91</span>
          <input
            id="c-wa"
            inputMode="numeric"
            className="field h-11 w-full px-3"
            placeholder="98765 43210"
            value={f.contact_whatsapp}
            onChange={(e) => setF({ ...f, contact_whatsapp: e.target.value })}
          />
        </div>
        <label className="mt-4 flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 size-4 accent-[var(--accent)]" checked={f.offers_opt_in} onChange={(e) => setF({ ...f, offers_opt_in: e.target.checked })} />
          <span>Send me brand offers by email. You can turn this off any time.</span>
        </label>
        <label className="mt-3 flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 size-4 accent-[var(--accent)]" checked={f.open_to_barter} onChange={(e) => setF({ ...f, open_to_barter: e.target.checked })} />
          <span>
            I&rsquo;m open to barter collabs: free products in exchange for content. Brands see &ldquo;Open to barter&rdquo; on your profile.
          </span>
        </label>
        <label className="mt-3 flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 size-4 accent-[var(--accent)]" checked={f.show_audience} onChange={(e) => setF({ ...f, show_audience: e.target.checked })} />
          <span>Show my Instagram audience (age, gender, cities) to brands. Off until you turn it on.</span>
        </label>
      </section>

      <section className="card p-6">
        <h2 className="label">About your content (optional)</h2>
        <p className="mt-2 text-sm text-muted">Brands still see you by what your reels show. This only adds your own words.</p>
        <p className="mt-4 text-sm font-semibold">What you make</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {categories.map((c) => (
            <button key={c} type="button" className="chip" aria-pressed={f.content.includes(c)} onClick={() => toggle("content", c)}>
              {c}
            </button>
          ))}
        </div>
        <p className="mt-4 text-sm font-semibold">Languages you speak in</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {languages.map((l) => (
            <button key={l.id} type="button" className="chip" aria-pressed={f.languages.includes(l.id)} onClick={() => toggle("languages", l.id)}>
              {l.label}
            </button>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3 md:col-span-2">
        <button type="button" className="btn btn-primary h-11 px-6" disabled={busy !== null} onClick={() => save()}>
          {busy === "save" ? "Saving…" : "Save"}
        </button>
        {connected && (
          <button
            type="button"
            className="btn btn-ghost h-11 px-5"
            disabled={busy !== null}
            onClick={() => run("refresh", () => post("/api/creator/refresh"), "Updated from Instagram.")}
          >
            {busy === "refresh" ? "Updating…" : "Update from Instagram"}
          </button>
        )}
        {note && (
          <p role="status" className={`text-sm ${note.bad ? "text-accent-text" : "text-ok"}`}>
            {note.text}
          </p>
        )}
      </div>

      <section className="card p-6 md:col-span-2">
        <h2 className="label">Your listing</h2>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-ghost h-10 px-5" disabled={busy !== null} onClick={() => save({ paused: !f.paused })}>
            {f.paused ? "Show me to brands again" : "Pause: hide me from brands"}
          </button>
          <button
            type="button"
            className="btn btn-ghost h-10 px-5"
            disabled={busy !== null}
            onClick={async () => {
              await post("/api/creator/logout");
              router.replace("/creators");
            }}
          >
            Sign out
          </button>
          {!confirmDelete ? (
            <button type="button" className="text-sm text-muted underline hover:text-ink" onClick={() => setConfirmDelete(true)}>
              Delete my data
            </button>
          ) : (
            <span className="flex flex-wrap items-center gap-2 text-sm">
              <span>Delete your Kindred account and hide you from brands?</span>
              <button
                type="button"
                className="btn h-9 bg-accent px-4 text-sm text-accent-ink"
                disabled={busy !== null}
                onClick={async () => {
                  setBusy("delete");
                  const r = await post("/api/creator/delete");
                  setBusy(null);
                  if (r.ok) router.replace(`/creator/deletion?code=${encodeURIComponent(String(r.data.code))}`);
                  else setNote({ text: String(r.data.error ?? "That didn't work."), bad: true });
                }}
              >
                Yes, delete
              </button>
              <button type="button" className="text-muted underline" onClick={() => setConfirmDelete(false)}>
                Cancel
              </button>
            </span>
          )}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted">
          Deleting removes your Instagram connection, audience numbers, contact and settings, and keeps you off brand
          results. To also remove Kindred from Instagram, open Instagram → Settings → Website permissions → Apps and websites.
        </p>
      </section>
    </div>
  );
}
