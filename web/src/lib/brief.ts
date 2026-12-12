import { z } from "zod";

/*
  The brand brief, asked one question at a time in the chat (user, 2026-11-26). The brand's name is NOT a chat question:
  it is asked once in a pop-up right after Google sign-in (user, 2026-11-27: "Sign in aane ke baad sirf 'What is your
  name?' poochega ... ek pop-up type") and copied into every chat's brief. Five questions:
    1. about the brand            2. product to promote          3. creator categories (several, or all)
    4. who buys it mostly         5. creator gender + language preference (one screen)
  Then the brand sees the creators. Tone: casual, fun, Gen Z (user's ask). Values match creator_overview.
  No budget/price and no city (ruled out by the user).
*/

export const CATEGORIES = [
  "Beauty & Skincare",
  "Fashion & Clothing",
  "Jewelry & Accessories",
  "Food & Beverages",
  "Fitness & Wellness",
  "Home Decor & Handmade",
  "Home & Household",
  "Parenting & Kids",
  "Tech & Gadgets",
  "Travel & Explore",
  "Lifestyle & Daily Vlog",
  "Entertainment & Comedy",
  "Music & Dance",
  "Automobile",
  "Gaming",
  "Sports",
  "Pets",
  "Education & Finance",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const LANGUAGES = [
  { id: "hindi", label: "Hindi" },
  { id: "english", label: "English" },
  { id: "marathi", label: "Marathi" },
  { id: "gujarati", label: "Gujarati" },
  { id: "punjabi", label: "Punjabi" },
  { id: "bengali", label: "Bengali" },
  { id: "tamil", label: "Tamil" },
  { id: "telugu", label: "Telugu" },
  { id: "malayalam", label: "Malayalam" },
  { id: "kannada", label: "Kannada" },
  { id: "odia", label: "Odia" },
  { id: "assamese", label: "Assamese" },
] as const;
const LANG_IDS = LANGUAGES.map((l) => l.id) as [string, ...string[]];

export const BUYERS: Option[] = [
  { value: "men", label: "Mostly men" },
  { value: "women", label: "Mostly women" },
  { value: "all", label: "Everyone" },
];

export const CREATOR_GENDERS: Option[] = [
  { value: "female", label: "Female creator" },
  { value: "male", label: "Male creator" },
  { value: "any", label: "Either works" },
];

export const BriefSchema = z.object({
  /** What Kindred calls the brand (typed in the name pop-up). Never sent to the AI. Optional for chats from before
   *  2026-11-27. */
  name: z.string().trim().min(1).max(40).optional(),
  // a website link alone is enough too ("giva.co"): Kindred reads the site (lib/brandsite.ts)
  about: z.string().trim().max(1500).refine((v) => v.length >= 10 || /^(https?:\/\/)?(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,24}(\/\S*)?$/i.test(v), "Tell us a bit more, a sentence or two is perfect."),
  product: z.string().trim().min(2, "Drop the product name.").max(160),
  /** Empty = all categories. */
  categories: z.array(z.enum(CATEGORIES)).max(CATEGORIES.length),
  customer_gender: z.enum(["men", "women", "all"]),
  creator_gender: z.enum(["female", "male", "any"]),
  /** Empty = any language. */
  languages: z.array(z.enum(LANG_IDS)).max(LANGUAGES.length),
  /** Follower range from the two-handle slider; 5_000 / 100_000 = no limit on that side (lib/filters.ts; 10_000 until 2026-12-12). */
  followers_min: z.number().int().min(5_000).max(100_000),
  followers_max: z.number().int().min(5_000).max(100_000),
});
export type Brief = z.infer<typeof BriefSchema>;

/** The rule for the name typed in the name pop-up (letters, spaces, . ' -). */
export const TypedName = z
  .string()
  .trim()
  .min(1, "What should I call you?")
  .max(40, "Just your first name is fine.")
  .regex(/^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u, "Just your name is fine, no numbers or symbols.");

/* ------------------------------------------------------------------------------------------------------------
   Questions. Fixed for now (no LLM).
------------------------------------------------------------------------------------------------------------ */

export type Option = { value: string; label: string };
export type StepId = "about" | "confirm" | "more" | "focus" | "product" | "categories" | "customer_gender" | "followers" | "creator";
export type Step = {
  id: StepId;
  /** text = type an answer; single = tap one (with creator counts); choice = tap one (no counts, no typing);
   *  multi = tap several; range = two-handle follower slider; creator = gender + languages on one screen */
  kind: "text" | "single" | "choice" | "multi" | "range" | "creator";
  question: string;
  placeholder?: string;
  max?: number;
  options?: Option[];
  /** For multi steps: the option that means "no filter" (stored as an empty list). */
  anyValue?: string;
};

/** Category answer meaning "Kindred, you pick" (user, 2026-11-27: nothing is pre-ticked; this option sits below). */
export const KINDRED_DECIDES = "~kindred";

export const STEPS: Step[] = [
  {
    id: "about",
    kind: "text",
    question: "What's your brand? What do you do? Spill it all.",
    placeholder: "e.g. We pour small-batch soy candles with desi scents like mogra and chai. Or paste your website link.",
    max: 1500,
  },
  {
    id: "confirm",
    kind: "choice",
    question: "Is this what you mean?",
    options: [
      { value: "yes", label: "Yes, that's it" },
      { value: "no", label: "No, not quite" },
    ],
  },
  {
    id: "more",
    kind: "text",
    question: "Could you explain it again?",
    placeholder: "e.g. It's not a store, it's a website that builds your resume in 2 minutes.",
    max: 1000,
  },
  {
    id: "focus",
    kind: "choice",
    question: "Are you planning to promote a particular product, or your brand in general?",
    options: [
      { value: "product", label: "A particular product" },
      { value: "brand", label: "My brand in general" },
    ],
  },
  {
    id: "product",
    kind: "text",
    question: "Love that. Which product should creators hype first?",
    placeholder: "e.g. Mogra candle gift box",
    max: 160,
  },
  {
    id: "categories",
    kind: "multi",
    question: "Which kinds of creators would you like? Pick as many as you want, or let Kindred decide.",
    options: [
      ...CATEGORIES.map((c) => ({ value: c, label: c })),
      { value: "*", label: "All of them" },
      { value: KINDRED_DECIDES, label: "Let Kindred decide" },
    ],
    anyValue: "*",
  },
  {
    id: "customer_gender",
    kind: "single",
    question: "Who's actually buying it?",
    options: BUYERS,
  },
  {
    id: "followers",
    kind: "range",
    question: "How big should the creators be? Drag both ends to set the follower range.",
  },
  {
    id: "creator",
    kind: "creator",
    question: "Last one. What kind of creator, and any language preference?",
    options: [...LANGUAGES.map((l) => ({ value: l.id, label: l.label })), { value: "*", label: "Any language" }],
    anyValue: "*",
  },
];

export const STEP_BY_ID = Object.fromEntries(STEPS.map((s) => [s.id, s])) as Record<StepId, Step>;

/**
 * What the AI understood about the brand after the first answer (user, 2026-11-27). kind: "single" = the brand is one
 * thing (a website, an app, one service, one product), so no product question; "range" = it sells several products,
 * so Kindred asks whether to promote one product or the whole brand. source "keywords" = AI off or failed: the old
 * flow (product question right away), no summary.
 */
export type BrandView = { name: string; summary: string; kind: "single" | "range"; source: "ai" | "keywords" };

/** The brand can say "No, not quite" and explain again ONCE; Kindred then shows its new understanding and goes on
 *  without asking again (user, 2026-11-27: "pehli baar yahan pe hi samajh jaani hai"). */
export const MAX_EXPLAINS = 1;

/** The answers so far plus where the chat is in the brand-understanding loop. */
export type Draft = Partial<Brief> & {
  brand?: BrandView;
  /** the brand said "Yes, that's it" (or explained MAX_EXPLAINS times) */
  confirmed?: boolean;
  /** the brand said "No, not quite": the next step is "more" */
  more?: boolean;
  explains?: number;
  focus?: "product" | "brand";
  /** the brand tapped "Let Kindred decide"; `categories` holds what Kindred picked */
  categories_by_kindred?: boolean;
  /** the brand's website, when it pasted one, and how it could be read (lib/brandsite.ts) */
  site?: { url: string; read: "ok" | "public" | "blocked" | "robots" | "unreachable" };
  /** times the brand went back to change an answer (lib/searches.ts rewind) */
  edits?: number;
  /** "Who's buying" was answered by the brand's own words ("clothes for men"), so it is not asked */
  buyers_from_words?: boolean;
  /** creator gender pre-picked from "made for men/women" on something worn (buyersFromWords); still changeable */
  creator_from_words?: boolean;
};

/** Products a creator wears or puts on their own body on camera: made for men → male creators, for women → female. */
const WORN: string[] = ["Fashion & Clothing", "Jewelry & Accessories", "Beauty & Skincare"];

/**
 * The brand already said who the product is for. Two questions follow from that (user, 2026-12-09):
 *  - "Who's actually buying it?" (jab main keh raha hoon ki hum men's ke liye clothes banate hain, to wo women wala
 *    question pooch kyun raha hai?): made for men/women answers it, so it is skipped.
 *  - creator gender ("men's ke liye clothes banata hoon, to male creator hi chahiye rahenge na"): for something worn or
 *    put on the body (WORN), the creator who shows it is of that gender; pre-picked, still shown and changeable on
 *    the last question, which then asks only for the language.
 * Only from the AI's reading of the brand's own words (the keyword fallback is too rough), never over an answer the
 * brand gave, and undone when a new reading says otherwise.
 */
export function buyersFromWords(d: Draft & { product_info?: { made_for?: string; source?: string; category?: string } }): void {
  const info = d.product_info;
  const m = info?.source === "ai" ? info.made_for : undefined;
  const one = m === "men" || m === "women" ? m : undefined;
  if (d.buyers_from_words && d.customer_gender !== one) {
    delete d.customer_gender;
    d.buyers_from_words = false;
  }
  if (d.customer_gender === undefined && one) {
    d.customer_gender = one;
    d.buyers_from_words = true;
  }
  const g = one && WORN.includes(info?.category ?? "") ? (one === "men" ? "male" : "female") : undefined;
  if (d.creator_from_words && d.creator_gender !== g) {
    delete d.creator_gender;
    d.creator_from_words = false;
  }
  if (d.creator_gender === undefined && g) {
    d.creator_gender = g;
    d.creator_from_words = true;
  }
}

/** The next question. The order is fixed; confirm / more / focus / product appear only when they apply. */
export function nextStep(d: Draft): Step | null {
  if (d.about === undefined) return STEP_BY_ID.about;
  const ai = d.brand?.source === "ai";
  if (ai && !d.confirmed) return d.more ? STEP_BY_ID.more : STEP_BY_ID.confirm;
  if (ai && d.brand!.kind === "range" && !d.focus) return STEP_BY_ID.focus;
  const wantsProduct = !ai || d.focus === "product";
  if (wantsProduct && d.product === undefined) return STEP_BY_ID.product;
  if (d.categories === undefined) return STEP_BY_ID.categories;
  if (d.customer_gender === undefined) return STEP_BY_ID.customer_gender;
  if (d.followers_min === undefined || d.followers_max === undefined) return STEP_BY_ID.followers;
  if (d.creator_gender === undefined || d.languages === undefined) return STEP_BY_ID.creator;
  return null;
}

const label = (opts: Option[], v: string) => opts.find((o) => o.value === v)!.label;

function parseMulti(step: Step, raw: unknown): { values: string[]; text: string } {
  const opts = step.options!;
  const allowed = new Set(opts.map((o) => o.value));
  if (!Array.isArray(raw) || raw.length === 0 || raw.some((v) => typeof v !== "string" || !allowed.has(v))) {
    throw new Error("Pick at least one.");
  }
  const picked = [...new Set(raw as string[])];
  if (picked.includes(step.anyValue!)) return { values: [], text: label(opts, step.anyValue!) };
  // "Let Kindred decide" can come with the brand's own picks (user, 2026-12-12: both together, or either alone)
  if (picked.includes(KINDRED_DECIDES)) {
    const own = picked.filter((v) => v !== KINDRED_DECIDES);
    return { values: [KINDRED_DECIDES, ...own], text: [label(opts, KINDRED_DECIDES), ...own.map((v) => label(opts, v))].join(", ") };
  }
  return { values: picked, text: picked.map((v) => label(opts, v)).join(", ") };
}

/** Validates one answer. Returns the fields to store and the text for the brand's chat bubble. */
export function parseAnswer(step: Step, raw: unknown): { patch: Draft; label: string } {
  if (step.id === "more") {
    const value = z.string().trim().min(5, "Tell me a little more, a sentence is enough.").max(1000).parse(typeof raw === "string" ? raw : "");
    return { patch: { about: value }, label: value }; // the caller appends it to the first description
  }
  if (step.kind === "range") {
    const r = (raw ?? {}) as { min?: unknown; max?: unknown };
    const ok = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 5_000 && v <= 100_000;
    if (!ok(r.min) || !ok(r.max) || r.min >= r.max) throw new Error("Pick a follower range between 5K and 100K.");
    return { patch: { followers_min: r.min, followers_max: r.max }, label: followersLabel(r.min, r.max) };
  }
  if (step.kind === "choice") {
    if (typeof raw !== "string" || !step.options!.some((o) => o.value === raw)) throw new Error("Tap one of the options.");
    const patch: Draft =
      step.id === "confirm" ? (raw === "yes" ? { confirmed: true } : { more: true }) : { focus: raw as "product" | "brand" };
    return { patch, label: label(step.options!, raw) };
  }
  if (step.kind === "text") {
    const field = BriefSchema.shape[step.id as "about" | "product"];
    const value = field.parse(typeof raw === "string" ? raw : "");
    return { patch: { [step.id]: value }, label: value };
  }
  if (step.kind === "single") {
    if (typeof raw !== "string" || !step.options!.some((o) => o.value === raw)) throw new Error("Pick one of the options.");
    return { patch: { [step.id]: raw }, label: label(step.options!, raw) };
  }
  if (step.kind === "multi") {
    const m = parseMulti(step, raw);
    return { patch: { [step.id]: m.values }, label: m.text };
  }
  // creator: { creator_gender, languages }
  const r = (raw ?? {}) as { creator_gender?: unknown; languages?: unknown };
  if (typeof r.creator_gender !== "string" || !CREATOR_GENDERS.some((o) => o.value === r.creator_gender)) {
    throw new Error("Pick female, male or either.");
  }
  const m = parseMulti(step, r.languages);
  return {
    patch: { creator_gender: r.creator_gender as Brief["creator_gender"], languages: m.values },
    label: `${label(CREATOR_GENDERS, r.creator_gender)}, ${m.text}`,
  };
}

/* Simple category guess from the brand's own words, pre-selected in question 3. Product words count first. */
export const CATEGORY_WORDS: [Category, RegExp][] = [
  ["Home Decor & Handmade", /\b(candles?|decor|handmade|pottery|ceramic|macrame|crochet|art prints?|wall art|diya|resin|terracotta)\b/i],
  ["Beauty & Skincare", /\b(skin ?care|serum|face ?wash|moisturi[sz]er|sunscreen|makeup|lipstick|kajal|hair ?(oil|care)|shampoo|soaps?|beauty|nail|perfume|fragrance|attar)\b/i],
  ["Jewelry & Accessories", /\b(jewel(le)?ry|earrings?|necklaces?|rings?|bracelets?|bangles?|anklets?|watch(es)?|handbags?|bags?|sunglasses|accessor(y|ies))\b/i],
  ["Parenting & Kids", /\b(kids?|baby|babies|toys?|children|toddlers?)\b/i],
  ["Fashion & Clothing", /\b(kurta|kurti|saree|sari|dress(es)?|clothing|apparel|t-?shirts?|shirts?|ethnic ?wear|lehenga|denim|hoodies?|footwear|sneakers?|shoes)\b/i],
  ["Food & Beverages", /\b(food|snacks?|pickles?|achaar|achar|tea|chai|coffee|spices?|masala|sweets?|mithai|chocolates?|bakery|cookies|namkeen|ghee|honey|millets?|juice)\b/i],
  ["Fitness & Wellness", /\b(protein|supplements?|yoga|gym|fitness|workout|wellness|ayurved(a|ic)|herbal|nutrition)\b/i],
  ["Tech & Gadgets", /\b(phones?|gadgets?|earbuds|headphones|chargers?|laptops?|smart ?watch|electronics|tech)\b/i],
  ["Home & Household", /\b(cleaning|kitchen|utensils?|cookware|appliances?|bedsheets?|storage|detergent|home care)\b/i],
  ["Travel & Explore", /\b(travel|luggage|trips?|tours?|backpacks?|homestays?|hotels?)\b/i],
  ["Pets", /\b(pets?|dogs?|cats?|puppy|kitten)\b/i],
  ["Automobile", /\b(cars?|bikes?|helmets?|motorcycles?|automobile|scooters?)\b/i],
  ["Gaming", /\b(gaming|games?|esports|console)\b/i],
  ["Education & Finance", /\b(courses?|learning|coaching|finance|investing|stocks|study|tuition)\b/i],
  ["Music & Dance", /\b(music|instruments?|guitars?|dance classes?)\b/i],
  ["Sports", /\b(cricket|football|badminton|sports?|running shoes)\b/i],
];

export function guessCategory(product: string, about = ""): Category | null {
  for (const text of [product, about]) {
    for (const [cat, re] of CATEGORY_WORDS) if (re.test(text)) return cat;
  }
  return null;
}

export function shortCategory(c: string | null | undefined): string {
  return (c ?? "").split(" & ")[0];
}

/** "10K", "45K", "100K" */
export function kFormat(n: number): string {
  return `${Math.round(n / 1000)}K`;
}

/** The chosen range in words: "20K–60K followers", "Up to 50K followers", "50K+ followers", "Any size (5K–100K)". */
export function followersLabel(min: number, max: number): string {
  const lo = min > 5_000, hi = max < 100_000;
  if (lo && hi) return `${kFormat(min)}–${kFormat(max)} followers`;
  if (hi) return `Up to ${kFormat(max)} followers`;
  if (lo) return `${kFormat(min)}+ followers`;
  return "Any size (5K–100K followers)";
}
