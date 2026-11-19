#!/usr/bin/env bash
# Gate asset dùng chung cho staging và production. Source từ script deploy.
ASSET_GATE_VERSION=1
ASSET_GATE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

kiemAssetTruocDeploy(){
  local root dir overlay payload allow manifest n minarg minfile min
  root="$(cd "$ASSET_GATE_DIR/../.." && pwd)" || return 1
  dir="${1:-}"; overlay="${2:-}"; payload="${3:-}"
  allow="${4:-$root/tools/deploy/asset-allow.txt}"
  minarg="${5:-}"
  manifest="$root/tools/deploy/asset-manifest.json"
  [ -n "$dir" ] && [ -n "$overlay" ] && [ -n "$payload" ] || { echo "asset gate: thiếu tham số dir/overlay/payload"; return 1; }
  [ -f "$root/tools/kiem/kiem-asset-404.mjs" ] || { echo "asset gate: thiếu tools/kiem/kiem-asset-404.mjs"; return 1; }
  [ -f "$allow" ] || { echo "asset gate: thiếu allowlist $allow"; return 1; }
  [ -f "$manifest" ] || { echo "asset gate: thiếu manifest $manifest"; return 1; }
  [ -d "$dir/assets" ] || { echo "asset gate: thiếu $dir/assets"; return 1; }
  [ -d "$overlay" ] || { echo "asset gate: thiếu overlay $overlay"; return 1; }
  [ -d "$payload" ] || { echo "asset gate: thiếu payload $payload"; return 1; }
  command -v node >/dev/null 2>&1 || { echo "asset gate: thiếu node"; return 1; }
  n=$(find "$payload" -type f | wc -l | tr -d ' ')
  local minfile min
  minfile=$(mktemp "${TMPDIR:-/tmp}/vltk-asset-min.XXXXXX") || { echo "asset gate: không tạo được temp"; return 1; }
  node -e '
    const fs=require("fs"),crypto=require("crypto");
    const [mfile,gfile,afile]=process.argv.slice(1);
    const m=JSON.parse(fs.readFileSync(mfile,"utf8"));
    if(m.version!==1) throw Error("manifest version");
    if(!Number.isInteger(m.payloadMinFiles)||m.payloadMinFiles<1) throw Error("manifest payloadMinFiles");
    const sha=f=>crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
    if(sha(gfile)!==m.gateSha256) throw Error("manifest gate hash");
    if(sha(afile)!==m.allowlistSha256) throw Error("manifest allowlist hash");
    process.stdout.write(String(m.payloadMinFiles));
  ' "$manifest" "$root/tools/kiem/kiem-asset-404.mjs" "$allow" > "$minfile" || { rm -f "$minfile"; echo "asset gate: manifest/hash không hợp lệ"; return 1; }
  min=$(cat "$minfile"); rm -f "$minfile"
  [ -n "$minarg" ] && min="$minarg"
  [ "$n" -ge "${min:-22993}" ] || { echo "asset gate: payload quá ít ($n < ${min:-22993})"; return 1; }
  echo "asset gate version $ASSET_GATE_VERSION (payload $n files)"
  node "$root/tools/kiem/kiem-asset-404.mjs" --dir "$dir" --overlay "$overlay" --payload "$payload" --allow "$allow" --strict --packaged || return 1
  return 0
}
