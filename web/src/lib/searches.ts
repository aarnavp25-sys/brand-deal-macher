import "server-only";
import { admin } from "@/lib/supabase/admin";
import { UserError } from "@/lib/errors";
import { BriefSchema, type Draft, KINDRED_DECIDES, MAX_EXPLAINS, type StepId, TypedName, buyersFromWords, guessCategory, nextStep, parseAnswer } from "@/lib/brief";
import { type Line, describe, lines, parseTyped } from "@/lib/conversation";
import { countMatches } from "@/lib/filters";
import { type ResultsV3, facets } from "@/lib/matching";
import { type ProductInfo, understandBrand, understandProduct } from "@/lib/product";
import { type ResultsV4, reviewCreators } from "@/lib/review";
import { LLMUnavailable, budgetReached, llmEnabled } from "@/lib/llm";
import { type ResultsV5, rankCreators } from "@/lib/rank";
import { findSiteUrl, readBrandSite } from "@/lib/brandsite";

export type Results = ResultsV3 | ResultsV4 | ResultsV5;
export type StoredBrief = Draft & { product_info?: ProductInfo };

/** Number of creators shown, for either kind of results. */
export function resultCount(r: Results | null | undefined): number | null {
  if (!r) return null;
  if (r.version === 4) return Object.values(r.groups).reduce((a, g) => a + g.length, 0);
  if (r.version === 5) return r.top.length;
  return r.creators?.length ?? null;
}

/*
  One row in public.brand_searches per "Find creators" chat.
  Every function takes the signed-in brand's id and only touches that brand's rows (the secret-key client
  bypasses RLS, so this filter is the access check).
*/

/** `before` (user messages only): the brief as it was before this answer, so the brand can go back and change it. */
export type Msg = {
  role: "assistant" | "user";
  text: string;
  step?: StepId;
  suggest?: string;
  suggests?: string[];
  at: string;
  before?: StoredBrief;
  /** agent replies (lib/agent): creator handles to show as cards (only handles the tools returned), and an in-site link */
  agent?: { cards: string[]; link?: string };
};
export type Status = "chatting" | "ready" | "searching" | "done" | "failed";

export type Search = {
  id: string;
  title: string | null;
  status: Status;
  messages: Msg[];
  brief: StoredBrief | null;
  results: Results | null;
  error: string | null;
  created_at: string;
  updated_at: string;
};

const MAX_SEARCHES_PER_DAY = 25;
const MAX_MESSAGES = 60;
/** How many times one chat can go back to change an answer (each change can run the AI again). */
const MAX_EDITS = 12;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLS = "id,title,status,messages,brief,results,error,created_at,updated_at";

export { UserError };

const now = () => new Date().toISOString();

function toMsgs(ls: Line[]): Msg[] {
  const at = now();
  return ls.map((l) => ({ role: "assistant" as const, text: l.text, step: l.step, suggest: l.suggest, suggests: l.suggests, at }));
}

export async function listSearches(userId: string) {
  const { data, error } = await admin()
    .from("brand_searches")
    .select("id,title,status,brief,results,created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => {
    const b = (r.brief ?? {}) as Draft & { category?: string };
    const res = r.results as Results | null;
    const cats = b.categories ? (b.categories.length ? b.categories.join(", ") : "All categories") : b.category ?? null;
    return {
      id: r.id as string,
      title: r.title as string | null,
      status: r.status as Status,
      categories: cats,
      count: resultCount(res),
      created_at: r.created_at as string,
    };
  });
}

export async function getSearch(userId: string, id: string): Promise<Search | null> {
  if (!UUID.test(id)) return null;
  const { data, error } = await admin().from("brand_searches").select(COLS).eq("id", id).eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Search | null) ?? null;
}

/** Saves the name from the pop-up shown after Google sign-in (user_metadata.kindred_name; Google rewrites `name`). */
export async function saveName(userId: string, raw: unknown): Promise<string> {
  const parsed = TypedName.safeParse(typeof raw === "string" ? raw : "");
  if (!parsed.success) throw new UserError(parsed.error.issues[0]?.message ?? "What should we call you?");
  const { error } = await admin().auth.admin.updateUserById(userId, { user_metadata: { kindred_name: parsed.data } });
  if (error) throw new Error(`could not save name: ${error.message}`);
  return parsed.data;
}

