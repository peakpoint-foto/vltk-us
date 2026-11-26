#!/usr/bin/env bash
# Deploy production (vltk-web) from origin/main. Read-only checks + explicit confirmations.
# Run from the vltk-us checkout after the P0 commits are merged into origin/main.
#   DRY=1 bash tools/deploy/prod-candidate-5.sh      # stop before deploy
#   bash tools/deploy/prod-candidate-5.sh           # asks before deploying
# Requires: wrangler login, payload/overlay media, >=6GB free.
set -euo pipefail
umask 077
export TMPDIR="${TMPDIR:-${TEMP:-/tmp}}"   # Git Bash trên Windows: /tmp mặc định lệch giữa shell và công cụ; asset-gate dùng mktemp

BAO_CAO="${BAO_CAO:-/Volumes/JXSERVER FULL/ALL JX/BAO CAO}"
PAYLOAD="$BAO_CAO/tai-san-lon/payload-static-20461b7/assets"
OVERLAY="$BAO_CAO/tai-san-lon/overlay-media-80-100-162/assets"
PROD_URL="${PROD_URL:-https://vltk-web.khoa-vnd92.workers.dev}"
D1_NAME="vltk-web"
D1_ID="ca20f8e0-e28e-4c02-aaf9-d4f0be0703da"
WRANGLER="npx --yes wrangler@4.162.0"
OUT="${OUT:-$HOME/vltk-deploy-prod-$(date +%Y%m%d-%H%M%S)}"
# Đường dẫn script lấy TRƯỚC khi cd về repo root (gọi từ thư mục khác vẫn đúng).
SELF_DIR="$(cd "$(dirname "$0")" && pwd)"

say(){ printf '\n== %s\n' "$*"; }
die(){ printf 'STOP: %s\n' "$*" >&2; exit 1; }
code(){ curl -s -o /dev/null -w '%{http_code}' "$@"; }

mkdir -p "$OUT"; exec > >(tee -a "$OUT/deploy.log") 2>&1

say "1. Preconditions"
git rev-parse --show-toplevel >/dev/null 2>&1 || die "run inside the vltk-us checkout"
cd "$(git rev-parse --show-toplevel)"
[ -z "$(git status --porcelain --untracked-files=no)" ] || die "tracked files are modified; commit or stash first"
for f in tools/deploy/prod-candidate-5.sh tools/deploy/don-dep-deploy-cu.sh tools/deploy/kiem-config-prod.mjs tools/deploy/lay-version.mjs tools/deploy/dat-cong-tac-prod.mjs tools/deploy/http-check.sh tools/deploy/release-gate.sh tools/deploy/bang-chung-release-lib.mjs tools/deploy/ghi-bang-chung-release.mjs tools/deploy/kiem-bang-chung-release.mjs tools/deploy/asset-gate.sh tools/deploy/asset-allow.txt tools/deploy/asset-manifest.json tools/deploy/hash-payload.mjs tools/kiem/kiem-asset-404.mjs; do
  git ls-files --error-unmatch "$f" >/dev/null || die "$f chưa được track (git add -f)"
done
git fetch origin main --quiet
if [ "${ALLOW_NON_MAIN:-0}" != "1" ]; then
  [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || die "HEAD != origin/main; merge the P0 PR first (hoặc ALLOW_NON_MAIN=1 cho rehearsal)"
fi
if [ -n "${P0_SHA:-}" ]; then git merge-base --is-ancestor "$P0_SHA" HEAD || die "HEAD does not contain P0_SHA=$P0_SHA"; fi
SRC_SHA=$(git rev-parse HEAD); echo "source SHA: $SRC_SHA"
GATE_FILE="${RELEASE_GATE_FILE:-$HOME/vltk-release-gate.json}"
. tools/deploy/release-gate.sh
kiemReleaseGate || die "release gate không hợp lệ"
echo "release gate: $GATE_FILE"
node -v; case "$(node -v)" in v2[2-9]*|v[3-9]*) ;; *) die "Node >= 22 required";; esac
[ -d "$PAYLOAD" ] || die "pinned media payload not found: $PAYLOAD"
[ -d "$OVERLAY" ] || die "overlay 80/100/162 not found: $OVERLAY"
node tools/deploy/kiem-config-prod.mjs backend/wrangler.toml || die "config production không hợp lệ"
grep -q "$D1_ID" backend/wrangler.toml || die "wrong D1 id in config"
FREE_KB=$(df -k "$HOME" | tail -1 | awk '{print $4}')
[ "${FREE_KB:-0}" -ge $((6*1024*1024)) ] || die "less than 6GB free in HOME"

