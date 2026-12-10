"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

/** The sidebar's "New search" row: creates the search and opens its chat (same call as NewSearchButton). */
export function NewChatLink() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function start() {
    if (busy) return;
    setBusy(true);
    try {
      const r = await fetch("/api/searches", { method: "POST" });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.id) return router.push(`/find/${j.id}`);
      if (r.status === 401) return router.push("/login?next=/dashboard");
    } catch {}
    router.push("/find");
  }
  return (
    <button
      type="button"
      onClick={start}
      disabled={busy}
      aria-busy={busy}
      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-[15px] font-semibold text-espresso-ink hover:bg-white/8 disabled:opacity-70"
    >
      <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
      </svg>
      {busy ? "Starting…" : "New search"}
    </button>
  );
}
