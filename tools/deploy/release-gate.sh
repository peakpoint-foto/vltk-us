#!/usr/bin/env bash
# Kiểm manifest chứng cứ release trước khi deploy. Source từ prod-candidate-5.sh.
kiemReleaseGate(){
  [ -n "${RELEASE_GATE_SHA:-}" ] || { echo "thiếu RELEASE_GATE_SHA"; return 1; }
  [ "$RELEASE_GATE_SHA" = "$SRC_SHA" ] || { echo "RELEASE_GATE_SHA=$RELEASE_GATE_SHA != HEAD=$SRC_SHA"; return 1; }
  [ "${#RELEASE_GATE_SHA}" -eq 40 ] || { echo "RELEASE_GATE_SHA phải là SHA đầy đủ 40 ký tự"; return 1; }
  case "$RELEASE_GATE_SHA" in *[!0-9a-f]*) echo "RELEASE_GATE_SHA phải là hex thường"; return 1;; esac
  GATE_FILE="${RELEASE_GATE_FILE:-$HOME/vltk-release-gate.json}"
  [ -f "$GATE_FILE" ] || { echo "thiếu $GATE_FILE — chạy: node tools/deploy/ghi-bang-chung-release.mjs --out $GATE_FILE"; return 1; }
  command -v node >/dev/null 2>&1 || { echo "thiếu node để kiểm manifest; dừng cổng"; return 1; }
  GATE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || { echo "không xác định được thư mục release-gate.sh; dừng cổng"; return 1; }
  node "$GATE_DIR/kiem-bang-chung-release.mjs" --file "$GATE_FILE" --sha "$SRC_SHA" || { echo "release gate không hợp lệ; dừng trước đóng gói"; return 1; }
  return 0
}
