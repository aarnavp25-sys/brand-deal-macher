"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Status = "queued" | "scraping" | "profiling" | "listed" | "review" | "rejected" | "already_listed";
type Submission = { id: string; username: string; status: Status; reason: string | null; created_at: string; decided_at: string | null };

const IN_FLIGHT: Status[] = ["queued", "scraping", "profiling"];
const STEPS: { status: Status; label: string }[] = [
  { status: "queued", label: "In line" },
  { status: "scraping", label: "Reading profile and reels" },
  { status: "profiling", label: "Watching their reels" },
];

const FINAL: Record<string, { label: string; tone: string; note: string }> = {
  listed: { label: "Listed", tone: "text-ok", note: "Brands can find this creator now. Thanks for adding them!" },
  already_listed: { label: "Already on Kindred", tone: "text-ok", note: "Brands can already find this creator." },
  review: { label: "In review", tone: "text-warn", note: "We're double-checking this one by hand. Usually within a day." },
  rejected: { label: "Not listed", tone: "text-accent-text", note: "" },
};

/** "Add a creator": a handle box and the list of creators this user added, updated live while they are checked. */
export function AddCreator({ initial }: { initial: Submission[] }) {
  const router = useRouter();
  const [items, setItems] = useState<Submission[]>(initial);
  const [handle, setHandle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const waiting = items.some((s) => IN_FLIGHT.includes(s.status));

  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(async () => {
      const r = await fetch("/api/creators", { cache: "no-store" });
      if (r.status === 401) return router.replace("/login?next=/add-creator");
      const j = await r.json().catch(() => null);
      if (r.ok && j?.submissions) setItems(j.submissions);
    }, 5000);
    return () => clearInterval(t);
  }, [waiting, router]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!handle.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/creators", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) return router.replace("/login?next=/add-creator");
      if (!r.ok || !j.submission) {
        setError(j.error ?? "Could not add that creator. Please try again.");
        return;
      }
      const s = j.submission as Submission;
      setItems((prev) => [s, ...prev.filter((p) => p.id !== s.id)]);
      setHandle("");
      inputRef.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-10">
      <form onSubmit={add} className="card p-6 md:p-8">
        <label htmlFor="handle" className="display text-xl font-bold md:text-2xl">
          Their Instagram handle
        </label>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="field flex h-12 flex-1 items-center gap-1 px-4 focus-within:outline focus-within:outline-2 focus-within:outline-accent">
            <span className="text-muted" aria-hidden>@</span>
            <input
              ref={inputRef}
              id="handle"
              name="handle"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={120}
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="creator.name or their profile link"
              className="composer-input h-full min-w-0 flex-1 bg-transparent text-base outline-none"
            />
          </div>
          <button type="submit" disabled={busy || !handle.trim()} className="btn btn-primary h-12 px-7 text-base">
            {busy ? "Adding..." : "Add creator"}
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm text-accent-text">
            {error}
          </p>
        )}
        <p className="mt-4 text-sm leading-relaxed text-muted">
          We list creators who are India-based, have 5K to 100K followers, posted a reel in the last 45 days, and run a real
          creator account (not a shop or a page). You can add 5 a day.
        </p>
      </form>

      <section aria-live="polite">
        <h2 className="display text-2xl font-bold">Creators you added</h2>
        {items.length === 0 ? (
          <div className="card mt-5 p-7">
            <p className="font-semibold">Nobody yet</p>
            <p className="mt-1 text-muted">Add a handle above. We check their profile and their last 12 reels, then list them if they fit.</p>
          </div>
        ) : (
          <ul className="mt-5 grid gap-3">
            {items.map((s) => (
              <Row key={s.id} s={s} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Row({ s }: { s: Submission }) {
  const live = IN_FLIGHT.includes(s.status);
  const fin = FINAL[s.status];
  const at = STEPS.findIndex((x) => x.status === s.status);
  return (
    <li className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <a
          href={`https://www.instagram.com/${encodeURIComponent(s.username)}/`}
          target="_blank"
          rel="noopener noreferrer"
          className="truncate text-lg font-semibold hover:text-accent-text"
        >
          @{s.username}
        </a>
        <p className="mt-1 text-sm text-muted">
          {s.status === "queued"
            ? "Waiting in line. Usually checked within 15 minutes."
            : live
              ? "Checking now. This usually takes 10 to 15 minutes."
              : s.reason || fin?.note}
        </p>
      </div>
      {live ? (
        <ol className="flex shrink-0 items-center gap-2 text-xs" aria-label="Progress">
          {STEPS.map((x, i) => (
            <li
              key={x.status}
              className={`rounded-full px-3 py-1.5 ${i < at ? "bg-ink text-bg" : i === at ? "bg-accent text-accent-ink" : "border border-line text-muted"}`}
              aria-current={i === at ? "step" : undefined}
            >
              {x.label}
            </li>
          ))}
        </ol>
      ) : (
        <span className={`shrink-0 text-sm font-semibold ${fin?.tone ?? ""}`}>{fin?.label ?? s.status}</span>
      )}
    </li>
  );
}
