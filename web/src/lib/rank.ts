import "server-only";
import { type Brief, type Category, LANGUAGES, guessCategory, shortCategory } from "@/lib/brief";
import { passes } from "@/lib/filters";
import { type Creator, type Entry, MIN_SHOWN, pool, widen, wordsRegex } from "@/lib/matching";
import { type FitReel, offCategoryThin } from "@/lib/review";
import { GENERIC_PRODUCT_WORD } from "@/lib/product";

/*
  Demo ranking (user, 2026-11-26): from the creators that pass the brand's chat choices, the top 20 by a candidate
  score. No LLM: same choices and same data always give the same list.

  Relevance to the PRODUCT leads, not the category label (2026-11-26: a nail-art studio reached a watch brand's top
  20 because the brand had ticked Beauty; on 2026-11-20 a dermatology page passed as "Beauty" the same way).
  The chosen categories only decide where to look.

  Candidate score, 0-100:
    product relevance 35  share of their 12 reels in the product's own category (x1), a close category (x0.8,
                          the fixed neighbours agreed on 2026-11-20) or Lifestyle (x0.5); + reels that show the
                          product itself. Below 0.2 = no link to the product: never in the top 20 (if at least 5 have one).
    audience fit      15  their audience (estimated) vs the brand's buyers
    engagement        15  percentile on Kindred
    reach             10  percentile of median views / followers
    on camera         10  share of reels where the creator is on screen or speaks (a portfolio of clients' looks
                          or a studio page scores low here and gets a label; portfolio pages are never in the top 20)
    language           5  chosen language is their main one (1), one they also speak (0.7), no talking (0.6)
    regularity         4  reels per week, 3+ = full
    brand ready        3  brand collabs or sponsored reels seen
    quality            3  AI content quality good / ok
  Unknown product category (no keyword match): relevance = share of reels in the chosen categories.

  Only creators linked to the product are shown (user, 2026-12-01: "agar woh fit hai brand ke liye toh hi dikhana"):
  relevance >= 0.2. When fewer than 10 such creators meet every choice, creators a little outside the choices
  (lib/matching widen(): related category, any followers, any language) are added only if THEY are linked to the
  product too, after the others, each saying which choices it misses (`unmet`). Fewer than 10 is fine.
  Each creator carries the reels that show products like the brand's (`reels`, with links).
*/

export type Ranked = Creator & { score: number; reasons: string[]; label: string | null; unmet?: string[]; reels?: FitReel[] };
export type ResultsV5 = { version: 5; generated_at: string; considered: number; relevant: number; top: Ranked[] };

const TOP = 10; // at most 10 (user, 2026-12-12; 20 before)
const MIN_RELEVANCE = 0.2;
const LIFESTYLE: Category = "Lifestyle & Daily Vlog";

/** Close categories whose creators naturally show the product (fixed list, agreed 2026-11-20). */
const NEIGHBOURS: Partial<Record<Category, Category[]>> = {
  "Jewelry & Accessories": ["Fashion & Clothing"],
  "Fashion & Clothing": ["Jewelry & Accessories", "Beauty & Skincare"],
  "Beauty & Skincare": ["Fashion & Clothing"],
  "Fitness & Wellness": ["Sports"],
  Sports: ["Fitness & Wellness"],
  "Tech & Gadgets": ["Gaming"],
  Gaming: ["Tech & Gadgets"],
  "Home Decor & Handmade": ["Home & Household"],
  "Home & Household": ["Home Decor & Handmade"],
};

// Words that describe a product but are not the product (they would match unrelated reels).
const STOP = new Set(
  ("the and for with from box pack packs set kit gift new our jar bottle men mens women womens kids girls boys size small large " +
    "starter premium natural organic minimal festive classic fresh pure homemade handmade original special combo best daily " +
    "edition range collection style plain brand brands sell sells selling midpremium").split(" "),
);

