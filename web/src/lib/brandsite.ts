import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Read a brand's own website when it pastes the link into the chat (user, 2026-12-12: "agar koi apne brand ki website
 * ka link bhi de, to hum wo website check karein"). The text found goes to the AI next to what the brand typed, so the
 * "This is what we have understood" summary can use it. Experimental: local only until the user decides.
 *
 * Blocked sites are never forced open: no captcha solving, no pretending to be a browser. KindredBot says who it is
 * and obeys robots.txt rules written for it. When a site blocks automated visitors (403/429, Cloudflare or another
 * bot wall) or renders everything with JavaScript, Kindred reads only what the site publishes openly for machines:
 * its sitemap (product and collection addresses), its store feed (Shopify / WooCommerce) and schema.org data. If
 * nothing opens, the chat says so and the brand's own words are used.
 *
 * Safety: only public http(s) sites. Every hop (redirects included, at most 3) is resolved first and refused when it
 * points to a private, loopback, link-local or reserved address; 7 s per request, 1.5 MB per page, 2 pages at most
 * (the home page, plus /products.json when the site is a Shopify store).
 */

const URL_RE = /\b((?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,24}(?:\/[^\s]*)?)/i;
const SKIP = /(^|\.)(instagram|facebook|fb|youtube|youtu|wa|whatsapp|linkedin|twitter|x|threads|t|amazon|flipkart|meesho|myntra|gmail|google)\.(com|in|me|be|net|co)$/i;
const MAX_BYTES = 1_500_000;

// endings a brand's own site really uses; anything else after a dot is a sentence ("women.Our", "wash.Made"), not a link
const TLDS = new Set("com in co org net store shop online site io ai app me xyz info biz live world club design studio fashion boutique beauty life tech art cafe bio global co.in org.in net.in firm.in gen.in ind.in co.uk uk us ca au".split(" "));

/** The first website link in the brand's words (social and marketplace links are not the brand's own site). A word
 *  counts as a link only with http(s):// or www., or when it ends in a real lowercase site ending (user, 2026-12-12:
 *  "women.Our brand" was read as a link and the chat said it could not open it). */
export function findSiteUrl(text: string): URL | null {
  for (const m of text.matchAll(new RegExp(URL_RE, "gi"))) {
    const raw = m[1].replace(/[),.;!?]+$/, "");
    const at = m.index ?? 0;
    if (at > 0 && !/[\s(<"'“]/.test(text[at - 1])) continue; // inside another word, or an email address
    const explicit = /^(https?:\/\/|www\.)/i.test(raw);
    const host = raw.replace(/^https?:\/\//i, "").split(/[/?#]/)[0];
    const labels = host.split(".");
    const tld2 = labels.slice(-2).join(".").toLowerCase(), tld1 = labels[labels.length - 1];
    if (!explicit && (tld1 !== tld1.toLowerCase() || !(TLDS.has(tld2) || TLDS.has(tld1.toLowerCase())))) continue;
    try {
      const u = new URL(explicit && /^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
      if (!/^https?:$/.test(u.protocol) || u.username || u.password) continue;
      const h = u.hostname.replace(/^www\./, "");
      if (SKIP.test(h) || isIP(u.hostname)) continue;
      return u;
    } catch {
      continue;
    }
  }
  return null;
}

function privateIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19));
  }
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) return privateIp(v.slice(7));
  return v === "::" || v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe8") || v.startsWith("fe9") ||
    v.startsWith("fea") || v.startsWith("feb") || v.startsWith("ff");
}

async function publicHost(host: string): Promise<boolean> {
  try {
    const addrs = await lookup(host, { all: true });
    return addrs.length > 0 && addrs.every((a) => !privateIp(a.address));
  } catch {
    return false;
  }
}

