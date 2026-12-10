#!/usr/bin/env bash
# Go back to the image that ran before the last build-and-ship.sh (no rebuild; the old image is still on the server).
#   deploy/vultr/rollback.sh root@SERVER_IP
# Running it twice swaps back again. REMOTE_DIR overrides /opt/kindred (used for the local rehearsal).
set -euo pipefail
TARGET="${1:-}"; [[ -n "$TARGET" ]] || { sed -n '2,4p' "$0"; exit 1; }
REMOTE_DIR="${REMOTE_DIR:-/opt/kindred}"
ssh "$TARGET" "set -e; cd '$REMOTE_DIR'
  prev=\$(cat .previous-image 2>/dev/null || true)
  [ -n \"\$prev\" ] || { echo 'no previous image recorded'; exit 1; }
  docker image inspect \"\$prev\" >/dev/null 2>&1 || { echo \"image \$prev is not on the server any more\"; exit 1; }
  cur=\$(grep -E '^KINDRED_IMAGE=' .env | cut -d= -f2-)
  sed -i.bak \"s|^KINDRED_IMAGE=.*|KINDRED_IMAGE=\$prev|\" .env && rm -f .env.bak
  echo \"\$cur\" > .previous-image
  docker compose up -d
  echo \"rolled back: \$cur -> \$prev\""