export async function createSearch(userId: string, name = ""): Promise<string> {
  // The name pop-up comes first (user, 2026-11-27); a chat never asks the name itself.
  const known = name.trim().slice(0, 40);
  if (!known) throw new UserError("Tell us your name first.", 409);
  // Total AI budget used up (LLM_TOTAL_CAP_USD): searches stop for everyone (user, 2026-11-26: "searches rok dena").
  if (llmEnabled() && (await budgetReached())) {
    throw new UserError("Kindred's demo search budget is used up, so new searches are paused. Past searches still open.", 503);
  }
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count, error: cErr } = await admin()
    .from("brand_searches")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", since);
  if (cErr) throw new Error(cErr.message || "could not count searches");
  if ((count ?? 0) >= MAX_SEARCHES_PER_DAY) {
    throw new UserError("You've started a lot of searches today. Come back tomorrow?", 429);
  }
  const draft: StoredBrief = { name: known };
  const messages: Msg[] = toMsgs(lines(null, draft, {}));
  const { data, error } = await admin().from("brand_searches").insert({ user_id: userId, messages, brief: draft }).select("id").single();
  if (error) throw new Error(error.message);
  return data.id as string;
}

/**
 * Finds the creators for a complete brief: the AI review + Kindred Score when LLM_REVIEW=true and AI is on, else the
 * code-only ranking (lib/rank.ts). Shared by the button chat (answer) and the agent's find_creators tool (lib/agent),
 * so both always rank the same way. `draft` must have every brief field except `product` (filled from what the AI
 * understood when the brand promotes the brand in general).
 */
export async function findResults(draft: StoredBrief, ids: { userId: string; searchId: string }): Promise<{ brief: ReturnType<typeof BriefSchema.parse>; info: ProductInfo; results: Results }> {
  // No product question (one-thing brand, or "my brand in general"): the brand's offering is what creators promote.
  if (!draft.product) draft.product = (draft.product_info?.product_type || draft.brand?.name || "our brand").slice(0, 160);
  const brief = BriefSchema.parse(draft);
  const info = draft.product_info?.product_type ? draft.product_info : await understandProduct(brief.about, brief.product, ids);
  let results: Results;
  // Demo (user, 2026-11-26): top 20 by the candidate score, no LLM. The AI review runs only when LLM_REVIEW=true.
  const aiReview = process.env.LLM_REVIEW === "true" && llmEnabled();
  try {
    if (!aiReview) throw new LLMUnavailable("off");
    results = await reviewCreators(brief, info, ids);
  } catch (e) {
    if (!(e instanceof LLMUnavailable)) console.error(e);
    try {
      results = await rankCreators(brief);
    } catch (e2) {
      console.error(e2);
      throw new UserError("Couldn't load creators right now. Try that again in a minute.", 503);
    }
  }
  return { brief, info, results };
}

/**
 * Saves the answer to the current question and adds the next question. After the last question the creators are
 * found and stored right away (status "done").
 */
