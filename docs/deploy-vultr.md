# Deploying Kindred on Vultr

How the Kindred website (`web/`) runs on one Vultr server with Docker, and why the data stays on Supabase.
Files: `web/Dockerfile`, `web/.dockerignore`, `deploy/vultr/` (compose, Caddyfile, scripts, `.env.example`).
Prepared and tested locally on 2026-12-10 (same image behind Caddy HTTPS on localhost); not yet run on a real server.

## Decision: keep Supabase, Vultr only runs the website

Kindred uses four parts of Supabase, not just a Postgres database:

| Supabase part | Used for | If we moved to Vultr Managed PostgreSQL |
|---|---|---|
| Auth | Google sign-in for brands (`GoogleButton`, `/auth/callback`, session cookies in `proxy.ts`) | rebuild sign-in, sessions and every user account |
| Data API (supabase-js) | every read/write in `lib/*` (searches, creators, payments, outreach) | rewrite the whole data layer to SQL |
| Storage | creator photos with signed links (`creator-photos/`) | move files to Vultr Object Storage and rewrite the links |
| RLS + migrations | security rules in `web/db/migrations/` | redo them on a plain database |

Vultr's managed PostgreSQL is only the database; it has none of the other three. Moving would be a rewrite of
sign-in, the data layer and storage, plus copying users and data, for no gain at this size. Self-hosting Supabase
on a Vultr server is possible (Vultr has a Supabase marketplace app) but means running and backing up about ten
containers ourselves. So: **Supabase stays as it is; Vultr replaces only Vercel.** No database change at all.

**Region:** the Supabase project is in Singapore (ap-southeast-1). Each page makes several database calls, so the
server must be next to it: **Vultr Singapore**, not Mumbai/Delhi/Bangalore (each call would cross Mumbai↔Singapore).
Vercel's functions were moved to Singapore (`sin1`) for the same reason.

## What runs on the server

`deploy/vultr/docker-compose.yml`, in `/opt/kindred`:

- **web**: the Next.js site as a standalone Node server (`node server.js`, port 3000 inside Docker only).
  Image built from `web/Dockerfile` (node:24-alpine, ~300 MB, runs as a non-root user, health check on /privacy).
- **caddy**: HTTPS on 80/443 with automatic Let's Encrypt certificates for `DOMAIN`; forwards to `web:3000`.
- **cron**: replaces Vercel Cron (`web/vercel.json`): calls `/api/outreach/cron` daily at 04:30 UTC (10:00 IST)
  with `Authorization: Bearer CRON_SECRET`. BusyBox crond does not hand the container env to jobs, so the secret is
  written to a root-only file at start and read by the job (a literal `$CRON_SECRET` in the crontab would be empty).

Secrets live only in `/opt/kindred/.env` (chmod 600), never in the image. The two `NEXT_PUBLIC_SUPABASE_*` values are
public and are baked in at build time (Next.js needs them during `next build`, also for the CSP in `next.config.ts`).

## Code changes needed for a server behind a proxy (done 2026-12-10)

- `next.config.ts`: `output: "standalone"` when `NEXT_OUTPUT=standalone` (set only by the Dockerfile; Vercel unchanged).
- `lib/origin.ts` `publicOrigin(req)`: behind Caddy, `req.nextUrl.origin` is the container address
  `https://0.0.0.0:3000`. Found in the local test: every POST got 403 from the CSRF check in `proxy.ts`, and the
  opt-out, Gmail-connect and Instagram-login redirects pointed at 0.0.0.0. All of them now use the Host /
  X-Forwarded-Proto headers Caddy sends. Same result on Vercel and in local dev.
- Outreach links use `SITE_URL` (`lib/outreach` `siteUrl`), so `SITE_URL` must be the new https address.

## Steps

1. **Vultr account → Deploy → Cloud Compute (Shared CPU)**, location **Singapore**, image **Ubuntu 24.04 LTS x64**,
   at least **1 vCPU / 2 GB RAM** (the image is built on the Mac, so the server only runs it). Add your SSH key.
   Check the exact monthly price in the Vultr panel (third-party lists say about $10–12 for 2 GB; not verified).
2. **Domain:** point an A record (and `www`) at the server IP. HTTPS needs a domain; Let's Encrypt does not issue
   certificates for a bare IP.
3. **Server setup** (once):
   `scp deploy/vultr/{server-setup.sh,docker-compose.yml,Caddyfile,.env.example} root@IP:/root/` then
   `ssh root@IP 'bash /root/server-setup.sh'` (Docker, firewall 22/80/443, 2 GB swap, `/opt/kindred`).
4. **Settings file** (on the Mac, in your own terminal): `deploy/vultr/make-env.sh your-domain.com` pulls Vercel's
   production settings into `deploy/vultr/.env` (gitignored), switches `SITE_URL` and `META_REDIRECT_URI` to the new
   domain, and makes a `CRON_SECRET` if needed. It prints names only. Values marked "Sensitive" on Vercel come back
   empty and must be filled by hand. Then `scp deploy/vultr/.env root@IP:/opt/kindred/.env`.
5. **Ship the site:** commit first, then `deploy/vultr/build-and-ship.sh ssh root@IP`. It builds linux/amd64 from
   `git archive HEAD` (uncommitted work is never shipped), sends the image over SSH (`docker save | docker load`),
   sets `KINDRED_IMAGE` and runs `docker compose up -d`. Optional registry mode: `build-and-ship.sh push <registry>/kindred-web`
   (e.g. Vultr Container Registry after `docker login`), then `docker compose pull web && docker compose up -d` on the server.
6. **Point the outside services at the new domain** (sign-in breaks until these are done):
   - Supabase → Authentication → URL Configuration: Site URL `https://DOMAIN`; add `https://DOMAIN/**` to Redirect URLs.
   - Google Cloud (project "kindred") → Gmail OAuth client: add `https://DOMAIN/api/outreach/google/callback`.
   - Meta app: Valid OAuth Redirect URI `https://DOMAIN/api/creator/instagram/callback`; data-deletion and deauthorize
     callback URLs on the new domain; app domain; privacy/terms URLs.
7. **Check:** home, Google sign-in, a search, results, contact page, `/admin`, creator login; `docker compose logs -f web`.
8. **Switch off Vercel's cron** once Vultr is live (remove the cron from `web/vercel.json` and redeploy, or remove the
   Vercel project), or both servers send the daily follow-ups.

Updating later: commit → `deploy/vultr/build-and-ship.sh ssh root@IP` (about 2–4 minutes; downtime only the few seconds
the container restarts). Logs: `ssh root@IP 'cd /opt/kindred && docker compose logs --tail 100 web'`.
