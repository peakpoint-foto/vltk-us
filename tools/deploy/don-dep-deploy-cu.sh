#!/usr/bin/env bash
# R7/D8 — dọn thư mục deploy cũ mà KHÔNG xoá backup D1.
# Trước đây prod-candidate-5.sh xoá cả thư mục (mất d1-before.sql + deploy-src của lần rollback).
# Nay: giữ 2 thư mục mới nhất nguyên vẹn; các thư mục cũ hơn chỉ xoá `deploy-src` (đã hết hạn rollback
# 30 phút), giữ `d1-before.sql` và mọi log. DRY=1 không xoá gì. Mọi lần xoá ghi vào log.
donDepDeployCu() {
  local home="${1:-$HOME}" log="${2:-$HOME/vltk-deploy-cleanup.log}" d
  if [ "${DRY:-0}" = "1" ]; then
    echo "DRY=1: không xoá thư mục deploy cũ"
    return 0
  fi
  if [ "${KEEP_OLD:-0}" = "1" ]; then
    echo "KEEP_OLD=1: giữ mọi thư mục deploy cũ"
    return 0
  fi
  local ds
  # Sắp theo TÊN (vltk-deploy-prod-YYYYmmdd-HHMMSS), không theo mtime: chính lần dọn
  # làm đổi mtime thư mục nên mtime không còn phản ánh thứ tự deploy.
  ds=$(ls -d "$home"/vltk-deploy-prod-* 2>/dev/null | grep -E '/vltk-deploy-prod-[0-9]{8}-[0-9]{6}$' | sort -r | tail -n +3) || true
  [ -n "$ds" ] || return 0
  while IFS= read -r d; do
    [ -n "$d" ] && [ -d "$d" ] || continue
    if [ -d "$d/deploy-src" ]; then
      rm -rf "$d/deploy-src"
      echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) removed deploy-src: $d" >>"$log"
    fi
    if [ -f "$d/d1-before.sql" ]; then
      echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) kept d1-before.sql: $d" >>"$log"
    fi
  done <<EOF
$ds
EOF
  return 0
}

# Chép backup D1 của lần chạy sang kho ngoài thư mục deploy (không bị dọn lần sau).
luuBackupD1() {
  local out="$1" home="${2:-$HOME}" kho dest
  [ -f "$out/d1-before.sql" ] || return 0
  if [ "${DRY:-0}" = "1" ]; then
    echo "DRY=1: không chép backup ra kho ngoài"
    return 0
  fi
  kho="$home/vltk-d1-archive"
  dest="$kho/$(basename "$out").d1-before.sql"
  if [ -e "$dest" ]; then
    echo "backup archive đã tồn tại, giữ bản cũ: $dest"
    return 0
  fi
  mkdir -p "$kho"
  cp -p "$out/d1-before.sql" "$dest" || return 1
  chmod 600 "$dest"
  echo "d1-before.sql archived: $dest"
}