type Got = { url: URL; type: string; body: string; status: number; blocked: boolean };
const WALL = /cf-chl|challenge-platform|cf_chl_opt|just a moment\.\.\.|attention required|verify you are (a )?human|captcha|access denied|px-captcha|perimeterx|datadome|pardon our interruption|request unsuccessful\. incapsula|bot detection/i;

/** GET a public URL, following at most 3 redirects, each checked. Returns the page (capped), its status and whether it
 *  is a bot wall, or null when it cannot be reached at all. */
async function getText(start: URL, accept: string): Promise<Got | null> {
  let url = start;
  for (let hop = 0; hop < 4; hop++) {
    if (!/^https?:$/.test(url.protocol) || !(await publicHost(url.hostname))) return null;
    const r = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(7000),
      headers: { "User-Agent": "Mozilla/5.0 (compatible; KindredBot/1.0; reads a brand's site at the brand's request)", Accept: accept },
    }).catch(() => null);
    if (!r) return null;
    if (r.status >= 300 && r.status < 400) {
      const loc = r.headers.get("location");
      if (!loc) return null;
      url = new URL(loc, url);
      continue;
    }
    if (!r.body) return null;
    const reader = r.body.getReader();
    const chunks: Uint8Array[] = [];
    let n = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.byteLength;
      chunks.push(value);
      if (n > MAX_BYTES) {
        await reader.cancel().catch(() => {});
        break;
      }
    }
    const body = new TextDecoder().decode(Buffer.concat(chunks.map((c) => Buffer.from(c))));
    const blocked = [401, 403, 407, 429, 503].includes(r.status) || !!r.headers.get("cf-mitigated") || (body.length < 60_000 && WALL.test(body));
    return { url, type: r.headers.get("content-type") ?? "", body, status: r.status, blocked };
  }
  return null;
}

const decode = (s: string) =>
  s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d));
const squash = (s: string) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const meta = (html: string, key: string) =>
  squash(html.match(new RegExp(`<meta[^>]+(?:name|property)=["']${key}["'][^>]*content=["']([^"']*)["']`, "i"))?.[1] ??
    html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:name|property)=["']${key}["']`, "i"))?.[1] ?? "");
const uniq = (xs: string[]) => [...new Set(xs.map((x) => x.trim()).filter(Boolean))];
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n).replace(/\s+\S*$/, "") + "…" : s);

// menu words that say nothing about what a brand sells
const NAV_NOISE = /^(home|shop( now| all)?|menu|search|cart|bag|wishlist|account|my account|profile|log ?in|sign ?(in|up)|register|contact( us)?|help|faq'?s?|support|shipping|returns?|refunds?|exchanges?|track( order)?|privacy( policy)?|terms.*|careers?|press|blog|stores?|store locator|gift cards?|sale|new|view all|see all|more|close|skip to content|english|inr|usd|₹.*|\d+)$/i;

/** The words in the site's links and menus (categories like "Shirts, Kurtas, Lipsticks" live here). */
function menuWords(html: string): string[] {
  return uniq([...html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => squash(m[1])))
    .filter((t) => t.length >= 3 && t.length <= 32 && !NAV_NOISE.test(t) && /[a-z]/i.test(t) && !/[{}<>=]|&&/.test(t))
    .slice(0, 45);
}

/** schema.org data many sites embed for Google: the organisation's own description, product names. */
function jsonLd(html: string): { about: string[]; products: string[] } {
  const about: string[] = [], products: string[] = [];
  const visit = (o: unknown): void => {
    if (!o || typeof o !== "object") return;
    if (Array.isArray(o)) return o.forEach(visit);
    const x = o as Record<string, unknown>;
    const type = String(Array.isArray(x["@type"]) ? (x["@type"] as unknown[])[0] : x["@type"] ?? "");
    if (/Organization|Brand|Store|LocalBusiness|Bakery|Restaurant|WebSite/i.test(type)) {
      for (const k of ["description", "slogan", "disambiguatingDescription"]) if (typeof x[k] === "string") about.push(squash(x[k] as string));
    }
    if (/Product/i.test(type) && typeof x.name === "string") products.push(squash(x.name));
    Object.values(x).forEach((v) => typeof v === "object" && visit(v));
  };
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { visit(JSON.parse(m[1].trim())); } catch { /* broken JSON-LD: skip it */ }
  }
  return { about: uniq(about).filter((t) => t.length > 20), products: uniq(products) };
}

