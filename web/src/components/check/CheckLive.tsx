"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { CheckState } from "@/lib/check";

const POLL_MS = 3000;

const STEPS = [
  { key: "queued", label: "In line" },
  { key: "numbers", label: "Reading profile and numbers" },
  { key: "ai", label: "AI watching their reels" },
  { key: "done", label: "Report ready" },
] as const;

/** Changes whenever the page has something new to show (a stage finished), which triggers a server refresh. */
function stateKey(s: CheckState): string {
  return `${s.state}:${s.state === "working" ? `${s.stage}:${s.numbersReady}` : s.state === "ready" ? s.ai : ""}`;
}

function stepIndex(s: CheckState): number {
  if (s.state === "ready") return s.ai === "done" ? 3 : 2;
  if (s.state !== "working") return 0;
  return s.stage === "queued" ? 0 : s.stage === "numbers" ? 1 : 2;
}

/**
 * Starts the check when the handle is new, then polls GET /api/check/:username while the Mac worker runs and refreshes
 * the server-rendered report when a stage lands (numbers first, then the AI part). Also the "Refresh numbers" button.
 * The page gives it a key from the state, so a refreshed server state remounts it with fresh values.
 */
export function CheckLive({ initial }: { initial: CheckState }) {
  const router = useRouter();
  const [s, setS] = useState<CheckState>(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);
  const seen = useRef(stateKey(initial));

  async function start(refresh = false) {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle: initial.username, refresh }),
      });
      if (r.status === 401) return router.replace(`/login?next=/check/${initial.username}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Couldn't start the check.");
      setS(j as CheckState);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (initial.state === "new" && !started.current) {
      started.current = true;
      void start();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial.state]);

  useEffect(() => {
    if (s.state !== "working") return;
    const t = setInterval(async () => {
      try {
        const r = await fetch(`/api/check/${encodeURIComponent(s.username)}`, { cache: "no-store" });
        if (!r.ok) return;
        const j = (await r.json()) as CheckState;
        setS(j);
        const key = stateKey(j);
        if (key !== seen.current) {
          seen.current = key;
          router.refresh();
        }
      } catch {}
    }, POLL_MS);
    return () => clearInterval(t);
  }, [s, router]);

  if (s.state === "unavailable") {
    return (
      <div role="status" className="card mt-6 border-accent/40 p-6">
        <p className="font-semibold">Can&rsquo;t check @{s.username}</p>
        <p className="mt-1 text-muted">{s.reason}</p>
      </div>
    );
  }

  if (s.state === "ready" && s.ai === "done") {
    return (
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => start(true)} disabled={busy} className="btn btn-ghost h-9 px-4 text-sm">
          {busy ? "Starting…" : "Refresh numbers"}
        </button>
        {error && <p className="text-sm text-accent-text">{error}</p>}
      </div>
    );
  }

  const at = stepIndex(s);
  return (
    <div role="status" aria-live="polite" className="card mt-6 p-6">
      <p className="font-semibold">
        {s.state === "ready" ? "Numbers are in. The AI hasn't watched their reels yet." : `Checking @${s.username}…`}
      </p>
      <p className="mt-1 text-sm text-muted">
        Numbers show up first, in about 2 minutes; the AI part takes 1 to 3 minutes more. You can stay on this page.
      </p>
      <ol className="mt-5 grid gap-3 sm:grid-cols-4">
        {STEPS.map((st, i) => {
          const done = i < at || (i === at && s.state === "ready" && i === 3);
          const now = i === at && !(s.state === "ready" && i === 3);
          return (
            <li key={st.key} className="flex items-center gap-3 sm:flex-col sm:items-start">
              <span
                className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  done ? "bg-ok text-white" : now ? "bg-accent text-accent-ink" : "bg-surface-2 text-muted"
                }`}
                aria-hidden
              >
                {done ? "✓" : i + 1}
              </span>
              <span className={`text-sm ${now ? "font-semibold" : done ? "" : "text-muted"}`}>
                {st.label}
                {now && <span className="check-dots" aria-hidden />}
              </span>
            </li>
          );
        })}
      </ol>
      {s.state === "ready" && s.ai === "none" && s.note && (
        <p className="mt-4 text-sm">
          <span className="text-muted">Why the AI part didn&rsquo;t run:</span> {s.note}
        </p>
      )}
      {s.state === "ready" && s.ai === "none" && !s.note && (
        <button type="button" onClick={() => start(true)} disabled={busy} className="btn btn-ghost mt-5 h-9 px-4 text-sm">
          {busy ? "Starting…" : "Run the full check"}
        </button>
      )}
      {error && <p className="mt-3 text-sm text-accent-text">{error}</p>}
    </div>
  );
}
