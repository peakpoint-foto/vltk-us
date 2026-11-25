#!/usr/bin/env bash
# Deploy `main` (checkout sạch, đã push) lên STAGING ONLY (vltk-web-staging). Không bao giờ chạm production.
# Không áp migration: dừng nếu staging còn migration chưa áp (chủ dự án áp có kiểm soát rồi chạy lại).
#   BAO_CAO="E:/ALL JX/NEWEST/BAO CAO" OUT="E:/vltk-deploy-out/$(date +%Y%m%d-%H%M%S)" bash tools/deploy/staging-main.sh   # dừng trước bước deploy
#   CONFIRM_DEPLOY=1 ...                                                                                                    # deploy thật (bỏ các câu hỏi)
set -euo pipefail
export TMPDIR="${TMPDIR:-${TEMP:-/tmp}}"   # Git Bash trên Windows: /tmp mặc định lệch giữa shell và công cụ; asset-gate dùng mktemp

BAO_CAO="${BAO_CAO:-/Volumes/JXSERVER FULL/ALL JX/BAO CAO}"
PAYLOAD="$BAO_CAO/tai-san-lon/payload-static-20461b7/assets"
OVERLAY="$BAO_CAO/tai-san-lon/overlay-media-80-100-162/assets"
STAGING_URL="https://vltk-web-staging.khoa-vnd92.workers.dev"
D1_NAME="vltk-web-staging"
D1_ID="cd2055f2-e56a-44ef-b6d4-a8a48ff16a36"
WRANGLER="npx --yes wrangler@4.162.0"
OUT="${OUT:-$HOME/vltk-deploy-$(date +%Y%m%d-%H%M%S)}"
mkdir -p "$OUT"; exec > >(tee -a "$OUT/deploy.log") 2>&1

say(){ printf '\n== %s\n' "$*"; }
die(){ printf 'STOP: %s\n' "$*" >&2; exit 1; }

say "1. Preconditions"
git rev-parse --show-toplevel >/dev/null 2>&1 || die "run inside the vltk-us checkout"
cd "$(git rev-parse --show-toplevel)"
B="$(git branch --show-current)"; [ "$B" = "${SOURCE_BRANCH:-main}" ] || die "checkout ${SOURCE_BRANCH:-main} first (hoặc đặt SOURCE_BRANCH=<nhánh>)"
git fetch -q origin "$B" && [ "$(git rev-parse HEAD)" = "$(git rev-parse "origin/$B")" ] || die "HEAD khác origin/$B; pull/push trước để staging khớp nhánh đã review"
[ -z "$(git status --porcelain --untracked-files=no)" ] || die "tracked files are modified; commit or stash first"
for f in tools/deploy/staging-main.sh tools/deploy/asset-gate.sh tools/deploy/asset-allow.txt tools/deploy/asset-manifest.json tools/deploy/hash-payload.mjs tools/kiem/kiem-asset-404.mjs; do
  git ls-files --error-unmatch "$f" >/dev/null || die "$f chưa được track (git add -f)"
done
SRC_SHA=$(git rev-parse HEAD); echo "source SHA: $SRC_SHA"
node -v; case "$(node -v)" in v2[2-9]*|v[3-9]*) ;; *) die "Node >= 22 required (release used 25.9.0)";; esac
[ -d "$PAYLOAD" ] || die "pinned media payload not found: $PAYLOAD"
[ -d "$OVERLAY" ] || die "overlay 80/100/162 not found: $OVERLAY"
grep -q 'name = "vltk-web-staging"' backend/wrangler.staging.toml || die "wrong wrangler config"
grep -q "$D1_ID" backend/wrangler.staging.toml || die "wrong D1 id in config"

say "2. Cloudflare login"
$WRANGLER whoami | tee "$OUT/whoami.txt"
echo "Account must be the one owning khoa-vnd92.workers.dev."
[ "${CONFIRM_DEPLOY:-}" = 1 ] || { echo "Continue? (y/N)"; read -r a; [ "$a" = y ] || die "aborted"; }

