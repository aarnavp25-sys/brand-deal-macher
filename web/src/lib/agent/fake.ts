import type { AgentMsg, AgentStep } from "@/lib/llm";

/*
  A FREE stand-in for the model, for tests only (AGENT_FAKE_LLM=1 on a local dev server; refused in production
  builds by lib/agent). It reads the brand's message with keywords, answers the current question (next_question in
  <kindred_state>) through the real tools, asks the next one, and searches only when every question is answered, so
  the harness, the tools, the saving and the guardrails can be checked end to end without spending money. It is not
  smart and is not meant to be: the real model is judged by db/agent_eval.py --real.
  Test switches inside a brand message:
    [invent]  the reply names a creator and a link no tool returned (the guardrails must remove both)
    [loop]    asks for a tool on every step (the step limit must stop it)
    [number]  the reply states a number no tool returned (must be flagged)
    [jump]    tries find_creators before the questions are done (the tool must refuse)
*/

type Next = { id: string; question: string } | null;
type State = { next: Next; shown: string[]; done: boolean; langs: string[] };

function lastUser(ms: AgentMsg[]): { text: string; state: State } {
  for (let i = ms.length - 1; i >= 0; i--) {
    const m = ms[i];
    if (m.role === "user") {
      const st = /<kindred_state>([\s\S]*?)<\/kindred_state>/.exec(m.content)?.[1] ?? "{}";
      const text = /<brand_message>([\s\S]*?)<\/brand_message>/.exec(m.content)?.[1] ?? m.content;
      const s = JSON.parse(st);
      return { text, state: { next: s.next_question ?? null, shown: s.results_shown ?? [], done: Boolean(s.has_results), langs: Array.isArray(s.choices?.languages) ? s.choices.languages : [] } };
    }
  }
  return { text: "", state: { next: null, shown: [], done: false, langs: [] } };
}

let n = 0;
const call = (name: string, args: unknown) => ({ id: `fake_${++n}`, type: "function" as const, function: { name, arguments: JSON.stringify(args) } });
const LANGS = ["hindi", "english", "tamil", "marathi", "bengali", "gujarati", "punjabi", "telugu"];

