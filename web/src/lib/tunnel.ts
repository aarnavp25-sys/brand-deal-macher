import "server-only";
import { admin } from "@/lib/supabase/admin";
import type { Category, Draft } from "@/lib/brief";
import type { ProductInfo } from "@/lib/product";

/*
  Photos for the search-loading tunnel (components/PhotoTunnel.tsx), from Unsplash (user's choice, 2026-12-07; Pinterest
  was ruled out: its terms forbid scraping and the pins are other people's work). Unsplash rules followed: images are
  hotlinked from images.unsplash.com, every photographer is credited with a link (utm_source=kindred), the key stays on
  the server. Answers are cached 24 h per query (table tunnel_photo_cache). No key or any failure = no photos; the
  tunnel then shows Kindred-coloured tiles.
*/

export type TunnelPhoto = { id: string; raw: string; color: string; by: string; by_url: string; link: string };

const CATEGORY_WORDS: Record<Category, string> = {
  "Beauty & Skincare": "skincare beauty",
  "Fashion & Clothing": "fashion outfit",
  "Jewelry & Accessories": "jewelry",
  "Food & Beverages": "food",
  "Fitness & Wellness": "fitness",
  "Home Decor & Handmade": "home decor",
  "Home & Household": "cozy home interior",
  "Parenting & Kids": "family kids",
  "Tech & Gadgets": "gadgets",
  "Travel & Explore": "travel",
  "Lifestyle & Daily Vlog": "lifestyle",
  "Entertainment & Comedy": "friends fun",
  "Music & Dance": "dance music",
  Automobile: "car",
  Gaming: "gaming setup",
  Sports: "sports",
  Pets: "pets dog cat",
  "Education & Finance": "study desk",
};

const TTL_MS = 24 * 3600 * 1000;
const UTM = "utm_source=kindred&utm_medium=referral";

/** "Mango pickle 500g jar" -> "mango pickle jar": the words a photo search understands. */
function clean(s: string): string {
  return s
    .toLowerCase()
    .replace(/\b\d+\s*(g|kg|ml|l|gm|pcs|pack|x)\b/g, " ")
    .replace(/[^a-z\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .slice(0, 4)
    .join(" ");
}

/** Search words for a brief: the product itself, then its category. */
export function tunnelQueries(brief: Draft & { product_info?: ProductInfo }): string[] {
  const info = brief.product_info;
  const product = clean(info?.product_words?.[0] || brief.product || info?.product_type || "");
  const cat = (brief.categories?.[0] ?? info?.category) as Category | undefined;
  const out = [product, cat ? CATEGORY_WORDS[cat] : "", "lifestyle aesthetic"].filter((q) => q.length >= 3);
  return [...new Set(out)].slice(0, 2);
}

async function unsplash(query: string): Promise<TunnelPhoto[]> {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) return [];
  const q = new URLSearchParams({ query, per_page: "30", orientation: "portrait", content_filter: "high" });
  const r = await fetch(`https://api.unsplash.com/search/photos?${q}`, {
    headers: { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" },
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  });
  if (!r.ok) throw new Error(`unsplash ${r.status}`);
  const j = (await r.json()) as {
    results?: { id: string; color?: string; urls?: { raw?: string }; links?: { html?: string }; user?: { name?: string; links?: { html?: string } } }[];
  };
  return (j.results ?? [])
    .filter((p) => p.urls?.raw?.startsWith("https://images.unsplash.com/"))
    .map((p) => ({
      id: p.id,
      raw: p.urls!.raw!,
      color: /^#[0-9a-f]{6}$/i.test(p.color ?? "") ? p.color! : "#3a2920",
      by: (p.user?.name ?? "Unsplash").slice(0, 60),
      by_url: `${p.user?.links?.html ?? "https://unsplash.com"}?${UTM}`,
      link: `${p.links?.html ?? "https://unsplash.com"}?${UTM}`,
    }));
}

async function cached(query: string): Promise<TunnelPhoto[]> {
  const db = admin();
  const { data } = await db.from("tunnel_photo_cache").select("photos,fetched_at").eq("query", query).maybeSingle();
  if (data && Date.now() - new Date(data.fetched_at as string).getTime() < TTL_MS) return data.photos as TunnelPhoto[];
  try {
    const photos = await unsplash(query);
    if (photos.length) await db.from("tunnel_photo_cache").upsert({ query, photos, fetched_at: new Date().toISOString() }, { onConflict: "query" });
    return photos;
  } catch (e) {
    console.error("tunnel photos:", (e as Error).message);
    return (data?.photos as TunnelPhoto[] | undefined) ?? []; // an old answer is better than none
  }
}

/** Up to 60 photos for this brief: product photos first, then its category. */
export async function tunnelPhotos(brief: Draft & { product_info?: ProductInfo }): Promise<{ photos: TunnelPhoto[]; source: "unsplash" | null }> {
  if (!process.env.UNSPLASH_ACCESS_KEY) return { photos: [], source: null };
  const lists = await Promise.all(tunnelQueries(brief).map(cached));
  const seen = new Set<string>();
  const photos = lists.flat().filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true))).slice(0, 60);
  return { photos, source: photos.length ? "unsplash" : null };
}
