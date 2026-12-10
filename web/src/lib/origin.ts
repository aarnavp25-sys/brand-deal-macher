/**
 * The site's public origin (https://domain) for one request.
 * Behind a reverse proxy (Docker on Vultr: Caddy -> Next.js standalone) `req.nextUrl.origin` is the container's bind
 * address (https://0.0.0.0:3000), so redirects pointed there and the CSRF check in proxy.ts refused every POST
 * (found 2026-12-10 in the local Caddy test). The proxy's Host / X-Forwarded-* headers carry the real address;
 * on Vercel and in local dev they give the same result as before.
 */
export function publicOrigin(req: Request): string {
  const h = req.headers;
  const first = (v: string | null) => (v ?? "").split(",")[0].trim();
  const host = first(h.get("x-forwarded-host")) || first(h.get("host"));
  const own = new URL(req.url);
  const proto = first(h.get("x-forwarded-proto")) || own.protocol.replace(":", "");
  if (host && /^[a-z0-9.-]+(:\d+)?$/i.test(host) && (proto === "https" || proto === "http")) return `${proto}://${host}`;
  return own.origin;
}