function headings(html: string): string[] {
  return uniq([...html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)].map((m) => squash(m[1]))).filter((t) => t.length > 2 && t.length < 120);
}

function bodyText(html: string): string {
  return squash(html.replace(/<(script|style|noscript|svg|template|iframe|nav|footer|header|form)[\s\S]*?<\/\1>/gi, " "));
}

/** Same-site links to the brand's own story and to a shop / collection page. */
function findPages(html: string, base: URL): { about?: URL; shop?: URL } {
  const out: { about?: URL; shop?: URL } = {};
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let u: URL;
    try { u = new URL(decode(m[1]), base); } catch { continue; }
    if (u.hostname.replace(/^www\./, "") !== base.hostname.replace(/^www\./, "") || u.pathname === "/" ) continue;
    const text = squash(m[2]).toLowerCase(), path = u.pathname.toLowerCase();
    if (!out.about && (/about|our-?story|who-we-are|the-brand/.test(path) || /^(about( us)?|our story|who we are)$/.test(text))) out.about = u;
    if (!out.shop && /\/(collections|category|categories|shop|catalog|product-category)\b/.test(path)) out.shop = u;
  }
  return out;
}

/** A Shopify store lists its products and collections as JSON: names, types and tags say what it sells. */
async function shopify(origin: URL): Promise<string[]> {
  const [pr, co] = await Promise.all([
    getText(new URL("/products.json?limit=60", origin), "application/json").catch(() => null),
    getText(new URL("/collections.json?limit=40", origin), "application/json").catch(() => null),
  ]);
  const out: string[] = [];
  try {
    const items = ((pr && pr.status === 200 && JSON.parse(pr.body).products) ?? []) as { title?: string; product_type?: string; tags?: string[] | string }[];
    const types = uniq(items.map((p) => p.product_type ?? "")).slice(0, 12);
    const tagCount = new Map<string, number>();
    items.forEach((p) => (Array.isArray(p.tags) ? p.tags : String(p.tags ?? "").split(",")).forEach((t) => { t = t.trim(); if (t && t.length < 25) tagCount.set(t, (tagCount.get(t) ?? 0) + 1); }));
    const tags = [...tagCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([t]) => t);
    if (types.length) out.push(`Product types: ${types.join(", ")}`);
    if (items.length) out.push(`Products: ${uniq(items.map((p) => squash(p.title ?? ""))).slice(0, 28).join(" | ")}`);
    if (tags.length) out.push(`Common product tags: ${tags.join(", ")}`);
  } catch { /* not JSON */ }
  try {
    const cols = ((co && co.status === 200 && JSON.parse(co.body).collections) ?? []) as { title?: string }[];
    const names = uniq(cols.map((c) => squash(c.title ?? ""))).filter((t) => !/^(all|frontpage|home ?page|sale|new.*|best.?sellers?)$/i.test(t)).slice(0, 20);
    if (names.length) out.push(`Collections: ${names.join(", ")}`);
  } catch { /* not JSON */ }
  return out;
}

/** WooCommerce shops expose their catalogue through the public Store API. */
async function woocommerce(origin: URL): Promise<string[]> {
  const r = await getText(new URL("/wp-json/wc/store/v1/products?per_page=40", origin), "application/json").catch(() => null);
  try {
    const items = (r && r.status === 200 ? JSON.parse(r.body) : []) as { name?: string; categories?: { name?: string }[] }[];
    if (!Array.isArray(items) || !items.length) return [];
    const cats = uniq(items.flatMap((p) => (p.categories ?? []).map((c) => squash(c.name ?? "")))).slice(0, 12);
    return [cats.length ? `Product categories: ${cats.join(", ")}` : "", `Products: ${uniq(items.map((p) => squash(p.name ?? ""))).slice(0, 28).join(" | ")}`].filter(Boolean);
  } catch {
    return [];
  }
}

