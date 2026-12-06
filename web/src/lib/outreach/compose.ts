import { z } from "zod";

/*
  The outreach message (no AI: a fixed template filled with the brand's offer and facts Kindred already has about the
  creator, i.e. their name and one of their own past reels that fits the product). Used by the offer form for the live
  preview and by the server for what is really sent, so both always match. The opt-out footer is added by the server
  and cannot be edited away. Budget text is part of the message only; it is never a filter or a stored price for
  matching (user, 2026-12-07: "budget ... ya bater" in the message).
*/

const line = (max: number) => z.string().trim().max(max).transform((s) => s.replace(/\s+/g, " "));

export const OfferSchema = z.object({
  brand: line(60).pipe(z.string().min(1, "Add your brand name.")),
  sender: line(60).pipe(z.string().min(1, "Add your name.")),
  website: line(120).optional().default(""),
  product: line(120).pipe(z.string().min(2, "Say which product they would feature.")),
  kind: z.enum(["paid", "barter", "both"]),
  budget: line(80).optional().default(""),
  deliverables: line(200).pipe(z.string().min(2, "Say what content you want, for example 1 reel + 2 stories.")),
  timeline: line(80).optional().default(""),
});
export type Offer = z.infer<typeof OfferSchema>;

export const KINDS: { value: Offer["kind"]; label: string }[] = [
  { value: "paid", label: "Paid" },
  { value: "barter", label: "Barter (free product)" },
  { value: "both", label: "Paid or barter" },
];

/** What a message may say about a creator: only real facts. `reel` = link to one of their own past reels that fits
 *  the product (the AI's short reel notes are not quoted: they are notes, not sentences). */
export type CreatorFacts = { username: string; name?: string | null; reel?: string | null };

/** "Riya Sharma ✨" -> "Riya". Handles, brand-like names and names with digits give no first name. */
export function firstName(full: string | null | undefined): string | null {
  const w = (full ?? "").replace(/[^\p{L}\s.'-]/gu, " ").trim().split(/\s+/)[0] ?? "";
  if (w.length < 2 || w.length > 20 || !/^\p{L}+$/u.test(w)) return null;
  return w[0].toUpperCase() + w.slice(1).toLowerCase();
}

export function lowerFirst(s: string): string {
  return s && /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
}

function upperFirst(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

/** Brand-typed text inside a sentence: no trailing full stop (the template adds its own punctuation). */
function bare(s: string): string {
  return s.trim().replace(/[.!\s]+$/, "");
}

function greeting(c: CreatorFacts): string {
  const n = firstName(c.name);
  return n ? `Hi ${n},` : "Hi there,";
}

/** The payment line of the email. */
function payLine(o: Offer): string {
  const budget = bare(o.budget);
  if (o.kind === "paid") return budget ? `A paid collaboration, with a budget of ${budget}` : "A paid collaboration (happy to discuss your fee)";
  if (o.kind === "barter") return `A barter collaboration: we will send you our ${bare(o.product)} to keep, in exchange for the content`;
  return budget ? `Paid or barter, whichever you prefer (our budget for a paid collaboration is ${budget})` : "Paid or barter, whichever you prefer";
}

/** The same, short, for a DM. */
function payShort(o: Offer): string {
  const budget = bare(o.budget);
  if (o.kind === "paid") return budget ? `as a paid collaboration (budget ${budget})` : "as a paid collaboration";
  if (o.kind === "barter") return "as a barter collaboration (you keep the product)";
  return budget ? `as a paid or barter collaboration, whichever you prefer (budget ${budget})` : "as a paid or barter collaboration, whichever you prefer";
}

export function subjectFor(o: Pick<Offer, "brand" | "kind">): string {
  const brand = o.brand || "our brand";
  const k = o.kind === "paid" ? "Paid collaboration with" : o.kind === "barter" ? "Barter collaboration with" : "Collaboration opportunity with";
  return `${k} ${brand}`.slice(0, 200);
}

function intro(o: Offer): string {
  return `I'm ${bare(o.sender)} from ${bare(o.brand)}${o.website ? ` (${bare(o.website)})` : ""}.`;
}

/** The editable part of the email. */
export function emailBody(o: Offer, c: CreatorFacts): string {
  const seen = c.reel
    ? `I came across your Instagram profile and really enjoyed your content, especially this reel: ${c.reel}`
    : "I came across your Instagram profile and really enjoyed your content.";
  return [
    greeting(c),
    "",
    `${intro(o)} ${seen}`,
    "",
    `Your style feels like a natural fit for our ${bare(o.product)}, and we would love to collaborate with you.`,
    "",
    "Here is what we have in mind:",
    `- Content: ${upperFirst(bare(o.deliverables))}`,
    `- Compensation: ${payLine(o)}`,
    ...(o.timeline ? [`- Timeline: ${upperFirst(bare(o.timeline))}`] : []),
    "",
    "If this sounds interesting, simply reply to this email and I will share the details.",
    "",
    "Best regards,",
    bare(o.sender),
    bare(o.brand),
  ].join("\n");
}

export function followupBody(o: Offer, c: CreatorFacts): string {
  return [
    greeting(c),
    "",
    `I wanted to follow up on my earlier email about a collaboration with ${bare(o.brand)} for our ${bare(o.product)}. Would you be interested? A quick yes or no would be perfectly fine.`,
    "",
    "Best regards,",
    bare(o.sender),
    bare(o.brand),
  ].join("\n");
}

/** Added by the server under every email; not editable. */
export function footer(optoutUrl: string): string {
  return `\n\n--\nSent via Kindred, a platform that helps brands find Instagram creators. If you would prefer not to receive brand offers by email, you can unsubscribe here: ${optoutUrl}`;
}

/** Short version for an Instagram DM, copied by the brand and sent by hand from its own account. */
export function dmText(o: Offer, c: CreatorFacts, replyEmail?: string | null): string {
  const n = firstName(c.name);
  return (
    `Hi${n ? ` ${n}` : ""}! ${intro(o)} I really enjoy your content, and we would love to collaborate with you on our ${bare(o.product)}: ` +
    `${lowerFirst(bare(o.deliverables))}, ${payShort(o)}. Would you be interested? Feel free to reply here${replyEmail ? ` or email me at ${replyEmail}` : ""}.`
  );
}

export const MAX_BODY = 3000;
