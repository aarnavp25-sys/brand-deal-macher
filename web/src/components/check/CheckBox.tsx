"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

/** The "Check any creator" search box: takes a handle or a profile link and opens /check/<handle>. */
export function CheckBox({ autoFocus = false, compact = false }: { autoFocus?: boolean; compact?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);

  function go(e: React.FormEvent) {
    e.preventDefault();
    let s = value.trim();
    const url = s.match(/instagram\.com\/([^/?#\s]+)/i);
    if (url) s = url[1];
    s = s.replace(/^@+/, "").trim().toLowerCase();
    if (!s) return;
    setBusy(true);
    router.push(`/check/${encodeURIComponent(s)}`);
  }

  return (
    <form onSubmit={go} className={`flex w-full gap-2 ${compact ? "" : "max-w-xl"}`} role="search">
      <label htmlFor="check-handle" className="sr-only">
        Instagram handle or profile link
      </label>
      <div className="relative min-w-0 flex-1">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden>
          @
        </span>
        <input
          id="check-handle"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="creator.handle or instagram.com/…"
          autoFocus={autoFocus}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={200}
          className="h-12 w-full rounded-full border border-line bg-surface pl-9 pr-4 text-base outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
        />
      </div>
      <button type="submit" disabled={busy || !value.trim()} className="btn btn-accent h-12 shrink-0 px-6 text-base">
        {busy ? "Opening…" : "Check"}
      </button>
    </form>
  );
}
