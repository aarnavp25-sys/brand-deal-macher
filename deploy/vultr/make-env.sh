#!/usr/bin/env bash
# Run on YOUR Mac, in your own terminal (secrets never pass through chat):
#   deploy/vultr/make-env.sh kindred.example.com
# Pulls the Vercel project's PRODUCTION settings, switches the site-address values to the new domain, adds the
# Vultr-only values, and writes deploy/vultr/.env (gitignored, chmod 600). Then copy it to the server:
#   scp deploy/vultr/.env root@SERVER_IP:/opt/kindred/.env
# It prints only variable NAMES (which are set, which are empty), never values.
set -euo pipefail
DOMAIN="${1:-}"; [[ -n "$DOMAIN" ]] || { sed -n '2,8p' "$0"; exit 1; }
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"
OUT="$HERE/.env"; TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
umask 077

echo "== pulling Vercel production settings (project kindred)"
( cd "$TMP" && vercel link --yes --project kindred --scope dragon-44d8 >/dev/null 2>&1 \
  && vercel env pull "$TMP/prod.env" --environment=production --yes --scope dragon-44d8 >/dev/null )

# Vercel-only system values are dropped; site-address values are replaced below.
grep -E '^[A-Z_][A-Z0-9_]*=' "$TMP/prod.env" \
  | grep -vE '^(VERCEL|VERCEL_[A-Z0-9_]*|TURBO_[A-Z0-9_]*|NX_[A-Z0-9_]*|SITE_URL|META_REDIRECT_URI|DOMAIN|KINDRED_IMAGE)=' \
  | sed -E 's/^([A-Z0-9_]+)="(.*)"$/\1=\2/' > "$TMP/base.env"

{
  echo "# made by deploy/vultr/make-env.sh on $(date -u +%Y-%m-%dT%H:%MZ) from Vercel production"
  echo "DOMAIN=$DOMAIN"
  echo "KINDRED_IMAGE=kindred-web:$(git -C "$ROOT" rev-parse --short HEAD)"
  echo "SITE_URL=https://$DOMAIN"
  echo "META_REDIRECT_URI=https://$DOMAIN/api/creator/instagram/callback"
  cat "$TMP/base.env"
} > "$OUT"

# CRON_SECRET is needed by the cron container; make one if Vercel had none.
if ! grep -qE '^CRON_SECRET=.{16,}' "$OUT"; then
  sed -i.bak '/^CRON_SECRET=/d' "$OUT" && rm -f "$OUT.bak"
  echo "CRON_SECRET=$(openssl rand -hex 24)" >> "$OUT"
  echo "   (made a new CRON_SECRET)"
fi
# Vercel "Sensitive" values cannot be read back; it writes the placeholder [SENSITIVE]. Kindred's secret scripts
# (admin_password.py, gmail_secrets.py, ...) write the same value to web/.env.local and Vercel, so take it from there.
LOCAL="$ROOT/web/.env.local"; FILLED=""; STILL=""
for k in $(grep -E '^[A-Z0-9_]+=\[SENSITIVE\]$' "$OUT" | cut -d= -f1); do
  v="$(grep -E "^$k=" "$LOCAL" 2>/dev/null | head -1 | cut -d= -f2- || true)"
  if [[ -n "$v" ]]; then
    grep -vE "^$k=" "$OUT" > "$OUT.tmp"; printf '%s=%s\n' "$k" "$v" >> "$OUT.tmp"; mv "$OUT.tmp" "$OUT"; FILLED="$FILLED $k"
  else
    STILL="$STILL $k"
  fi
done
chmod 600 "$OUT"

echo "== wrote $OUT"
[[ -n "$FILLED" ]] && echo "from web/.env.local (Sensitive on Vercel):$FILLED"
[[ -n "$STILL" ]] && { echo "STILL MISSING (Sensitive on Vercel, not in web/.env.local):$STILL  <- fill by hand before deploying"; }
echo "set:   $(grep -E '^[A-Z0-9_]+=.+' "$OUT" | cut -d= -f1 | sort | tr '\n' ' ')"
EMPTY="$( (grep -E '^[A-Z0-9_]+=$' "$OUT" || true) | cut -d= -f1 | sort | tr '\n' ' ')"
[[ -n "$EMPTY" ]] && echo "EMPTY: $EMPTY" || true
echo "not set (optional; Gmail sending and the chat agent stay off without them): $(for k in GOOGLE_GMAIL_CLIENT_ID GOOGLE_GMAIL_CLIENT_SECRET GMAIL_TOKEN_KEY OUTREACH_SECRET PUBLIC_CONTACT_EMAIL AGENT_ENABLED; do grep -qE "^$k=.+" "$OUT" || printf '%s ' $k; done)"
if grep -qE '=\[SENSITIVE\]$' "$OUT"; then echo "ERROR: [SENSITIVE] placeholders left in $OUT"; exit 1; fi
BAD=0
for k in NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY SUPABASE_SECRET_KEY CRON_SECRET; do
  grep -qE "^$k=.+" "$OUT" || { echo "MISSING required: $k"; BAD=1; }
done
[[ $BAD = 0 ]] && echo "== OK: ready to copy to the server (scp deploy/vultr/.env root@SERVER_IP:/opt/kindred/.env)"
exit $BAD