function productWords(product: string): string[] {
  const ws = (product.toLowerCase().match(/[a-z][a-z'-]{3,}/g) ?? []).map((w) => w.replace(/'s$/, "")).filter((w) => !STOP.has(w) && !GENERIC_PRODUCT_WORD.test(w));
  return [...new Set(ws)].slice(0, 5);
}

const AUDIENCE: Record<string, string> = { women: "mostly women", men: "mostly men", unisex: "men and women" };

type Ctx = { b: Brief; prodRe: RegExp | null; productCat: Category | null; close: Category[] };

function relevance(e: Entry, c: Ctx): { rel: number; seen: number; line: string | null } {
  const reels = e.reels_noted;
  const seen = productReels(e, c).length;
  if (!c.productCat) {
    const n = c.b.categories.length ? c.b.categories.reduce((a, k) => a + (e.content_mix[k] ?? 0), 0) : reels * 0.6;
    const rel = Math.min(1, n / reels + 0.15 * Math.min(seen, 3));
    return { rel, seen, line: c.b.categories.length && n > 0 ? `${Math.min(n, reels)} of their last ${reels} reels are in your categories` : null };
  }
  const own = e.content_mix[c.productCat] ?? 0;
  const close = c.close.reduce((a, k) => a + (e.content_mix[k] ?? 0), 0);
  const life = c.productCat === LIFESTYLE ? 0 : e.content_mix[LIFESTYLE] ?? 0;
  const rel = Math.min(1, (own + 0.8 * close + 0.5 * life) / reels + 0.15 * Math.min(seen, 3));
  const parts: string[] = [];
  if (own) parts.push(`${own} ${shortCategory(c.productCat).toLowerCase()}`);
  if (close) parts.push(`${close} ${c.close.map((k) => shortCategory(k).toLowerCase()).join("/")}`);
  if (life && !own && !close) parts.push(`${life} lifestyle`);
  return { rel, seen, line: parts.length ? `Of their last ${reels} reels: ${parts.join(", ")}` : null };
}

/** Their reels that show products like the brand's (code match on the reel notes). */
function productReels(e: Entry, c: Ctx): FitReel[] {
  if (!c.prodRe) return [];
  return e.reels
    .filter((r) => c.prodRe!.test(`${r.topic} ${r.products.map((p) => `${p.item} ${p.type}`).join(" ")}`))
    .map((r) => ({ reel: r.reel, topic: r.topic.slice(0, 120), code: r.code, kind: "product" as const }));
}

function score(e: Entry, c: Ctx): { score: number; rel: number; reasons: string[]; label: string | null } {
  const { b } = c;
  const reasons: string[] = [];
  const { rel, seen, line } = relevance(e, c);
  if (seen > 0) reasons.push(`Products like yours on camera in ${seen} of their last ${e.reels_noted} reels`);
  if (line) reasons.push(line);

  const aud = e.creator.audience_gender;
  const audFit = b.customer_gender === "all" ? (aud === "unisex" ? 1 : 0.8) : aud === b.customer_gender ? 1 : aud === "unisex" ? 0.7 : 0.2;
  if (aud && (b.customer_gender === "all" || aud === b.customer_gender)) reasons.push(`Audience ${AUDIENCE[aud] ?? aud} (estimated)`);

  const n = Math.max(e.reels.length, 1);
  const present = e.reels.filter((r) => r.on_camera || r.speaks).length / n;
  const onScreen = e.reels.filter((r) => r.on_camera).length;
  const showcase = e.reels.filter((r) => r.format === "work_showcase").length;
  let label: string | null = null;
  if ((e.sells_own_products || e.offers_services) && onScreen < n / 2 && showcase >= 3) label = "Portfolio page: mostly shows clients' looks or their own work, rarely on camera";
  else if (e.sells_own_products && e.offers_services) label = "Runs their own studio or business";

  const main = e.main_language === "hindi" || e.main_language === "hindi_urdu" ? "hindi" : (e.main_language ?? "").replace(/^other:/, "");
  const langFit = !b.languages.length ? 1 : e.facet.l.length === 0 ? 0.6 : b.languages.includes(main) ? 1 : 0.7;
  if (b.languages.length && langFit === 1) reasons.push(`Talks mainly in ${LANGUAGES.find((l) => l.id === main)?.label ?? main}`);

  const regular = Math.min(1, (e.creator.reels_per_week ?? 0) / 3);
  const ready = e.creator.brand_collabs === "yes" ? 1 : e.creator.brand_collabs === "maybe" ? 0.6 : 0.4;
  const quality = e.quality === "good" ? 1 : 0.6;
  if (e.eng_pct >= 0.75) reasons.push(`Engagement in the top ${Math.max(1, Math.round((1 - e.eng_pct) * 100))}% on Kindred`);
  if (e.reach_pct >= 0.75) reasons.push("Reels reach well beyond their followers");
  if (e.creator.brand_collabs === "yes") reasons.push(e.creator.collab_brands.length ? `Has worked with ${e.creator.collab_brands.slice(0, 2).join(", ")}` : "Has done brand collabs");

  const total =
    35 * rel + 15 * audFit + 15 * e.eng_pct + 10 * e.reach_pct + 10 * present + 5 * langFit + 4 * regular + 3 * ready + 3 * quality;
  return { score: Math.round(total), rel, reasons: reasons.slice(0, 4), label };
}

/** Off-category creators with too little of the product's world (same rule as the AI review, lib/review.ts). */
function thin(e: Entry | undefined, c: Ctx): boolean {
  if (!e || !c.productCat) return false;
  const shows = productReels(e, c).filter((r) => r.kind === "product").length;
  return offCategoryThin(e, shows, { category: c.productCat, close_categories: c.close });
}
const entry0 = (all: Entry[], u: string) => all.find((e) => e.creator.username === u);

export async function rankCreators(b: Brief): Promise<ResultsV5> {
  const everyone = await pool();
  const entries = everyone.filter((e) => passes(e.facet, b));
  const productCat = guessCategory(b.product, b.about);
  const ctx: Ctx = { b, prodRe: wordsRegex(productWords(b.product)), productCat, close: productCat ? NEIGHBOURS[productCat] ?? [] : [] };
  // only the niche the brand asked for (user, 2026-12-12): its categories, or the product's own when it picked all
  const niche = b.categories.length ? new Set<string>(b.categories) : productCat ? new Set<string>([productCat, ...ctx.close]) : null;
  const inNiche = (c: string | null | undefined) => !niche || niche.has(c ?? "");
  const byScore = (a: { score: number; followers: number; username: string }, x: { score: number; followers: number; username: string }) =>
    x.score - a.score || x.followers - a.followers || a.username.localeCompare(x.username);
  const scored = entries
    .map((e) => {
      const s = score(e, ctx);
      return { ...e.creator, score: s.score, reasons: s.reasons, label: s.label, rel: s.rel, thin: thin(e, ctx), reels: productReels(e, ctx).slice(0, 4) };
    })
    .sort(byScore);
  // Portfolio pages (clients' looks / own work, owner rarely on camera) are not creators for a brand reel:
  // never in the top 20 (user, 2026-11-26, about a designer's showcase page in a watch search).
  const usable = scored.filter((x) => !x.label?.startsWith("Portfolio") && !x.thin && inNiche(x.category));
  // only creators linked to the product (no filler, user 2026-12-01)
  const related = usable.filter((x) => x.rel >= MIN_RELEVANCE);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  // creators linked to the product first, then the niche's other creators while the pool is small (user, 2026-12-12)
  const top: Ranked[] = [...related, ...usable.filter((x) => x.rel < MIN_RELEVANCE)].slice(0, TOP).map(({ rel, thin, ...x }) => x);
  if (top.length < MIN_SHOWN) {
    // look a little wider, but keep only creators linked to the product
    const extra = widen(everyone, b, new Set(entries.map((e) => e.creator.username)), 100)
      .map(({ entry, unmet }) => {
        const s = score(entry, ctx);
        return { ...entry.creator, score: s.score, reasons: s.reasons, label: s.label, rel: s.rel, unmet, reels: productReels(entry, ctx).slice(0, 4) };
      })
      .filter((x) => inNiche(x.category) && x.rel >= MIN_RELEVANCE && !x.label?.startsWith("Portfolio") && !thin(entry0(everyone, x.username), ctx))
      .sort((a, x) => a.unmet.length - x.unmet.length || byScore(a, x));
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    top.push(...extra.slice(0, MIN_SHOWN - top.length).map(({ rel, ...x }) => x));
  }
  return {
    version: 5,
    generated_at: new Date().toISOString(),
    considered: entries.length,
    relevant: related.length,
    top,
  };
}
