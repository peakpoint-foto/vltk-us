#!/usr/bin/env bash
# Deploy staging kèm map QA V5 (staging-only), rồi trả index về HEAD.
# Dùng: tools/deploy/ui-v5-staging.sh [--reuse] [--skip-deploy]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$ROOT"
reuse=0; skip=0
for a in "$@"; do [ "$a" = "--reuse" ] && reuse=1; [ "$a" = "--skip-deploy" ] && skip=1; done
trap 'git checkout -- assets/web/map/full/index.json 2>/dev/null || true' EXIT
if [ "$reuse" = "1" ]; then
  node tools/ui-v5-map-build.mjs --meta-only 225 37 53 380
else
  node tools/ui-v5-map-build.mjs 225 37 53 380
fi
if [ "$skip" = "1" ]; then echo "skip deploy"; exit 0; fi
npx -y wrangler@4.163.0 deploy --config backend/wrangler.staging.toml