say "3. Build deploy directory (candidate files win; payload + overlay only fill missing media)"
DEPLOY="$OUT/deploy-src"; mkdir -p "$DEPLOY"
git archive HEAD | tar -x -C "$DEPLOY"
rsync -a --ignore-existing "$OVERLAY/" "$DEPLOY/assets/"
rsync -a --ignore-existing "$PAYLOAD/" "$DEPLOY/assets/"
for z in 80 100 162; do [ -d "$DEPLOY/assets/web/map/full/$z" ] || die "map $z missing in deploy dir"; done
N=$(find "$DEPLOY/assets" -type f | wc -l | tr -d ' '); echo "asset files in deploy dir: $N"
[ "$N" -ge 22993 ] || die "fewer assets than the pinned payload (22993)"
cp backend/wrangler.staging.toml "$OUT/wrangler.staging.toml.used"

say "3b. Asset gate (strict)"
. tools/deploy/asset-gate.sh
kiemAssetTruocDeploy "$DEPLOY" "$OVERLAY" "$PAYLOAD" || die "asset gate thất bại; không backup/deploy"

say "4. Backup staging D1 (read-only export)"
( cd "$DEPLOY/backend" && $WRANGLER d1 export "$D1_NAME" --remote --config wrangler.staging.toml --output "$OUT/d1-before.sql" )
{ sha256sum "$OUT/d1-before.sql" 2>/dev/null || shasum -a 256 "$OUT/d1-before.sql"; } | tee "$OUT/d1-before.sha256"

say "5. Migrations: chỉ kiểm, không áp. Staging phải khớp thư mục migrations của nhánh."
( cd "$DEPLOY/backend" && $WRANGLER d1 migrations list "$D1_NAME" --remote --config wrangler.staging.toml ) 2>&1 | tee "$OUT/d1-pending.txt"
if grep -Eq '\.sql|Migrations to be applied' "$OUT/d1-pending.txt"; then die "staging còn migration chưa áp; script KHÔNG tự áp — xem $OUT/d1-pending.txt rồi hỏi chủ dự án"; fi
echo "không có migration chưa áp"

say "6. Secrets present? (names only)"
( cd "$DEPLOY/backend" && $WRANGLER secret list --config wrangler.staging.toml ) | tee "$OUT/secrets.txt"
grep -q SESSION_KEY "$OUT/secrets.txt" && grep -q IP_SALT "$OUT/secrets.txt" || die "set SESSION_KEY and IP_SALT first: wrangler secret put <NAME> --config backend/wrangler.staging.toml"

say "7. Dry run"
( cd "$DEPLOY/backend" && $WRANGLER deploy --dry-run --config wrangler.staging.toml --outdir "$OUT/dryrun" ) | tee "$OUT/dryrun.txt"

if [ "${CONFIRM_DEPLOY:-}" != 1 ]; then echo; echo "Type DEPLOY to publish $SRC_SHA to STAGING ($STAGING_URL):"; read -r a; [ "$a" = DEPLOY ] || die "not deployed"; fi

say "8. Deploy"
( cd "$DEPLOY/backend" && $WRANGLER deploy --config wrangler.staging.toml ) | tee "$OUT/deploy.txt"
( cd "$DEPLOY/backend" && $WRANGLER deployments list --config wrangler.staging.toml ) | tee "$OUT/deployments-after.txt"

say "9. Edge checks (anonymous must be refused)"
c(){ curl -s -o /dev/null -w '%{http_code}' "$@"; }
echo "GET /play/           -> $(c "$STAGING_URL/play/")   (expect 200)"
echo "POST /api/nv/0 anon  -> $(c -X POST -H 'content-type: application/json' -d '{}' "$STAGING_URL/api/nv/0")   (expect 401)"
echo "GET /ws plain        -> $(c "$STAGING_URL/ws")   (expect 426: not a WebSocket upgrade)"
echo "GET /ws anon upgrade -> $(c --http1.1 -H 'Connection: Upgrade' -H 'Upgrade: websocket' -H 'Sec-WebSocket-Version: 13' -H 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==' "$STAGING_URL/ws")   (expect 401; needs HTTP/1.1, over HTTP/2 the Upgrade header is dropped and you get 426)"
echo "POST /api/dang-ky outsider -> $(c -X POST -H 'content-type: application/json' -d '{"ten":"khach_la_xyz","mk":"khong-vao-duoc"}' "$STAGING_URL/api/dang-ky")   (expect 403: public registration closed)"
echo; echo "Done. Send the whole folder $OUT (deploy.log, deploy.txt, deployments-after.txt, d1-before.sha256) back to Claude."
echo "Rollback guidance: do NOT roll back blindly and do NOT delete DO/receipts; if staging misbehaves run tools/deploy/staging-contain.sh (redeploys with an empty allowlist; PveWorld migration v2 blocks rolling back to the 14/11 version)."
