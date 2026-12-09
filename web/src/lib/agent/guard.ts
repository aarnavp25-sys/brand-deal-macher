/*
  Guardrails on the agent's written reply, enforced in code (not only asked for in the prompt):
    - handles: every @handle in the reply must be one the tools returned in this chat; any other is removed
      ("Kindred never shows a creator it does not have").
    - links: only links the tools returned (results page, contact page, the creator's own reels) survive.
    - numbers: every number in the reply should come from a tool result or the brand's own words. Unknown numbers are
      not rewritten (the sentence could break) but flagged in the chat's agent log, and the eval harness fails on them.
    - length: max 1,200 characters.
  Pure functions, no server imports, so the eval harness and a unit check can use the same rules.
*/

export type Flag = { kind: "invented_handle" | "foreign_link" | "unverified_number" | "truncated"; detail: string };

const HANDLE_RE = /@([A-Za-z0-9._]{1,30})/g;
const URL_RE = /\bhttps?:\/\/[^\s)\]>"']+|(?<![\w/])\/(?:results|find|check)\/[^\s)\]>"']+/g;
const NUM_RE = /(?<![\w.@/])(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(%|k\b|K\b|x\b)?/g;

const trimPunct = (s: string) => s.replace(/[.,;:!?]+$/, "");

/** Every number-like token in a text, normalised ("45K" → "45k", "6.20%" → "6.2%", "1,200" → "1200"). */
export function numbers(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(NUM_RE)) {
    const n = Number(m[1].replace(/,/g, ""));
    if (!Number.isFinite(n)) continue;
    out.push(`${n}${(m[2] ?? "").toLowerCase()}`);
  }
  return out;
}

/** Numbers that need no source: list positions, small counts and the fixed limits the product itself states. */
function harmless(tok: string): boolean {
  const m = /^(\d+(?:\.\d+)?)(%|k|x)?$/.exec(tok);
  if (!m) return true;
  const n = Number(m[1]);
  if (!m[2] && Number.isInteger(n) && n <= 20) return true; // "top 10", "#3", "2 creators"
  if (m[2] === "k" && n >= 10 && n <= 100) return true; // a follower range setting inside Kindred's 10K–100K, not a fact
  return false;
}

export function guardReply(
  text: string,
  allowed: { handles: Set<string>; urls: Set<string>; numberSources: string },
): { text: string; flags: Flag[]; handles: string[] } {
  const flags: Flag[] = [];
  let t = text.trim();
  if (t.length > 1200) {
    t = `${t.slice(0, 1200).replace(/\s+\S*$/, "")}…`;
    flags.push({ kind: "truncated", detail: `${text.length} chars` });
  }
  t = t.replace(URL_RE, (u) => {
    const clean = trimPunct(u);
    if (allowed.urls.has(clean)) return u;
    flags.push({ kind: "foreign_link", detail: clean.slice(0, 120) });
    return "";
  });
  const used: string[] = [];
  t = t.replace(HANDLE_RE, (whole, h: string) => {
    const u = trimPunct(h).toLowerCase();
    if (allowed.handles.has(u)) {
      used.push(u);
      return whole;
    }
    flags.push({ kind: "invented_handle", detail: u });
    return "a creator";
  });
  const known = new Set(numbers(allowed.numberSources));
  for (const tok of numbers(t)) {
    if (!known.has(tok) && !harmless(tok)) flags.push({ kind: "unverified_number", detail: tok });
  }
  t = t.replace(/[ \t]{2,}/g, " ").replace(/\(\s*\)/g, "").trim();
  return { text: t, flags, handles: [...new Set(used)] };
}