/** robots.txt: are there rules for KindredBot that forbid the home page? Also returns the sitemaps it lists. */
async function robots(origin: URL): Promise<{ blocked: boolean; sitemaps: URL[] }> {
  const r = await getText(new URL("/robots.txt", origin), "text/plain").catch(() => null);
  if (!r || r.status !== 200 || r.blocked) return { blocked: false, sitemaps: [] };
  const sitemaps: URL[] = [];
  let mine = false, blocked = false, inGroup = false;
  for (const raw of r.body.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const [k, v] = [m[1].toLowerCase(), m[2].trim()];
    if (k === "sitemap") { try { sitemaps.push(new URL(v, origin)); } catch { /* bad line */ } continue; }
    if (k === "user-agent") { if (!inGroup) mine = false; inGroup = true; if (/kindredbot/i.test(v)) mine = true; continue; }
    inGroup = false;
    if (mine && k === "disallow" && (v === "/" || v === "/*")) blocked = true;
  }
  return { blocked, sitemaps };
}

/** Product and collection names from the sitemap the site publishes for search engines ("/products/cotton-kurta-blue"
 *  -> "cotton kurta blue"). Sitemaps usually stay open when the pages sit behind a bot wall. */
async function sitemapWords(origin: URL, listed: URL[]): Promise<string[]> {
  const first = listed.find((u) => u.hostname.replace(/^www\./, "") === origin.hostname.replace(/^www\./, "")) ?? new URL("/sitemap.xml", origin);
  const top = await getText(first, "application/xml,text/xml").catch(() => null);
  if (!top || top.status !== 200 || top.blocked) return [];
  const locs = (xml: string) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => decode(m[1]));
  let urls = locs(top.body);
  if (/<sitemapindex/i.test(top.body)) {
    const kids = urls.filter((u) => /product|collection|categor|shop/i.test(u)).slice(0, 2);
    const got = await Promise.all((kids.length ? kids : urls.slice(0, 1)).map((u) => getText(new URL(u), "application/xml,text/xml").catch(() => null)));
    urls = got.flatMap((g) => (g && g.status === 200 && !g.blocked ? locs(g.body) : []));
  }
  const words = urls
    .filter((u) => /\/(products?|collections?|shop|categor(y|ies)|product-category|catalog)\//i.test(u))
    .map((u) => { try { return decodeURIComponent(new URL(u).pathname.split("/").filter(Boolean).pop() ?? ""); } catch { return ""; } })
    .map((slug) => slug.replace(/\.(html?|php)$/i, "").replace(/[-_]+/g, " ").replace(/\b[a-z0-9]*\d[a-z0-9]*\b/gi, " ").replace(/\s+/g, " ").trim())
    .filter((w) => w.length > 2 && w.split(" ").length <= 9);
  return uniq(words).slice(0, 45);
}

/** How the site was read: "ok" = its pages; "public" = it blocks automated visitors or shows no text without
 *  JavaScript, so only what it publishes for machines (sitemap, store feed, schema.org) was used; "blocked" / "robots"
 *  / "unreachable" = nothing could be read. */
export type SiteRead = { url: string; text: string; read: "ok" | "public" | "blocked" | "robots" | "unreachable" };

// a site read once is kept for 6 hours (the brand often answers "No, not quite" and the site is read again)
const cache = new Map<string, { at: number; value: SiteRead }>();
const CACHE_MS = 6 * 60 * 60 * 1000;

