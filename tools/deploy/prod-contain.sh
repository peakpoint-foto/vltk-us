#!/usr/bin/env bash
# Contain production without deploys: turn off economy switches and uy-thac.
# Use after the 30-minute rollback window, or when a switch-gated feature misbehaves.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
echo "This writes cau_hinh.cong_tac on PRODUCTION (vltk-web)."
echo "Type CONTAIN to continue:"; read -r a; [ "$a" = CONTAIN ] || { echo "aborted"; exit 1; }

node tools/deploy/dat-cong-tac-prod.mjs --config backend/wrangler.toml --d1 vltk-web --contain --apply --yes
echo "Đã tắt 16 khoá kinh tế (gồm uy-thac). Không deploy, không đụng D1 khác."
