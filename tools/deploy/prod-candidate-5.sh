#!/usr/bin/env bash
# Deploy production (vltk-web) from origin/main. Read-only checks + explicit confirmations.
# Run from the vltk-us checkout after the P0 commits are merged into origin/main.
#   DRY=1 bash tools/deploy/prod-candidate-5.sh      # stop before deploy
#   bash tools/deploy/prod-candidate-5.sh           # asks before deploying
# Requires: wrangler login, payload/overlay media, >=6GB free.
set -euo pipefail

BAO_CAO="${BAO_CAO:-/Volumes/JXSERVER FULL/ALL JX/BAO CAO}"
PAYLOAD="$BAO_CAO/tai-san-lon/payload-static-20461b7/assets"
OVERLAY="$BAO_CAO/tai-san-lon/overlay-media-80-100-162/assets"
PROD_URL="${PROD_URL:-https://vltk-web.khoa-vnd92.workers.dev}"
D1_NAME="vltk-web"
D1_ID="ca20f8e0-e28e-4c02-aaf9-d4f0be0703da"
WRANGLER="npx --yes wrangler@4.162.0"
OUT="${OUT:-$HOME/vltk-deploy-prod-$(date +%Y%m%d-%H%M%S)}"

say(){ printf '\n== %s\n' "$*"; }
die(){ printf 'STOP: %s\n' "$*" >&2; exit 1; }
code(){ curl -s -o /dev/null -w '%{http_code}' "$@"; }

[ "${KEEP_OLD:-0}" = "1" ] || { ls -dt "$HOME"/vltk-deploy-prod-* 2>/dev/null | tail -n +3 | while read -r d; do rm -rf "$d"; done || true; }
mkdir -p "$OUT"; exec > >(tee -a "$OUT/deploy.log") 2>&1

say "1. Preconditions"
git rev-parse --show-toplevel >/dev/null 2>&1 || die "run inside the vltk-us checkout"
cd "$(git rev-parse --show-toplevel)"
[ -z "$(git status --porcelain --untracked-files=no)" ] || die "tracked files are modified; commit or stash first"
git ls-files --error-unmatch tools/deploy/prod-candidate-5.sh >/dev/null || die "prod deploy script is not tracked (git add -f)"
git fetch origin main --quiet
if [ "${ALLOW_NON_MAIN:-0}" != "1" ]; then
  [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || die "HEAD != origin/main; merge the P0 PR first (or ALLOW_NON_MAIN=1 for a rehearsal)"
fi
if [ -n "${P0_SHA:-}" ]; then git merge-base --is-ancestor "$P0_SHA" HEAD || die "HEAD does not contain P0_SHA=$P0_SHA"; fi
SRC_SHA=$(git rev-parse HEAD); echo "source SHA: $SRC_SHA"
node -v; case "$(node -v)" in v2[2-9]*|v[3-9]*) ;; *) die "Node >= 22 required";; esac
[ -d "$PAYLOAD" ] || die "pinned media payload not found: $PAYLOAD"
[ -d "$OVERLAY" ] || die "overlay 80/100/162 not found: $OVERLAY"
grep -q 'name = "vltk-web"' backend/wrangler.toml || die "wrong wrangler config (name)"
grep -q "$D1_ID" backend/wrangler.toml || die "wrong D1 id in config"
grep -q 'REALM_COMPAT = "1"' backend/wrangler.toml || die "missing REALM_COMPAT=1"
grep -q 'PUBLIC_REGISTRATION = "0"' backend/wrangler.toml || die "public registration must stay closed"
grep -q '"/ws"' backend/wrangler.toml || die "missing /ws in run_worker_first"
! grep -Eq 'PVE_WORLDS|PVE_ACTOR_PREVIEW|STAGING_|TEST_MODE|REALM_ID|tag = "v2"' backend/wrangler.toml || die "prod config contains a forbidden flag"
FREE_KB=$(df -k "$HOME" | tail -1 | awk '{print $4}')
[ "${FREE_KB:-0}" -ge $((6*1024*1024)) ] || die "less than 6GB free in HOME"

say "2. Cloudflare login"
$WRANGLER whoami | tee "$OUT/whoami.txt"
echo "Account must own vltk-web / vltk-web.khoa-vnd92.workers.dev. Continue? (y/N)"; read -r a; [ "$a" = y ] || die "aborted"

say "3. Build deploy directory (repo files win; payload/overlay only fill missing media)"
DEPLOY="$OUT/deploy-src"; mkdir -p "$DEPLOY"
git archive HEAD | tar -x -C "$DEPLOY"
rsync -a --ignore-existing "$OVERLAY/" "$DEPLOY/assets/"
rsync -a --ignore-existing "$PAYLOAD/" "$DEPLOY/assets/"
for z in 80 100 162; do [ -d "$DEPLOY/assets/web/map/full/$z" ] || die "map $z missing in deploy dir"; done
N=$(find "$DEPLOY/assets" -type f | wc -l | tr -d ' '); echo "asset files in deploy dir: $N"
[ "$N" -ge 22993 ] || die "fewer assets than the pinned payload (22993)"
[ ! -e "$DEPLOY/.env" ] && [ ! -e "$DEPLOY/.dev.vars" ] || die ".env/.dev.vars leaked into deploy dir"
if find "$DEPLOY" -maxdepth 3 \( -name '.env*' -o -name '.dev.vars*' \) -print | grep -q .; then die "secret file in deploy dir"; fi
if [ -f claude/icon-thieu-20261117.txt ]; then
  head -5 claude/icon-thieu-20261117.txt | while read -r p; do
    [ -f "$DEPLOY/assets/web/icon/$p" ] || die "icon sample missing: $p"
  done