export async function answer(userId: string, id: string, stepId: unknown, raw: unknown): Promise<Search> {
  const s = await getSearch(userId, id);
  if (!s) throw new UserError("Search not found.", 404);
  if (s.status !== "chatting") throw new UserError("This chat is already finished.", 409);
  if (s.messages.length >= MAX_MESSAGES) throw new UserError("This chat is too long. Start a new search.", 409);

  const step = nextStep(s.brief ?? {});
  if (!step || step.id !== stepId) throw new UserError("That question was already answered. Refresh the page.", 409);

  // A choice question can also be answered by typing ("mostly girls"); it is read with keywords, no LLM.
  const typed =
    step.kind !== "text" && raw && typeof raw === "object" && !Array.isArray(raw) && typeof (raw as { text?: unknown }).text === "string"
      ? (raw as { text: string }).text.trim().slice(0, 300)
      : null;
  let parsed;
  try {
    parsed = parseAnswer(step, typed !== null ? parseTyped(step, typed) : raw);
  } catch (e) {
    const issues = (e as { issues?: { message: string }[] }).issues;
    throw new UserError(issues?.[0]?.message ?? (e as Error).message ?? "That answer did not look right.");
  }
  const prev: StoredBrief = s.brief ?? {};
  const draft: StoredBrief = { ...prev, ...parsed.patch };
  const ids = { userId, searchId: id };
  if (step.id === "more") {
    // "No, not quite" + more words: added to the first description, then understood again.
    draft.about = `${prev.about ?? ""}\n\n${parsed.patch.about}`.slice(0, 2600);
    draft.explains = (prev.explains ?? 0) + 1;
    draft.more = false;
    if (draft.explains >= MAX_EXPLAINS) draft.confirmed = true; // go on with the latest summary, never loop forever
  }
  // After the first answer (and after every "more"), the AI reads the whole brand: summary, one thing or a range, and
  // what a creator would promote (lib/product.ts). After a product answer it reads that one product instead.
  if (step.id === "about" || step.id === "more") {
    // A website link in the brand's words: read the site and give the AI what it says too (local experiment, 2026-12-12)
    let words = draft.about ?? "";
    const site = findSiteUrl(words);
    if (site) {
      const read = await readBrandSite(site).catch(() => null);
      draft.site = { url: read?.url ?? site.origin, read: read?.read ?? "unreachable" };
      if (read?.text) {
        const how = read.read === "public" ? " The site blocks automated visitors, so this is only what it publishes for search engines (sitemap, store feed)." : "";
        // only what it sells and who it is for matter here (user, 2026-12-12): not where it is from, stores, history, founders, offers
        words += `\n\nFrom the brand's own website (${read.url}). Use it only to learn WHAT the brand sells (its product types) and WHO it is for; the menu, collections and product names show this best. Leave out everything else from the website: where the brand is from, store counts, history, founders, awards, TV shows, shipping, discounts and marketing claims.${how}\n${read.text}`;
      }
    }
    const u = await understandBrand(words, ids);
    draft.brand = u.brand;
    draft.product_info = u.product;
  }
  if (step.id === "product") draft.product_info = await understandProduct(draft.about ?? "", draft.product ?? "", ids);
  // the brand's own answer always wins over what Kindred read from its words
  if (step.id === "customer_gender") draft.buyers_from_words = false;
  if (step.id === "creator") draft.creator_from_words = false;
  buyersFromWords(draft);
  // "Let Kindred decide": the categories the AI tied to the brand (its main one + up to 2 close ones); without AI, the
  // keyword guess; nothing found = all categories.
  if (step.id === "categories" && (draft.categories as string[] | undefined)?.includes(KINDRED_DECIDES)) {
    const info = draft.product_info;
    const guess = guessCategory(draft.product ?? "", draft.about ?? "");
    const picks = info?.source === "ai" ? [info.category, ...info.close_categories] : guess ? [guess] : [];
    const own = (draft.categories as string[]).filter((c) => c !== KINDRED_DECIDES); // picked next to "Let Kindred decide"
    draft.categories = [...new Set([...picks, ...own])] as Draft["categories"];
    draft.categories_by_kindred = true;
  }
  const messages: Msg[] = [...s.messages, { role: "user", step: step.id, text: typed || parsed.label, at: now(), before: prev }];
  const ctx = { typed: typed ?? undefined, label: describe(step.id, draft) };

  let update: Record<string, unknown>;
  if (nextStep(draft)) {
    const count = step.id === "categories" ? countMatches(await facets(), draft) : undefined;
    messages.push(...toMsgs(lines(step.id, draft, { ...ctx, count })));
    update = { brief: draft, messages, status: "chatting" };
  } else {
    const { brief, info, results } = await findResults(draft, ids);
    messages.push(...toMsgs(lines(step.id, draft, { ...ctx, count: resultCount(results) ?? 0 })));
    update = { brief: { ...brief, product_info: info, brand: draft.brand, focus: draft.focus, edits: draft.edits }, messages, status: "done", results, error: null };
  }

  const { data, error } = await admin()
    .from("brand_searches")
    .update({ ...update, title: draft.product || draft.brand?.name || null, updated_at: now() })
    .eq("id", id)
    .eq("user_id", userId)
    .eq("status", "chatting")
    .select(COLS)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new UserError("That question was already answered. Refresh the page.", 409);
  return data as Search;
}

/**
 * "Change" on one of the brand's answers (user, 2026-12-02: "select karne ke baad change karne ka option nhii milta"):
 * the chat goes back to that question. The answer and everything after it are removed and the brief is restored to
 * what it was before that answer, so the questions after it are asked again. Works on a finished search too (its
 * results are cleared and found again after the last answer).
 */
export async function rewind(userId: string, id: string, at: unknown): Promise<Search> {
  const s = await getSearch(userId, id);
  if (!s) throw new UserError("Search not found.", 404);
  if (s.status !== "chatting" && s.status !== "done") throw new UserError("This chat can't be changed right now.", 409);
  const i = typeof at === "number" && Number.isInteger(at) ? at : -1;
  const msg = s.messages[i];
  if (!msg || msg.role !== "user" || !msg.before) throw new UserError("That answer can't be changed. Start a new search?", 409);
  const edits = (s.brief?.edits ?? 0) + 1;
  if (edits > MAX_EDITS) throw new UserError("You've changed this chat a lot. Start a new search?", 429);
  const { data, error } = await admin()
    .from("brand_searches")
    .update({ brief: { ...msg.before, edits }, messages: s.messages.slice(0, i), status: "chatting", results: null, error: null, updated_at: now() })
    .eq("id", id)
    .eq("user_id", userId)
    .eq("status", s.status)
    .select(COLS)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new UserError("This chat just changed. Refresh the page.", 409);
  return data as Search;
}

export async function deleteSearch(userId: string, id: string): Promise<void> {
  if (!UUID.test(id)) throw new UserError("Search not found.", 404);
  const { error } = await admin().from("brand_searches").delete().eq("id", id).eq("user_id", userId);
  if (error) throw new Error(error.message);
}