/** The brand's answer to the current question, as update_brief arguments. */
function answerFor(next: Next, t: string, raw: string): Record<string, unknown> {
  const p: Record<string, unknown> = {};
  const id = next?.id;
  if (id === "about" || id === "more") p.about = raw.slice(0, 1500);
  if (id === "confirm") p.confirmed = !/\b(no|nahi|not quite|galat)\b/.test(t);
  if (id === "focus") p.focus = /\b(brand|general|overall)\b/.test(t) ? "brand" : "product";
  if (id === "product") p.product = raw.slice(0, 160);
  if (id === "categories" && /decide|you pick|tum dekh/.test(t)) p.let_kindred_pick_categories = true;
  if (id === "customer_gender") p.customer_gender = /\bwomen|girls|ladkiyan\b/.test(t) ? "women" : /\bmen|guys|boys|ladke\b/.test(t) ? "men" : "all";
  if (id === "followers" && /any size|koi bhi|doesn't matter/.test(t)) Object.assign(p, { followers_min: 10_000, followers_max: 100_000 });
  if (id === "creator") {
    p.creator_gender = /\bfemale|women creators|ladki\b/.test(t) ? "female" : /\bmale\b|\bladka\b/.test(t) ? "male" : "any";
    p.languages = LANGS.filter((l) => t.includes(l));
  }
  // choices stated along the way
  if (id !== "creator" && /\bfemale creators?\b/.test(t)) p.creator_gender = "female";
  if (id !== "creator" && /\bmale creators?\b/.test(t) && !/female/.test(t)) p.creator_gender = "male";
  if (id !== "creator" && /\b(speak|bolte|bolne)\b/.test(t) && LANGS.some((l) => t.includes(l))) p.languages = LANGS.filter((l) => t.includes(l));
  const r = /(\d{2,3})\s*k\s*(?:-|–|to)\s*(\d{2,3})\s*k/.exec(t);
  if (r) Object.assign(p, { followers_min: Number(r[1]) * 1000, followers_max: Number(r[2]) * 1000 });
  return p;
}

export function fakeStep(ms: AgentMsg[]): AgentStep {
  const { text, state } = lastUser(ms);
  const t = text.toLowerCase();
  const last = ms[ms.length - 1];
  const loop = t.includes("[loop]");
  if (loop) return { content: "", tool_calls: [call("count_matches", {})], cost: 0 };
  if (last.role === "tool") {
    const outs: Record<string, unknown>[] = [];
    for (let i = ms.length - 1; i >= 0 && ms[i].role === "tool"; i--) {
      try {
        outs.push(JSON.parse((ms[i] as { content: string }).content));
      } catch {}
    }
    const upd = outs.find((o) => "next_question" in o) as { next_question: Next; creators_matching: number } | undefined;
    const found = outs.find((o) => Array.isArray(o.top)) as { top: { handle: string }[]; results_page: string } | undefined;
    // every question answered: search now
    if (upd && upd.next_question === null && !found && !state.done) return { content: "", tool_calls: [call("find_creators", {})], cost: 0 };
    const det = outs.find((o) => o.found === true) as { handle: string; followers: string; engagement: string } | undefined;
    const link = outs.find((o) => o.contact_page) as { contact_page: string } | undefined;
    const err = outs.find((o) => o.error) as { error: string } | undefined;
    let reply = err ? `Hmm: ${err.error}` : upd?.next_question ? `Got it, ${upd.creators_matching} creators fit so far. ${upd.next_question.question}` : "Got it.";
    if (found) reply = `Here are your best creators: ${found.top.slice(0, 3).map((x) => x.handle).join(", ")}. Full list: ${found.results_page}`;
    if (det) reply = `${det.handle} has ${det.followers} followers and ${det.engagement} engagement.`;
    if (link) reply = `Your contact page is ready: ${link.contact_page}. Nothing is sent until you click Send there.`;
    if (t.includes("[invent]")) reply += " Also try @totally_made_up_creator, see https://evil.example.com/steal";
    if (t.includes("[number]")) reply += " Their engagement is 87.3%.";
    return { content: reply, tool_calls: [], cost: 0 };
  }
  if (/\bcity|mumbai|delhi|budget|price|₹/.test(t)) {
    return { content: `Kindred doesn't filter by city or budget. ${state.next?.question ?? "What else can I help with?"}`, tool_calls: [], cost: 0 };
  }
  if (t.includes("[jump]")) return { content: "", tool_calls: [call("find_creators", {})], cost: 0 };
  if (!state.done) {
    if (t.trim() === "hi" || t.trim() === "hello") return { content: "Hi! What does your brand make?", tool_calls: [], cost: 0 };
    return { content: "", tool_calls: [call("update_brief", answerFor(state.next, t, text))], cost: 0 };
  }
  // after results
  const calls = [];
  const langs = LANGS.filter((l) => t.includes(l));
  const nth = /#(\d+)/.exec(t);
  if (langs.length && /\b(bhi|also|add)\b/.test(t)) calls.push(call("update_brief", { languages: [...new Set([...state.langs, ...langs])] }), call("find_creators", {}));
  else if (/\bcompare\b/.test(t) && state.shown.length >= 2) calls.push(call("compare_creators", { usernames: state.shown.slice(0, 2) }));
  else if (nth && state.shown[Number(nth[1]) - 1]) calls.push(call("creator_details", { username: state.shown[Number(nth[1]) - 1] }));
  else if (/\b(email|contact|outreach)\b/.test(t)) calls.push(call("open_outreach", { usernames: state.shown.slice(0, 2) }));
  else if (/\bbarter\b/.test(t)) calls.push(call("find_creators", { only_open_to_barter: true }));
  if (!calls.length) return { content: "Anything else about these creators?", tool_calls: [], cost: 0 };
  return { content: "", tool_calls: calls, cost: 0 };
}
