#!/usr/bin/env bash
# CONTAINMENT for vltk-web-staging (not a rollback). Redeploys the CURRENT checkout with an allowlist that matches
# no account, so every request past the public pages is refused (403 staging-private). Use when staging misbehaves
# after candidate-2: the PveWorld Durable Object migration (v2) means the worker cannot be rolled back to the 14/11 version.
#   bash tools/deploy/staging-contain.sh
# Reopen QA later by redeploying with tools/deploy/staging-candidate-2.sh (restores the real allowlist from wrangler.staging.toml).
set -euo pipefail
WRANGLER="npx --yes wrangler@4.162.0"
STAGING_URL="https://vltk-web-staging.khoa-vnd92.workers.dev"
cd "$(git rev-parse --show-toplevel)"
grep -q 'name = "vltk-web-staging"' backend/wrangler.staging.toml || { echo "STOP: wrong wrangler config" >&2; exit 1; }
echo "This redeploys $(git rev-parse --short HEAD) to STAGING with STAGING_ALLOWED_ACCOUNTS=__closed__ (nobody can play)."
echo "Type CLOSE to continue:"; read -r a; [ "$a" = CLOSE ] || { echo "aborted"; exit 1; }
( cd backend && $WRANGLER deploy --config wrangler.staging.toml --var STAGING_ALLOWED_ACCOUNTS:__closed__ --var STAGING_COMBAT_QA_ACCOUNT:__closed__ )
c(){ curl -s -o /dev/null -w '%{http_code}' "$@"; }
echo "POST /api/dang-ky qa account -> $(c -X POST -H 'content-type: application/json' -d '{"ten":"qa219220_n14","mk":"x"}' "$STAGING_URL/api/dang-ky")   (expect 403)"
echo "Contained. No data was changed; D1/R2/Durable Object state is untouched."
