"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * "Change answers" on the results page: goes back to the last question of the chat (lib/searches.ts rewind), where
 * every earlier answer has its own "Change" too. The creators are found again after the last answer.
 */
export function EditAnswers({ id, at }: { id: string; at: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    setNote(null);
    try {
      const r = await fetch(`/api/searches/${id}/rewind`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ at }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) return router.replace(`/login?next=/results/${id}`);
      if (!r.ok) throw new Error(j.error ?? "Hmm, that didn't go through. Try again?");
      router.push(`/find/${id}`);
    } catch (e) {
      setNote((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <>
      <button type="button" onClick={go} disabled={busy} className="font-semibold text-accent-text hover:underline disabled:opacity-60">
        {busy ? "Opening…" : "Change your answers"}
      </button>
      {note && <span className="ml-2 text-accent-text">{note}</span>}
    </>
  );
}
