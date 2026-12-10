#!/usr/bin/env bash
# Build the Kindred website image for the Vultr server (linux/amd64) from the COMMITTED code (git HEAD) and ship it.
#
#   deploy/vultr/build-and-ship.sh ssh root@SERVER_IP          # no registry: docker save | ssh | docker load
#   deploy/vultr/build-and-ship.sh push REGISTRY/kindred-web   # push to a registry (e.g. Vultr Container Registry,
#                                                              # after `docker login <registry host>`)
#
# Builds from `git archive HEAD`, so uncommitted local work never reaches the server. Reads the two public
# NEXT_PUBLIC_ values from web/.env.local (they are baked into the build); no secret goes into the image.
# After shipping over ssh it restarts the stack in /opt/kindred on the server.
set -euo pipefail

MODE="${1:-}"; TARGET="${2:-}"
REMOTE_DIR="${REMOTE_DIR:-/opt/kindred}"   # where docker-compose.yml + .env live on the server
if [[ -z "$MODE" || -z "$TARGET" ]]; then sed -n '2,10p' "$0"; exit 1; fi

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
[[ -z "$(git status --porcelain -- web deploy)" ]] || echo "note: web/ or deploy/ has uncommitted changes; they are NOT in this build (HEAD only)."

ENV_LOCAL="$ROOT/web/.env.local"
pub() { grep -E "^$1=" "$ENV_LOCAL" | head -1 | cut -d= -f2-; }
SUPA_URL="$(pub NEXT_PUBLIC_SUPABASE_URL)"; SUPA_KEY="$(pub NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)"
[[ -n "$SUPA_URL" && -n "$SUPA_KEY" ]] || { echo "NEXT_PUBLIC_SUPABASE_URL / _PUBLISHABLE_KEY missing in web/.env.local"; exit 1; }

TAG="$(git rev-parse --short HEAD)"
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
git archive HEAD web | tar -x -C "$WORK"

LOCAL_IMAGE="kindred-web:$TAG"
echo "== building $LOCAL_IMAGE (linux/amd64) from HEAD $TAG"
docker buildx build --platform linux/amd64 --load -t "$LOCAL_IMAGE" \
  --build-arg NEXT_PUBLIC_SUPABASE_URL="$SUPA_URL" \
  --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$SUPA_KEY" \
  "$WORK/web"

case "$MODE" in
  ssh)
    echo "== shipping to $TARGET (docker load)"
    docker save "$LOCAL_IMAGE" | gzip | ssh "$TARGET" 'gunzip | docker load'
    echo "== switching $REMOTE_DIR to $LOCAL_IMAGE and restarting (previous image kept for rollback)"
    ssh "$TARGET" "cd '$REMOTE_DIR' && grep -E '^KINDRED_IMAGE=' .env | cut -d= -f2- > .previous-image || true; \
      sed -i.bak 's|^KINDRED_IMAGE=.*|KINDRED_IMAGE=$LOCAL_IMAGE|' .env && rm -f .env.bak && docker compose up -d && docker image prune -f >/dev/null"
    ;;
  push)
    REMOTE="$TARGET:$TAG"
    docker tag "$LOCAL_IMAGE" "$REMOTE"
    docker push "$REMOTE"
    echo "== pushed $REMOTE. On the server: set KINDRED_IMAGE=$REMOTE in /opt/kindred/.env, then"
    echo "   docker compose pull web && docker compose up -d"
    ;;
  *) echo "mode must be ssh or push"; exit 1 ;;
esac
echo "== done: $TAG"