/** Reads the brand's site: home page, its About and one shop page, and the store's own product data when it has one;
 *  behind a bot wall, only the sitemap and store feed. Returns a plain-text digest for the AI, most telling parts first. */
export async function readBrandSite(url: URL): Promise<SiteRead> {
  const key = url.hostname.replace(/^www\./, "").toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  const done = (value: SiteRead) => { if (cache.size > 300) cache.clear(); cache.set(key, { at: Date.now(), value }); return value; };

  const origin = new URL(url.origin);
  const rules = await robots(origin);
  if (rules.blocked) return done({ url: origin.origin, text: "", read: "robots" });

  const page = await getText(url, "text/html,application/xhtml+xml").catch(() => null);
  const html = page && page.status === 200 && !page.blocked && /html/i.test(page.type) ? page.body : "";
  const base = page?.url ?? origin;

  // behind a wall, unreachable, or nothing readable without JavaScript: only what the site publishes for machines
  const thin = !html || bodyText(html).length < 250;
  const isShopify = /cdn\.shopify\.com|Shopify\.theme|shopify-section/i.test(html);
  const isWoo = /woocommerce|wp-content\/plugins\/woocommerce/i.test(html);
  const pages = html ? findPages(html, base) : {};
  const [aboutPage, shopPage, store, mapWords] = await Promise.all([
    pages.about ? getText(pages.about, "text/html").catch(() => null) : null,
    pages.shop && !isShopify ? getText(pages.shop, "text/html").catch(() => null) : null,
    isShopify || !html ? shopify(new URL(base.origin)).catch(() => [] as string[]) : isWoo ? woocommerce(new URL(base.origin)).catch(() => [] as string[]) : Promise.resolve([] as string[]),
    thin ? sitemapWords(new URL(base.origin), rules.sitemaps).catch(() => [] as string[]) : Promise.resolve([] as string[]),
  ]);
  const okPage = (g: Got | null) => (g && g.status === 200 && !g.blocked && /html/i.test(g.type) ? g.body : "");

  const ld = jsonLd(html);
  const title = squash(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  const descs = uniq([meta(html, "description"), meta(html, "og:description"), ...ld.about]).filter((d) => d.length > 25 && !/a\/b|variant|lorem ipsum/i.test(d));
  const ab = okPage(aboutPage), sh = okPage(shopPage);
  const aboutText = ab ? cut(uniq([...headings(ab).slice(0, 4), bodyText(ab)]).join(". "), 700) : "";
  const shopText = sh ? uniq([...headings(sh), ...menuWords(sh)]).slice(0, 30).join(", ") : "";
  const menu = html ? menuWords(html) : [];

  const parts = [
    title && `Title: ${title}`,
    descs.length && `Description: ${cut(descs.join(" / "), 500)}`,
    aboutText && `About page: ${aboutText}`,
    menu.length && `Menu and links: ${cut(menu.join(", "), 500)}`,
    ...store.map((x) => cut(x, 700)),
    ld.products.length && `Products named on the page: ${cut(ld.products.slice(0, 20).join(" | "), 400)}`,
    shopText && `Shop page: ${cut(shopText, 400)}`,
    mapWords.length && `Products and collections in the site's sitemap: ${cut(mapWords.join(" | "), 700)}`,
    html && `Headings: ${cut(headings(html).slice(0, 14).join(" | "), 400)}`,
    html && `Page text: ${cut(bodyText(html), 600)}`,
  ].filter((x): x is string => typeof x === "string" && x.length > 12 && !/: $/.test(x));
  const text = cut(parts.join("\n"), 3400);

  if (text.length < 60) return done({ url: base.origin, text: "", read: page?.blocked ? "blocked" : "unreachable" });
  // "public" only when a wall (or no answer) kept the pages closed; a JavaScript-only site read from its sitemap is "ok"
  return done({ url: base.origin, text, read: !html && (page?.blocked || !page || page.status !== 200) ? "public" : "ok" });
}