fi
cp backend/wrangler.toml "$OUT/wrangler.toml.used"

say "4. Backup production D1 (read-only export)"
( cd "$DEPLOY/backend" && $WRANGLER d1 export "$D1_NAME" --remote --config wrangler.toml --output "$OUT/d1-before.sql" )
shasum -a 256 "$OUT/d1-before.sql" | tee "$OUT/d1-before.sha256"

say "5. Record current version (rollback target)"
( cd "$DEPLOY/backend" && $WRANGLER deployments list --config wrangler.toml --json ) | tee "$OUT/deployments-before.json"
grep -o '"version_id"[[:space:]]*:[[:space:]]*"[^"]*"' "$OUT/deployments-before.json" | head -1 | sed 's/.*"\([^"]*\)"$/\1/' > "$OUT/rollback-target.txt" || true
[ -s "$OUT/rollback-target.txt" ] || echo "WARN: không đọc được version id; ghi tay từ deployments-before.json" | tee "$OUT/rollback-target.txt"

say "6. Secrets (names only)"
( cd "$DEPLOY/backend" && $WRANGLER secret list --config wrangler.toml ) | tee "$OUT/secrets.txt"
grep -q SESSION_KEY "$OUT/secrets.txt" || die "SESSION_KEY missing on production"

say "7. Dry run"
( cd "$DEPLOY/backend" && $WRANGLER deploy --dry-run --config wrangler.toml --outdir "$OUT/dryrun" ) | tee "$OUT/dryrun.txt"

if [ "${DRY:-0}" = "1" ]; then echo; echo "DRY=1: dừng trước deploy. Log: $OUT"; exit 0; fi
echo; echo "Type DEPLOY to publish $SRC_SHA to PRODUCTION ($PROD_URL):"; read -r a; [ "$a" = DEPLOY ] || die "not deployed"

say "8. Deploy"
( cd "$DEPLOY/backend" && $WRANGLER deploy --config wrangler.toml ) | tee "$OUT/deploy.txt"
( cd "$DEPLOY/backend" && $WRANGLER deployments list --config wrangler.toml ) | tee "$OUT/deployments-after.txt"

say "9. Edge checks (no dang-ky: production registration is closed)"
echo "GET /play/                 -> $(code "$PROD_URL/play/")   (expect 200)"
echo "POST /api/nv/0 anon        -> $(code -X POST -H 'content-type: application/json' -d '{}' "$PROD_URL/api/nv/0")   (expect 401)"
echo "GET /ws plain              -> $(code "$PROD_URL/ws")   (expect 426)"
echo "GET /ws anon upgrade       -> $(code --http1.1 -H 'Connection: Upgrade' -H 'Upgrade: websocket' -H 'Sec-WebSocket-Version: 13' -H 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==' "$PROD_URL/ws")   (expect 401)"
echo "GET /claude/ma-hoa...txt   -> $(code "$PROD_URL/claude/ma-hoa-main-20261117.txt")   (expect not 200)"
if [ -f claude/icon-thieu-20261117.txt ]; then
  head -5 claude/icon-thieu-20261117.txt | while read -r p; do
    echo "icon /assets/web/icon/$p -> $(code "$PROD_URL/assets/web/icon/$p")   (expect 200)"
  done
fi

if [ -n "${QA_TEN:-}" ] && [ -n "${QA_MK:-}" ]; then
  say "10. QA session smoke (writes limited to the QA character)"
  echo "login -> $(code -c "$OUT/cookies.txt" -H 'content-type: application/json' -d "{\"ten\":\"$QA_TEN\",\"mk\":\"$QA_MK\"}" "$PROD_URL/api/dang-nhap")   (expect 200)"
  echo "GET /api/toi -> $(code -b "$OUT/cookies.txt" "$PROD_URL/api/toi")   (expect 200)"
  echo "POST /api/nhip -> $(code -b "$OUT/cookies.txt" -X POST -H 'content-type: application/json' -d '{}' "$PROD_URL/api/nhip")   (expect <500)"
else
  say "10. QA session smoke skipped (set QA_TEN/QA_MK to enable)"
fi

say "11. Switches (run immediately, <5 minutes)"
if [ "${SET_SWITCHES:-0}" = "1" ]; then
  node tools/deploy/dat-cong-tac-prod.mjs --config backend/wrangler.toml --d1 "$D1_NAME" --apply --yes | tee "$OUT/cong-tac.txt"
else
  echo "Chạy ngay: node tools/deploy/dat-cong-tac-prod.mjs --config backend/wrangler.toml --d1 $D1_NAME --apply --yes"
  echo "Sau đó xác nhận 16 khoá OFF + uy-thac OFF trước khi mở cửa cho người chơi."
fi

echo
echo "Done. Log: $OUT"
echo "Rollback (trong 30 phút): cd $DEPLOY/backend && $WRANGLER rollback $(cat "$OUT/rollback-target.txt") --config wrangler.toml"
echo "Containment (sau 30 phút): bash tools/deploy/prod-contain.sh"
