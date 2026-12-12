"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

/** The dashboard's "Start a new search" button (user, 2026-12-11: a button, not a chat box on the dashboard).
 *  It creates the search right here and opens its chat, skipping the /find hop and its loading skeleton. */
export function NewSearchButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/searches", { method: "POST" });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.id) return router.push(`/find/${j.id}`);
      if (r.status === 401) return router.push("/login?next=/dashboard");
      setError(j.error ?? "Could not start a search. Please try again.");
    } catch {
      setError("Could not start a search. Please check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <div className="mt-7">
      <button
        type="button"
        onClick={start}
        disabled={busy}
        aria-busy={busy}
        className="btn btn-primary h-14 rounded-[4px] px-8 text-[17px] disabled:opacity-80"
      >
        {busy ? "Starting…" : "Start a new search"} <span aria-hidden>→</span>
      </button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-accent-text">
          {error}
        </p>
      )}
    </div>
  );
}
