# Outreach and Meta's official APIs: what Kindred can and cannot do

Durable research behind Kindred's creator outreach and Meta data plans (researched 2026-12-04 → 2026-12-07; vendor
pages and Meta docs, re-check before building on a detail). The session journal (context/003, S-034) points here.

## Outreach: who sends what, from whose account

User's goal (2026-12-07): from a brand's results, one action messages every creator with a professional offer (who
the brand is, paid budget or barter), by the channel each creator uses: email, WhatsApp, Instagram DM.

| Channel | Fully automatic? | How | Why |
|---|---|---|---|
| Email | Yes | From the **brand's own Gmail** (OAuth `gmail.send`), like Modash, GRIN, Aspire, Upfluence | Mail comes from the real brand, replies land in the brand's inbox, best deliverability |
| Instagram DM | Only via Meta's **Creator Marketplace Messaging API** (after App Review) | Brand connects its Instagram business account; Kindred sends from the brand's account into the creator's "Partnership" folder (Aspire does this) | Meta's normal Instagram Messaging API cannot send a first message (24-hour window after the creator writes; human_agent tag 7 days) |
| WhatsApp | Only to creators who **opted in** | WhatsApp Cloud API with approved templates (~₹0.86 per marketing message in India, Meta rate card 2026) | Business-initiated messages need recorded opt-in; blocks/reports lower the number's quality and restrict it |

Without the official route, WhatsApp and Instagram are **one-click per creator** from the brand's own account:
`wa.me/91…?text=…` (message prefilled) and "copy message + open profile", with a "Next creator" queue (~10–15 s each).

**Ruled out:** unofficial bulk tools on brands' accounts: whatsapp-web.js / Baileys / WPPConnect, bulk-sender
extensions, instagrapi (private API), browser bots, DM Hero / DMpro extensions, Apify bulk-DM actors, Influencer Hero's
"unofficial integration". They break WhatsApp/Instagram terms and risk the **brand's** number or page (a vendor puts
unofficial-tool restrictions at ~11–17% of accounts a quarter vs ~0.4% official; unverified). One Baileys fork stole
auth tokens. The user had already refused Instagram DM bots on 2026-12-03.

**Legal WhatsApp opt-in sources** (for later): creator-dashboard checkbox "Get brand offers on WhatsApp"; creator
writes first (a "Reply on WhatsApp" button in emails/DMs opens a 24-hour free-form window); a Kindred form.

### Agreed phases (user, 2026-12-07: "email wala bana ... WhatsApp ko bhi ek time ke liye side pe rakh de")
1. **Email from the brand's Gmail** (BUILT 2026-12-07, live once the owner's Google Cloud setup is done; how it works: docs/website.md "Contact creators"): Google Cloud project of the existing Google sign-in → enable Gmail
   API, add `gmail.send` scope, new Web OAuth client with redirect `/api/outreach/google/callback`; secrets via a script
   the owner runs. Unverified Google apps work for up to 100 users (warning screen); verification later may need an own
   domain. Reading replies needs `gmail.readonly`/metadata = Google "restricted" scope with a paid security audit, so
   v1 has a "Replied" button and stops follow-ups when it is pressed. Plan: migration 012 (`brand_gmail` with an
   encrypted refresh token, `outreach_campaigns` with the offer: paid/barter/both, optional budget text, deliverables,
   product, timeline, reply email; `outreach_messages` per creator: channel, address, body, status, sent/follow-up
   dates; `outreach_optout`), `lib/outreach/{gmail,compose}.ts`, results-page "Contact these creators" → offer form →
   per-creator preview (editable) → "Send N emails" (paced, ~50 new mails per brand per day) → tracker; one follow-up
   after 3 days by a Vercel cron unless "Replied"; every mail has a Kindred opt-out link; skip opted-out creators,
   verified creators with brand offers off, paused creators; one message per brand per creator. Personal first line by
   AI only if the owner says yes (paid LLM); otherwise template. Budget appears only in the message text, never as a
   filter or stored price for matching. Tests with a fake-Gmail mode (`outreach_test.py`).
2. **Instagram bulk DM** through the Creator Marketplace Messaging API, after Business Verification + App Review.
   Re-checked 2026-12-08: Meta's Instagram Platform changelog confirms a Creator Marketplace Messaging API (brand app
   sends paid-partnership messages into the creator's Partnership folder; added Sept 2026 per a secondary source); only
   the **Instagram API with Facebook Login** supports it; it can be built and tested with sandbox test accounts before App
   Review. Instagram's Creator Marketplace launched in India in Feb 2024 (Meta newsroom). It reaches only creators who
   joined the Marketplace; others stay on email + one-click DM. Until then the contact page's "Copy DM + open Instagram"
   is the Instagram path (live since 2026-12-07).
3. **WhatsApp** (parked): one-click `wa.me`, then the official API for opted-in creators.

## Meta data APIs (beyond creator login)

- **Creator login** (live since 2026-12-04): per-creator, with consent: profile, followers, audience (100+
  followers). Can add per-reel insights with the existing `instagram_manage_insights`: `views`, `total_views`,
  `reach`, `reels_skip_rate`, fields `saved_count`, `shares_count`.
- **Business Discovery** (`/<own-ig-id>?fields=business_discovery.username(x){…}`): any **professional** account's
  public followers, media count, bio, posts with likes/comments/views, from Kindred's own Instagram professional
  account. No audience, no reach; likes absent when hidden; personal accounts unsupported. Platform rate limits (no
  number confirmed). Could make "Check any creator" stage 1 take seconds and replace some scraping.
- **Creator Marketplace Discovery API** (GA 2025-10-01; `GET /<IG_USER_ID>/creator_marketplace_creators`, brand token):
  filters on creator country/state, follower buckets, age/gender, 21 interests, engaged accounts, audience
  age/gender/country/state/device, `query`, language, activity, follower growth, `similar_to_creators`,
  `recommendation_type` (similar_audience, high_ad_performance, interested_in_collaboration…), public email, verified.
  Returns username, bio, country, category, email, badges, past brand partners, 30 branded + 30 recent media (likes,
  comments, views, shares), insights (engaged audience by gender/age/top countries/top cities, reach, hook rate,
  interaction rate). 5,000 calls/user/hour. Needs `instagram_creator_marketplace_discovery` (+ `instagram_basic`,
  `pages_manage_metadata`, `pages_show_list`, `business_management`) with **Advanced Access via App Review**; Standard
  Access returns test data only (an integration can be built and demoed before review); the brand must be eligible and
  accept the Creator Marketplace terms. India appears in examples but is not stated as supported. Storage rules not
  stated; use per brand search only until the Platform Terms are read. Captions it returns are never used.
- **One App Review** can cover: creator login for everyone, Marketplace Discovery, Marketplace Messaging. Business
  Verification needs registered-business documents (Udyam/GST are candidates; Meta's accepted list to be checked).
- Data Kindred can never get legally: Meta's private data (real audience, reach) of creators who neither sign in nor
  appear in the Creator Marketplace.

## How competitors get data (for viva / reference)
Public crawling (Modash: no creator connect needed; HypeAuditor: "proprietary infrastructure", follower lists of public
accounts, which needs logged-in crawling), creator OAuth (Phyllo/InsightIQ, Kindred's creator login), or platform data
(Instagram/TikTok marketplaces). Audience age/gender at Modash = image recognition on a sample of followers' profile
pictures, location from bios/tags/language (an estimate; private follower lists can't be read).