# R7/D8: chỉ dọn deploy-src của lần chạy cũ, giữ d1-before.sql; DRY=1 không xoá.
[ -f "$SELF_DIR/don-dep-deploy-cu.sh" ] || die "thiếu tools/deploy/don-dep-deploy-cu.sh"
. "$SELF_DIR/don-dep-deploy-cu.sh"
donDepDeployCu "$HOME"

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
if [ -n "$(find "$DEPLOY" -maxdepth 3 \( -name '.env*' -o -name '.dev.vars*' \) -print -quit)" ]; then die "secret file in deploy dir"; fi
if [ -f claude/icon-thieu-20261117.txt ]; then
  head -5 claude/icon-thieu-20261117.txt | while read -r p; do
    [ -f "$DEPLOY/assets/web/icon/$p" ] || die "icon sample missing: $p"
  done
fi
cp backend/wrangler.toml "$OUT/wrangler.toml.used"

say "3b. Asset gate (strict)"
. "$SELF_DIR/asset-gate.sh"
kiemAssetTruocDeploy "$DEPLOY" "$OVERLAY" "$PAYLOAD" || die "asset gate thất bại; không backup/deploy"

# S7-4: TỪ CHỐI deploy nếu production còn migration chưa áp (không tự áp; chủ dự án áp có kiểm soát rồi chạy lại).
# BEGIN kiemMigrationChuaAp
kiemMigrationChuaAp(){
  local out
  out="$( cd "$DEPLOY/backend" && $WRANGLER d1 migrations list "$D1_NAME" --remote --config wrangler.toml 2>&1 )" || { printf '%s\n' "$out"; echo "không đọc được danh sách migration production" >&2; return 2; }
  printf '%s\n' "$out" | tee "$OUT/d1-pending.txt"
  if printf '%s\n' "$out" | grep -Eq '\.sql|Migrations to be applied'; then return 1; fi
  return 0
}
# END kiemMigrationChuaAp
say "3c. Migration production phải đã áp hết (chỉ kiểm, không áp)"
kiemMigrationChuaAp || die "production còn migration chưa áp (hoặc không đọc được danh sách); script KHÔNG tự áp. Áp migration có kiểm soát (backup + chủ dự án duyệt) rồi chạy lại. Chi tiết: $OUT/d1-pending.txt"

say "4. Backup production D1 (read-only export)"
( cd "$DEPLOY/backend" && $WRANGLER d1 export "$D1_NAME" --remote --config wrangler.toml --output "$OUT/d1-before.sql" )
chmod 600 "$OUT/d1-before.sql"
shasum -a 256 "$OUT/d1-before.sql" | tee "$OUT/d1-before.sha256"
luuBackupD1 "$OUT" "$HOME"

say "5. Record current version (rollback target)"
( cd "$DEPLOY/backend" && $WRANGLER deployments list --config wrangler.toml --json ) | tee "$OUT/deployments-before.json"
node tools/deploy/lay-version.mjs "$OUT/deployments-before.json" > "$OUT/rollback-target.txt" || die "không xác định được version đang phục vụ; không deploy"
grep -Eq '^[0-9a-f-]{20,}$' "$OUT/rollback-target.txt" || die "rollback-target không hợp lệ: $(cat "$OUT/rollback-target.txt")"

say "6. Secrets (names only)"
( cd "$DEPLOY/backend" && $WRANGLER secret list --config wrangler.toml ) | tee "$OUT/secrets.txt"
grep -q SESSION_KEY "$OUT/secrets.txt" || die "SESSION_KEY missing on production"

say "7. Dry run"
( cd "$DEPLOY/backend" && $WRANGLER deploy --dry-run --config wrangler.toml --outdir "$OUT/dryrun" ) | tee "$OUT/dryrun.txt"

if [ "${DRY:-0}" = "1" ]; then echo; echo "DRY=1: dừng trước deploy. Log: $OUT"; exit 0; fi
echo; echo "Type DEPLOY to publish $SRC_SHA to PRODUCTION ($PROD_URL):"; read -r a; [ "$a" = DEPLOY ] || die "not deployed"

say "8. Preset công tắc TRƯỚC deploy (snapshot + verify)"
node tools/deploy/dat-cong-tac-prod.mjs --config backend/wrangler.toml --d1 "$D1_NAME" \
  --snapshot-out "$OUT/cong-tac-before.json" --apply --yes | tee "$OUT/cong-tac.txt"
sleep 5

