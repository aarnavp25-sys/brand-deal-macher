# Deploying Kindred on Vultr

How the Kindred website (`web/`) runs on one Vultr server with Docker, and why the data stays on Supabase.
Files: `web/Dockerfile`, `web/.dockerignore`, `deploy/vultr/` (compose, Caddyfile, scripts, `.env.example`).
Rehearsed locally and then **deployed on 2026-12-10**: Vultr Cloud Compute, Singapore, Ubuntu 24.04 x64, 2 vCPU / 2 GB,
IP 139.180.152.32. Address since 2026-12-10: **https://trykindred.duckdns.org** (free DuckDNS name on the owner's
GitHub login; its IP was set by hand to the server, DuckDNS first fills in the visitor's own IP). The first address,
https://139-180-152-32.sslip.io, redirects there through `OLD_DOMAINS` in `.env` (Caddyfile). To move to a real domain:
point its A records at the server, set DOMAIN/SITE_URL/META_REDIRECT_URI, add the DuckDNS name to OLD_DOMAINS,
`docker compose up -d`, then `supabase-auth-urls.py NEWDOMAIN --apply`. `OLD_DOMAINS` must never be empty in the
Caddyfile (an empty site address breaks it), so compose defaults it to a placeholder. The server is in a friend's Vultr organisation (credits).
Notes from the real run: the Vultr Ubuntu image already has a 6 GB swapfile and ufw on; `apt upgrade` needed a reboot
(new kernel); Ubuntu 24.04's needrestart prompt is turned off in `server-setup.sh` (NEEDRESTART_MODE=a).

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
   production settings into `deploy/vultr/.env` (gitignored, chmod 600), switches `SITE_URL` and `META_REDIRECT_URI`
   to the new domain, and makes a `CRON_SECRET` (Vercel has none). It prints names only and ends with "== OK".
   Nine values are "Sensitive" on Vercel and cannot be read back (Vercel writes `[SENSITIVE]`): ADMIN_EMAILS,
   ADMIN_PASSWORD_HASH, ADMIN_SESSION_SECRET, CREATOR_SESSION_SECRET, CREATOR_TOKEN_KEY, META_APP_SECRET,
   OPENROUTER_API_KEY, SUPABASE_SECRET_KEY, UNSPLASH_ACCESS_KEY. The script takes them from `web/.env.local` (Kindred's
   secret scripts write the same value to both) and stops if any placeholder is left. `CREATOR_TOKEN_KEY` must be the
   production one or stored creator tokens cannot be read: check creator login after the switch.
   Not on Vercel at all (so off on Vultr too, same as now): Gmail sending (GOOGLE_GMAIL_*, GMAIL_TOKEN_KEY,
   OUTREACH_SECRET), PUBLIC_CONTACT_EMAIL, AGENT_ENABLED.
   Then `scp deploy/vultr/.env root@IP:/opt/kindred/.env`.
5. **Ship the site:** commit first, then `deploy/vultr/build-and-ship.sh ssh root@IP`. It builds linux/amd64 from
   `git archive HEAD` (uncommitted work is never shipped), sends the image over SSH (`docker save | docker load`),
   sets `KINDRED_IMAGE` and runs `docker compose up -d`. Optional registry mode: `build-and-ship.sh push <registry>/kindred-web`
   (e.g. Vultr Container Registry after `docker login`), then `docker compose pull web && docker compose up -d` on the server.
6. **Point the outside services at the new domain** (sign-in breaks until these are done):
   - Supabase Auth Redirect URLs: `python3 deploy/vultr/supabase-auth-urls.py DOMAIN --apply` adds `https://DOMAIN/**`
     and keeps the Vercel and localhost entries (dry run without `--apply`). Add `--site-url` only once Vultr is the
     main site. On 2026-12-10: Site URL = the Vercel address; Redirect URLs = localhost:3000 and Vercel.
   - Google Cloud (project "kindred") → Gmail OAuth client: add `https://DOMAIN/api/outreach/google/callback`.
   - Meta app: Valid OAuth Redirect URI `https://DOMAIN/api/creator/instagram/callback`; data-deletion and deauthorize
     callback URLs on the new domain; app domain; privacy/terms URLs.
7. **Check:** home, Google sign-in, a search, results, contact page, `/admin`, creator login; `docker compose logs -f web`.
8. **Vercel's cron:** Vercel has no `CRON_SECRET`, so its daily call is refused (404) today and sends nothing. Once
   Vultr is live, remove the cron from `web/vercel.json` anyway (or the Vercel project), so two servers never send.

Updating later: commit → `deploy/vultr/build-and-ship.sh ssh root@IP` (about 1–4 minutes; downtime only the few seconds
the container restarts). It saves the image that ran before in `/opt/kindred/.previous-image`;
`deploy/vultr/rollback.sh root@IP` switches back to it without a rebuild (run again to switch forward).
Logs: `ssh root@IP 'cd /opt/kindred && docker compose logs --tail 100 web'`.

## Rehearsal (2026-12-10, everything except the real server)

- `server-setup.sh` in a real Ubuntu 24.04 amd64 container (systemctl/ufw/swap stubbed): exit 0, Docker 29.10 +
  Compose v5.8 installed, `/opt/kindred` laid out with `.env` chmod 600, compose file valid there.
- `build-and-ship.sh` against a fake server folder (`REMOTE_DIR`, an `ssh` stub that runs locally): amd64 build from
  HEAD, `docker save | docker load`, `.env` switched, stack restarted, site 200. `rollback.sh` back and forward: 200 both.
- The website stack (web + Caddy HTTPS on localhost + cron) with the real production settings from `make-env.sh`:
  pages 200, `/admin` 404 for non-admins, Instagram login points at the new domain, no errors in the logs.
- `web/db/e2e_test.py` (committed version) over HTTPS through Caddy: 169 of 172 passed. The 3 failures are not
  deploy-related: two checks still expect the pre-redesign page text ("Contact (from their bio)" on cards,
  "Hi Priya!"), and one expects a new creator check to stay "queued" while the Mac's `creator_worker.py watch` had
  already picked it up.
- Cron: BusyBox crond gives jobs no container env; the first version sent an empty secret. Fixed (secret file).
- Found while testing `make-env.sh`: Vercel "Sensitive" placeholders, and an early exit under `pipefail`. Both fixed.
