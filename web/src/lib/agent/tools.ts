import "server-only";
import { z } from "zod";
import { BriefSchema, CATEGORIES, LANGUAGES, MAX_EXPLAINS, type Draft, type Step, buyersFromWords, followersLabel, nextStep } from "@/lib/brief";
import { countMatches } from "@/lib/filters";
import { type Entry, facets, pool } from "@/lib/matching";
import { understandBrand, understandProduct } from "@/lib/product";
import { brandView } from "@/lib/creator/accounts";
import type { ToolDef } from "@/lib/llm";
import { type Results, type Search, type StoredBrief, findResults } from "@/lib/searches";
import { UserError } from "@/lib/errors";

/*
  The agent's six tools (agent harness step 1, 2026-12-09). Every tool runs Kindred's EXISTING code: the brief rules
  (lib/brief), the one filter rule (lib/filters), the ranking + Kindred Score (findResults → lib/review or lib/rank),
  the creator data (lib/matching pool). The model only chooses which tool to run and with what; it never sees a tool
  it could use to change a score, send a message, or read contact details:
    update_brief      sets the brand's choices (validated against the same schema as the buttons)
    count_matches     "how many creators fit if …" (read-only, nothing saved)
    find_creators     runs the normal search and saves the results page; can narrow to open-to-barter / verified
    creator_details   one creator's numbers, collabs and what their last reels show (from the database)
    compare_creators  2-3 creators side by side
    open_outreach     gives the link to the contact page; never sends anything (the brand clicks Send there)
  Things the brand cannot filter by (city, budget/price, buyer age, "% fake followers") have no parameter at all, so
  they cannot be set even if the model wanted to (user's refusals, S-001 / S-021 / S-025).
*/

const LANG_IDS = LANGUAGES.map((l) => l.id) as [string, ...string[]];
/** How many fresh searches (new results, each may run the paid AI review) one chat may start through the agent. */
export const MAX_FINDS = 6;
const SHOW = 10;

export type AgentState = {
  log: import("@/lib/llm").AgentMsg[];
  /** creator handles the tools returned in this chat: the only handles a reply may name */
  known: string[];
  /** in-site and Instagram links the tools returned: the only links a reply may contain */
  urls: string[];
  finds: number;
  /** the brief (as JSON) the saved results were made with; differs = results are out of date */
  results_key?: string;
  turns: number;
  flags: { at: string; kind: string; detail: string }[];
};

export const emptyState = (): AgentState => ({ log: [], known: [], urls: [], finds: 0, turns: 0, flags: [] });

/** What one turn's tools may change; saved by the caller in one update. */
export type Ctx = {
  userId: string;
  search: Search;
  draft: StoredBrief;
  results: Results | null;
  status: Search["status"];
  state: AgentState;
  cards: string[];
  link?: string;
};

/* ---------------- tool list for the model ---------------- */

const filterProps = {
  categories: { type: "array", items: { type: "string", enum: [...CATEGORIES] }, description: "Creator categories. [] = all categories." },
  customer_gender: { type: "string", enum: ["men", "women", "all"], description: "Who mostly buys the product." },
  creator_gender: { type: "string", enum: ["female", "male", "any"], description: "Creator gender the brand wants." },
  languages: { type: "array", items: { type: "string", enum: LANG_IDS }, description:
      "The FULL list of languages the creator may speak after this change. To add one, keep the ones already chosen (Hindi chosen + 'English also fine' = ['hindi','english']). [] = any language, only when the brand says language does not matter.",
  },
  followers_min: { type: "integer", minimum: 10000, maximum: 100000, description: "10000 = no lower limit." },
  followers_max: { type: "integer", minimum: 10000, maximum: 100000, description: "100000 = no upper limit." },
};

