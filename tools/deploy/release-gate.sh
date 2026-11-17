#!/usr/bin/env bash
# Kiểm bằng chứng release gate trước khi deploy. Source từ prod-candidate-5.sh.
kiemReleaseGate(){
  [ -n "${RELEASE_GATE_SHA:-}" ] || { echo "thiếu RELEASE_GATE_SHA"; return 1; }
  [ "$RELEASE_GATE_SHA" = "$SRC_SHA" ] || { echo "RELEASE_GATE_SHA=$RELEASE_GATE_SHA != HEAD=$SRC_SHA"; return 1; }
  GATE_FILE="${RELEASE_GATE_FILE:-$HOME/vltk-release-gate.txt}"
  [ -f "$GATE_FILE" ] || { echo "thiếu $GATE_FILE"; return 1; }
  grep -Fxq "SHA=$SRC_SHA" "$GATE_FILE" || { echo "thiếu dòng SHA=$SRC_SHA"; return 1; }
  grep -Fxq "246/0/2" "$GATE_FILE" || { echo "thiếu dòng 246/0/2"; return 1; }
  grep -Fq "Tổng: 246 đạt, 0 trượt" "$GATE_FILE" || { echo "thiếu summary 246 đạt, 0 trượt"; return 1; }
  return 0
}
