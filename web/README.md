# Kindred website (`web/`)

The brand-facing site: landing page, a name question and a five-question chat about the brand (Google sign-in required; the home page is public), and the creators that
fit its answers. Next.js 16 (App Router) + Supabase ("database" project). How it works and
why: `../docs/website.md`.

## Run locally

```bash
cd web
cp .env.example .env.local      # fill in the values (Supabase dashboard -> Project Settings -> API Keys)
npm install
npm run dev                     # http://localhost:3000
```

Production check: `npm run build && npm run start`.

## Database

`db/migrations/*.sql` holds the website's tables (`brand_searches`, `llm_calls`), their RLS and grants, and the private
`creator-photos` bucket. Creator data itself (`creator_overview`, `creator_ai`, ...) is made by the scraper and `ai/`.

```bash
python3 web/db/migrate.py            # apply migrations (idempotent); --check only prints the state
python3 web/db/upload_photos.py      # copy creator profile photos into the private bucket (skips existing)
```

## Tests

```bash
python3 web/db/e2e_test.py [base_url]     # 5 test brands end to end + security checks (105 checks; run with LLM_ENABLED=false so it costs nothing)
python3 web/db/outreach_test.py <url>     # email outreach, fake Gmail (61 checks; see docs/website.md "Contact creators")
python3 web/db/test_login.py 1            # one-time sign-in link for test brand 1 (no Google needed)
python3 web/db/test_login.py --delete-all # remove all test brands and their searches
```

Test sign-in uses the Supabase admin API (secret key), so only the project owner can do it.

## Admin dashboard (`/admin`)

Only the Google account(s) in `ADMIN_EMAILS` can see it (everyone else gets 404), and it then asks for a password.
Set or change the password in your own terminal (typing is hidden; it saves only a hash, locally and on Vercel):

```bash
python3 web/db/admin_password.py            # web/.env.local + Vercel production, then redeploy
python3 web/db/admin_password.py --local    # web/.env.local only
```

How it works and what it shows: `../docs/website.md` "Admin dashboard".

## Deploy on Vercel (from GitHub)

1. Vercel -> Add New -> Project -> import this GitHub repository.
2. **Root Directory: `web`**. Framework preset: Next.js (detected). Build and output settings: leave the defaults.
   **Function region: Singapore (`sin1`)**, the same region as the Supabase project (ap-southeast-1): Project Settings
   -> Functions -> Function Region. Vercel's default is Washington (`iad1`); there every database call crossed the
   Pacific (~250 ms each) and starting a chat took 5-7 s instead of ~1 s (measured 2026-11-26).
3. Environment Variables (Production and Preview):

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL of the "database" project |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the `sb_publishable_...` key |
   | `SUPABASE_SECRET_KEY` | the `sb_secret_...` key (server only, never `NEXT_PUBLIC_`) |

   `SUPABASE_ACCESS_TOKEN` is for the local scripts only. Never add it to Vercel. The AI is off for the demo, so
   `OPENROUTER_API_KEY` is not needed; to switch it on later add it plus `LLM_ENABLED=true` (and `LLM_REVIEW=true`
   for the creator review, `LLM_TOTAL_CAP_USD` for the total spend cap, default $1).
4. Deploy, then put the production URL into Supabase (Authentication -> URL Configuration): Site URL =
   `https://<your-domain>`, Redirect URLs = `https://<your-domain>/**`.

## Google sign-in (required since 2026-11-27)

Everything except the home page needs a Google sign-in. One-time setup:

Google Cloud Console -> APIs & Services -> Credentials -> Create OAuth client ID -> Web application:

- Authorized JavaScript origins: `https://<your-domain>` and `http://localhost:3000`
- Authorized redirect URI: `https://<supabase-project-ref>.supabase.co/auth/v1/callback`

OAuth consent screen: External, scopes `openid`, `email`, `profile` only, then Publish to production (basic scopes need
no Google verification; leave the logo out, or Google reviews the branding first).

Then Supabase -> Authentication -> Sign In / Providers -> Google: paste the Client ID and Client Secret and enable it,
and switch Anonymous sign-ins off (they were used for the 2026-11-26 demo only).
