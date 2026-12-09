import "server-only";
import { admin } from "@/lib/supabase/admin";
import { pool } from "@/lib/matching";
import type { Msg, Results } from "@/lib/searches";
import { shownOf } from "@/lib/agent/tools";

/** What a small creator card under an agent reply shows. Built by code from the database and the saved results,
 *  never from the model's text (the score is the saved Kindred Score). */
export type AgentCard = { username: string; photo: string | null; followers: number | null; category: string | null; score: number | null; why: string | null };

export function cardHandles(messages: Msg[]): string[] {
  return [...new Set(messages.flatMap((m) => m.agent?.cards ?? []))];
}

export async function agentCards(results: Results | null, handles: string[]): Promise<Record<string, AgentCard>> {
  const want = [...new Set(handles.map((h) => h.toLowerCase()))].slice(0, 60);
  if (!want.length) return {};
  const byName = new Map((await pool()).map((e) => [e.creator.username.toLowerCase(), e.creator]));
  const inResults = new Map(shownOf(results).map((c) => [c.username.toLowerCase(), c]));
  const names = want.filter((h) => byName.has(h)).map((h) => byName.get(h)!.username);
  const { data } = names.length
    ? await admin().storage.from("creator-photos").createSignedUrls(names.map((u) => `${u}.jpg`), 3600)
    : { data: [] };
  const photos = new Map<string, string>();
  (data ?? []).forEach((d, i) => d.signedUrl && !d.error && photos.set(names[i].toLowerCase(), d.signedUrl));
  const out: Record<string, AgentCard> = {};
  for (const h of want) {
    const c = byName.get(h);
    if (!c) continue;
    const r = inResults.get(h);
    out[h] = {
      username: c.username,
      photo: photos.get(h) ?? null,
      followers: c.followers,
      category: c.category,
      score: r?.score ?? null,
      why: r?.why ?? (r?.reasons ?? []).slice(0, 2).join("; ") ?? null,
    };
  }
  return out;
}