say "9. Deploy"
if ! ( cd "$DEPLOY/backend" && $WRANGLER deploy --config wrangler.toml | tee "$OUT/deploy.txt" ); then
  ( cd "$DEPLOY/backend" && $WRANGLER deployments list --config wrangler.toml ) | tee "$OUT/deployments-after-failed.txt" || true
  die "deploy lỗi: GIỮ NGUYÊN công tắc OFF. Kiểm $OUT/deployments-after-failed.txt rồi chủ dự án quyết định; snapshot: $OUT/cong-tac-before.json"
fi
( cd "$DEPLOY/backend" && $WRANGLER deployments list --config wrangler.toml ) | tee "$OUT/deployments-after.txt"

say "10. Edge checks (assert; no dang-ky: production registration is closed)"
FAIL=0
. tools/deploy/http-check.sh
check "GET /play/" 200 "$PROD_URL/play/"
check "POST /api/nv/0 anon" 401 -X POST -H 'content-type: application/json' -d '{}' "$PROD_URL/api/nv/0"
check "GET /ws plain" 426 "$PROD_URL/ws"
check "GET /ws anon upgrade" 401 --http1.1 -H 'Connection: Upgrade' -H 'Upgrade: websocket' -H 'Sec-WebSocket-Version: 13' -H 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==' "$PROD_URL/ws"
check_not "GET /claude/ma-hoa...txt" 200 "$PROD_URL/claude/ma-hoa-main-20261117.txt"
if [ -f claude/icon-thieu-20261117.txt ]; then
  while read -r p; do check "icon $p" 200 "$PROD_URL/assets/web/icon/$p"; done < <(head -5 claude/icon-thieu-20261117.txt)
fi

if [ -n "${QA_TEN:-}" ] && [ -n "${QA_MK:-}" ]; then
  say "11. QA session smoke (writes limited to the QA character)"
  QA_BODY=$(QA_TEN="$QA_TEN" QA_MK="$QA_MK" node -e 'process.stdout.write(JSON.stringify({ten:process.env.QA_TEN,mk:process.env.QA_MK}))')
  QA_LOGIN=$(printf '%s' "$QA_BODY" | probe -c "$OUT/cookies.txt" -H 'content-type: application/json' --data-binary @- "$PROD_URL/api/dang-nhap")
  echo "login QA -> $QA_LOGIN (expect 200)"
  chmod 600 "$OUT/cookies.txt" 2>/dev/null || true
  if [ "$QA_LOGIN" = "200" ]; then
    check "GET /api/toi" 200 -b "$OUT/cookies.txt" "$PROD_URL/api/toi"
    NHIP=$(probe -b "$OUT/cookies.txt" -X POST -H 'content-type: application/json' -d '{}' "$PROD_URL/api/nhip")
    echo "POST /api/nhip -> $NHIP (expect 200/400/409)"
    case "$NHIP" in 200|400|409) ;; *) echo "FAIL: nhip"; FAIL=1;; esac
  else
    echo "FAIL: login QA không 200; bỏ qua các check phiên"
    FAIL=1
  fi
else
  say "11. QA session smoke skipped (set QA_TEN/QA_MK to enable)"
fi

[ "$FAIL" = "0" ] || die "edge checks thất bại: contain/roll-forward (log $OUT). KHÔNG rollback về bản trước T09 nếu bản T09 đã phục vụ production (dù chỉ một phút): xem claude/T09-ROLLBACK-GATE-20261126.md mục 0"

say "12. Xác nhận công tắc thật (verify-only)"
node tools/deploy/dat-cong-tac-prod.mjs --config backend/wrangler.toml --d1 "$D1_NAME" --verify-only | tee "$OUT/cong-tac-readback.txt"

echo
echo "Done. Log: $OUT"
echo "CẢNH BÁO: KHÔNG dùng lệnh rollback dưới đây nếu bản T09 đã phục vụ production (dù chỉ một phút): publisher cũ ACK grant mà publisher mới giữ lại, và grant có thể còn trong outbox DO/đang publish nên chưa thấy ở D1 — Q1-Q5 sạch KHÔNG mở khóa rollback. Dùng roll-forward hoặc contain (công tắc)."
echo "Rollback (CHỈ khi lịch sử deployments xác nhận CHƯA TỪNG có bản T09 phục vụ production, không xét theo bản đang chạy): cd $DEPLOY/backend && $WRANGLER rollback $(cat "$OUT/rollback-target.txt") --config wrangler.toml"
echo "Containment (sau 30 phút): bash tools/deploy/prod-contain.sh"
