"use client";
import { useState } from "react";

export function OptoutButton({ token, done: initial }: { token: string; done: boolean }) {
  const [done, setDone] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (done) {
    return (
      <p role="status" className="mt-6 rounded-[12px] bg-surface-2 p-4 leading-relaxed">
        <span className="font-semibold text-ok">Done.</span> No brand will email this address through Kindred again. Brands
        can still find your public Instagram on Kindred.
      </p>
    );
  }
  async function stop() {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(`/api/outreach/optout?t=${encodeURIComponent(token)}`, { method: "POST" });
      if (r.ok) setDone(true);
      else setError(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mt-6">
      <button type="button" onClick={stop} disabled={busy} className="btn btn-primary h-12 px-7 text-base">
        {busy ? "Stopping..." : "Stop brand emails"}
      </button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-accent-text">
          {error}
        </p>
      )}
    </div>
  );
}
