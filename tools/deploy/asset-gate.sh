#!/usr/bin/env bash
# Gate asset dùng chung cho staging và production. Source từ script deploy.
ASSET_GATE_VERSION=1

kiemAssetTruocDeploy(){
  local self_dir root dir overlay payload allow
  self_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || return 1
  root="$(cd "$self_dir/../.." && pwd)" || return 1
  dir="${1:-}"; overlay="${2:-}"; payload="${3:-}"
  allow="${4:-$root/tools/deploy/asset-allow.txt}"
  [ -n "$dir" ] && [ -n "$overlay" ] && [ -n "$payload" ] || { echo "asset gate: thiếu tham số dir/overlay/payload"; return 1; }
  [ -f "$root/tools/kiem/kiem-asset-404.mjs" ] || { echo "asset gate: thiếu tools/kiem/kiem-asset-404.mjs"; return 1; }
  [ -f "$allow" ] || { echo "asset gate: thiếu allowlist $allow"; return 1; }
  [ -d "$dir/assets" ] || { echo "asset gate: thiếu $dir/assets"; return 1; }
  [ -d "$overlay" ] || { echo "asset gate: thiếu overlay $overlay"; return 1; }
  [ -d "$payload" ] || { echo "asset gate: thiếu payload $payload"; return 1; }
  command -v node >/dev/null 2>&1 || { echo "asset gate: thiếu node"; return 1; }
  echo "asset gate version $ASSET_GATE_VERSION"
  node "$root/tools/kiem/kiem-asset-404.mjs" --dir "$dir" --overlay "$overlay" --payload "$payload" --allow "$allow" --strict || return 1
  return 0
}