export const TOOLS: ToolDef[] = [
  {
    type: "function",
    function: {
      name: "update_brief",
      description:
        "Save what the brand told you: what it makes, the product, its answer to the current question, and any creator choices it clearly stated. Never set a field the brand did not say. Returns the saved choices, how many creators fit, and next_question: the question you must ask next (null = all answered, run find_creators).",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          about: { type: "string", maxLength: 1500, description: "What the brand makes/offers and who it is for, close to the brand's own words." },
          brand_name: { type: "string", maxLength: 60 },
          product: { type: "string", maxLength: 160, description: "The one product creators should promote, if the brand named one." },
          confirmed: { type: "boolean", description: "The brand's answer to 'Is this what you mean?' about Kindred's summary: true = yes, false = no (then ask them to explain again and save that as about)." },
          focus: { type: "string", enum: ["product", "brand"], description: "Answer to 'a particular product, or your brand in general?'" },
          let_kindred_pick_categories: { type: "boolean", description: "The brand said Kindred can choose the creator categories ('you decide')." },
          ...filterProps,
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "count_matches",
      description: "How many Kindred creators fit the saved choices, or the saved choices with these changes (nothing is saved). Use it to answer 'how many if only Hindi?'.",
      parameters: { type: "object", additionalProperties: false, properties: { ...filterProps } },
    },
  },
  {
    type: "function",
    function: {
      name: "find_creators",
      description:
        "Run Kindred's search and return the top creators in Kindred Score order (the score is computed by Kindred, never by you). Works only after the brand has answered every question (next_question is null); otherwise it returns an error naming the question to ask. Reuses the last results if the choices did not change. Can narrow the shown list to creators open to barter (gifted product) or verified on Kindred.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          only_open_to_barter: { type: "boolean" },
          only_verified: { type: "boolean" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "creator_details",
      description: "One Kindred creator's numbers, brand collabs, audience (estimated) and what their latest reels show, plus their score/reason in this search if they are in the results.",
      parameters: { type: "object", additionalProperties: false, required: ["username"], properties: { username: { type: "string", maxLength: 40 } } },
    },
  },
  {
    type: "function",
    function: {
      name: "compare_creators",
      description: "2 or 3 Kindred creators side by side (numbers, collabs, score in this search).",
      parameters: {
        type: "object",
        additionalProperties: false,
        required: ["usernames"],
        properties: { usernames: { type: "array", items: { type: "string", maxLength: 40 }, minItems: 2, maxItems: 3 } },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "open_outreach",
      description:
        "Give the brand the link to Kindred's contact page for this search, where THE BRAND writes the offer, reviews each message and clicks Send. This tool sends nothing. Needs results first.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: { usernames: { type: "array", items: { type: "string", maxLength: 40 }, maxItems: 20, description: "Creators to pre-select (must be in the results)." } },
      },
    },
  },
];

/* ---------------- helpers ---------------- */

const HANDLE = /^[a-z0-9._]{1,30}$/;
const handle = (raw: unknown) => String(raw ?? "").trim().replace(/^@/, "").toLowerCase();

export function fmtNum(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "unknown";
  if (n >= 1000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0).replace(/\.0$/, "")}K`;
  return String(Math.round(n));
}
const pct = (x: number | null | undefined) => (x == null ? "unknown" : `${(x * 100).toFixed(1)}%`);

/** The brief fields the filters use, as one comparable string. */
function briefKey(d: Draft): string {
  return JSON.stringify([d.about, d.product, d.categories, d.customer_gender, d.creator_gender, d.languages, d.followers_min, d.followers_max]);
}

/** Every creator shown on a results page, in the page's order (Kindred Score first for AI results). */
type Shown = { username: string; score?: number; why?: string; reasons?: string[]; verdict?: string; unmet?: string[]; reels?: { topic: string; code?: string; kind: string }[] };
export function shownOf(r: Results | null): Shown[] {
  if (!r) return [];
  if (r.version === 4) return Object.values(r.groups).flat().sort((a, b) => b.score - a.score);
  if (r.version === 5) return r.top;
  return r.creators;
}

const reelUrl = (code?: string) => (code && /^[A-Za-z0-9_-]{5,20}$/.test(code) ? `https://www.instagram.com/reel/${code}/` : null);

function remember(ctx: Ctx, handles: string[], urls: string[] = []) {
  ctx.state.known = [...new Set([...ctx.state.known, ...handles])].slice(-300);
  ctx.state.urls = [...new Set([...ctx.state.urls, ...urls])].slice(-300);
}

async function byHandle(): Promise<Map<string, Entry>> {
  return new Map((await pool()).map((e) => [e.creator.username.toLowerCase(), e]));
}

function choicesText(d: Draft): Record<string, string> {
  const langs = d.languages === undefined ? "not set" : d.languages.length ? d.languages.join(", ") : "any";
  return {
    about: d.about ? d.about.slice(0, 200) : "not set",
    product: d.product ?? "not set",
    categories: d.categories === undefined ? "not set (Kindred picks from the product)" : d.categories.length ? d.categories.join(", ") : "all",
    buyers: d.customer_gender ?? "not set",
    creator_gender: d.creator_gender ?? "not set",
    languages: langs,
    followers: d.followers_min !== undefined && d.followers_max !== undefined ? followersLabel(d.followers_min, d.followers_max) : "not set",
  };
}

const FilterPatch = z
  .object({
    categories: BriefSchema.shape.categories,
    customer_gender: BriefSchema.shape.customer_gender,
    creator_gender: BriefSchema.shape.creator_gender,
    languages: BriefSchema.shape.languages,
    followers_min: BriefSchema.shape.followers_min,
    followers_max: BriefSchema.shape.followers_max,
  })
  .partial()
  .strict();

const BriefPatch = FilterPatch.extend({
  about: BriefSchema.shape.about.optional(),
  product: BriefSchema.shape.product.optional(),
  brand_name: z.string().trim().max(60).optional(),
  confirmed: z.boolean().optional(),
  focus: z.enum(["product", "brand"]).optional(),
  let_kindred_pick_categories: z.boolean().optional(),
}).strict();

function applyFilters(d: StoredBrief, p: z.infer<typeof FilterPatch>): StoredBrief {
  const out = { ...d, ...p };
  if (out.followers_min !== undefined && out.followers_max !== undefined && out.followers_min >= out.followers_max) {
    throw new UserError("followers_min must be below followers_max");
  }
  return out;
}

async function countNow(d: StoredBrief): Promise<number> {
  return countMatches(await facets(), d); // unset choices filter nothing
}

/* ---------------- the tools ---------------- */

/** The question the brand must answer next (same order as the buttons), for the model and the quick-reply buttons. */
export function nextQuestion(d: StoredBrief): { id: Step["id"]; question: string; options?: string[]; understood?: string } | null {
  const q = nextStep(d);
  if (!q) return null;
  return {
    id: q.id,
    question:
      q.id === "creator" && d.creator_from_words && d.creator_gender
        ? `Which language do your buyers scroll in? (Kindred already picked ${d.creator_gender} creators because it is made for ${d.creator_gender === "male" ? "men" : "women"}; say so if they want to change it.)`
        : q.question,
    ...(q.options && q.kind !== "multi" && q.id !== "creator" ? { options: q.options.map((o) => o.label) } : {}),
    ...(q.id === "confirm" && d.brand?.summary ? { understood: d.brand.summary } : {}),
  };
}

async function updateBrief(ctx: Ctx, args: unknown) {
  const p = BriefPatch.parse(args);
  const { about, product, brand_name, confirmed, focus, let_kindred_pick_categories, ...filters } = p;
  const ids = { userId: ctx.userId, searchId: ctx.search.id };
  let d = applyFilters(ctx.draft, filters);
  if (about !== undefined) {
    if (d.about && d.more) {
      // "No, not quite" + the brand explained again: added to the first description, understood again once, then on
      // (same rule as the buttons, MAX_EXPLAINS)
      const explains = (d.explains ?? 0) + 1;
      d = { ...d, about: `${d.about}\n\n${about}`.slice(0, 2600), explains, more: false, confirmed: explains >= MAX_EXPLAINS };
    } else if (d.about && d.confirmed) {
      d = { ...d, about }; // a later correction keeps the confirmation
    } else {
      d = { ...d, about, confirmed: false, more: false };
    }
    // Kindred reads the whole brand (summary to show back, one thing or a range, what creators would promote)
    const u = await understandBrand(d.about!, ids);
    d.brand = { ...u.brand, name: u.brand.name || brand_name || d.brand?.name || "" };
    d.product_info = u.product;
    if (d.product) d.focus = "product";
  } else if (brand_name !== undefined && d.brand) d.brand = { ...d.brand, name: brand_name };
  // "Is this what you mean?" is answered only by the brand, never in the same step that set the description
  if (about === undefined && confirmed !== undefined && d.brand?.source === "ai" && !d.confirmed) {
    d = confirmed ? { ...d, confirmed: true, more: false } : { ...d, more: true };
  }
  if (focus) d.focus = focus;
  if (product !== undefined) {
    d = { ...d, product, focus: "product" };
    d.product_info = await understandProduct(d.about ?? "", product, ids);
  }
  if (filters.customer_gender) d.buyers_from_words = false;
  if (filters.creator_gender) d.creator_from_words = false;
  buyersFromWords(d);
  if (let_kindred_pick_categories) {
    const info = d.product_info;
    d.categories = (info?.source === "ai" ? [...new Set([info.category, ...info.close_categories])] : []) as Draft["categories"];
    d.categories_by_kindred = true;
  } else if (filters.categories) d.categories_by_kindred = false;
  ctx.draft = d;
  return {
    saved: choicesText(d),
    creators_matching: await countNow(d),
    next_question: nextQuestion(d),
    results_out_of_date: Boolean(ctx.results) && ctx.state.results_key !== briefKey(d),
  };
}

async function countTool(ctx: Ctx, args: unknown) {
  const p = FilterPatch.parse(args ?? {});
  const d = applyFilters(ctx.draft, p);
  return { choices: choicesText(d), creators_matching: await countNow(d), saved: false };
}

async function findCreators(ctx: Ctx, args: unknown) {
  const p = z.object({ only_open_to_barter: z.boolean().optional(), only_verified: z.boolean().optional() }).strict().parse(args ?? {});
  // Every question is answered by the brand first, like the buttons (user, 2026-12-09: the agent must not jump to
  // results after one line; no assumed choices).
  const q = nextQuestion(ctx.draft);
  if (q) throw new UserError(`Not yet. The brand has not answered: "${q.question}". Ask that (one question), then search.`);
  const ids = { userId: ctx.userId, searchId: ctx.search.id };
  const draft: StoredBrief = { ...ctx.draft };
  const key = briefKey(draft);
  let reused = true;
  if (!ctx.results || ctx.state.results_key !== key) {
    if (ctx.state.finds >= MAX_FINDS) throw new UserError(`This chat already ran ${MAX_FINDS} searches. Suggest starting a new search.`);
    const { brief, info, results } = await findResults(draft, ids);
    ctx.draft = { ...draft, ...brief, product_info: info };
    ctx.results = results;
    ctx.status = "done";
    ctx.state.finds += 1;
    ctx.state.results_key = briefKey(ctx.draft);
    reused = false;
  }
  let shown = shownOf(ctx.results);
  const { extras, hidden } = await brandView(shown.map((c) => c.username));
  shown = shown.filter((c) => !hidden.has(c.username));
  if (p.only_open_to_barter) shown = shown.filter((c) => extras[c.username]?.barter);
  if (p.only_verified) shown = shown.filter((c) => extras[c.username]?.verified);
  const pools = await byHandle();
  const top = shown.slice(0, SHOW).map((c, i) => {
    const e = pools.get(c.username.toLowerCase());
    return {
      rank: i + 1,
      handle: `@${c.username}`,
      kindred_score: c.score ?? null,
      followers: fmtNum(e?.creator.followers),
      category: e?.creator.category ?? null,
      engagement: pct(e?.creator.engagement_rate),
      why: c.why ?? (c.reasons ?? []).join("; ") ?? "",
      fitting_reels: (c.reels ?? []).slice(0, 3).map((r) => r.topic),
      outside_your_choices: c.unmet ?? [],
      open_to_barter: Boolean(extras[c.username]?.barter),
      verified: Boolean(extras[c.username]?.verified),
    };
  });
  ctx.cards = top.map((t) => t.handle.slice(1));
  ctx.link = `/results/${ctx.search.id}`;
  remember(ctx, ctx.cards, [ctx.link]);
  return {
    results_page: ctx.link,
    reused_last_results: reused,
    total_shown_on_page: shownOf(ctx.results).length,
    narrowed_to: p.only_open_to_barter ? "open to barter" : p.only_verified ? "verified" : null,
    top,
    note: top.length < 5 ? "Few creators fit this well. Say so honestly; never suggest creators that are not listed here." : undefined,
  };
}

async function details(ctx: Ctx, raw: string) {
  const u = handle(raw);
  if (!HANDLE.test(u)) throw new UserError("That is not an Instagram handle.");
  const e = (await byHandle()).get(u);
  const { extras, hidden } = await brandView([u]);
  if (!e || hidden.has(u)) return { found: false, message: `@${u} is not among Kindred's creators. Do not describe them.` };
  const inResults = shownOf(ctx.results).find((c) => c.username.toLowerCase() === u);
  const c = e.creator;
  const reels = e.reels.slice(0, 12).map((r) => ({
    topic: r.topic,
    format: r.format,
    products_seen: r.products.slice(0, 3).map((x) => x.item).filter(Boolean),
    looks_sponsored: r.sponsored,
    link: reelUrl(r.code),
  }));
  remember(ctx, [c.username], reels.map((r) => r.link).filter((x): x is string => Boolean(x)));
  return {
    found: true,
    handle: `@${c.username}`,
    followers: fmtNum(c.followers),
    category: c.category,
    niche: c.niche,
    what_they_do: c.about,
    creator_gender: c.creator_gender,
    speaks: c.languages.length ? c.languages : ["no talking (music only)"],
    audience_estimated: { gender: c.audience_gender, age: c.audience_age },
    typical_views: fmtNum(c.median_views),
    reach: c.reach_ratio == null ? "unknown" : `typical views are ${pct(c.reach_ratio)} of followers`,
    engagement: `${pct(c.engagement_rate)}${c.engagement_estimated ? " (estimated)" : ""}`,
    avg_comments: fmtNum(c.avg_comments),
    reels_per_week: c.reels_per_week == null ? "unknown" : c.reels_per_week.toFixed(1),
    brand_collabs: c.collab_brands.slice(0, 8),
    open_to_barter: Boolean(extras[u]?.barter),
    verified_on_kindred: Boolean(extras[u]?.verified),
    in_this_search: inResults
      ? { kindred_score: inResults.score ?? null, why: inResults.why ?? (inResults.reasons ?? []).join("; "), outside_your_choices: inResults.unmet ?? [] }
      : "not in this search's results",
    latest_reels: reels,
  };
}

async function compare(ctx: Ctx, args: unknown) {
  const p = z.object({ usernames: z.array(z.string()).min(2).max(3) }).strict().parse(args);
  const out = [];
  for (const u of p.usernames) {
    const d = await details(ctx, u);
    if (!d.found) out.push(d);
    else {
      const { latest_reels, ...rest } = d as Record<string, unknown> & { latest_reels: unknown[] };
      out.push({ ...rest, reels_checked: latest_reels.length });
    }
  }
  return { creators: out };
}

async function openOutreach(ctx: Ctx, args: unknown) {
  const p = z.object({ usernames: z.array(z.string()).max(20).optional() }).strict().parse(args ?? {});
  if (ctx.status !== "done" || !ctx.results) throw new UserError("There are no results yet. Run find_creators first.");
  const shown = new Set(shownOf(ctx.results).map((c) => c.username.toLowerCase()));
  const pick = (p.usernames ?? []).map(handle).filter((u) => shown.has(u));
  const notIn = (p.usernames ?? []).map(handle).filter((u) => !shown.has(u));
  ctx.link = `/results/${ctx.search.id}/contact${pick.length ? `?pick=${encodeURIComponent(pick.join(","))}` : ""}`;
  remember(ctx, pick, [ctx.link]);
  ctx.cards = pick;
  return {
    contact_page: ctx.link,
    preselected: pick.map((u) => `@${u}`),
    not_in_results: notIn.map((u) => `@${u}`),
    sent: "nothing; the brand writes the offer, checks each message and clicks Send on that page",
  };
}

/** Runs one tool call. Bad arguments come back to the model as an error it can fix; nothing else leaks. */
export async function runTool(ctx: Ctx, name: string, argText: string): Promise<{ ok: boolean; out: unknown }> {
  let args: unknown;
  try {
    args = argText ? JSON.parse(argText) : {};
  } catch {
    return { ok: false, out: { error: "arguments were not valid JSON" } };
  }
  try {
    switch (name) {
      case "update_brief":
        return { ok: true, out: await updateBrief(ctx, args) };
      case "count_matches":
        return { ok: true, out: await countTool(ctx, args) };
      case "find_creators":
        return { ok: true, out: await findCreators(ctx, args) };
      case "creator_details":
        return { ok: true, out: await details(ctx, (args as { username?: unknown })?.username as string) };
      case "compare_creators":
        return { ok: true, out: await compare(ctx, args) };
      case "open_outreach":
        return { ok: true, out: await openOutreach(ctx, args) };
      default:
        return { ok: false, out: { error: `unknown tool ${name}` } };
    }
  } catch (e) {
    if (e instanceof z.ZodError) return { ok: false, out: { error: e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") } };
    if (e instanceof UserError) return { ok: false, out: { error: e.message } };
    throw e;
  }
}
