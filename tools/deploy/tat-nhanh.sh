#!/usr/bin/env bash
# B2(b) — TẮT NHANH: 16 công tắc mặc định tắt + UI V5 (cấu hình máy chủ), mục tiêu < 1 phút.
# Việc của CHỦ DỰ ÁN ở cổng cứng (ghi D1 production). Script này KHÔNG tự chạy trong CI.
#
# Dùng:
#   DRY=1 bash tools/deploy/tat-nhanh.sh          # chỉ in SQL, không ghi
#   CONFIRM=tat-nhanh bash tools/deploy/tat-nhanh.sh
#
# Sau khi chạy, in lệnh rollback worker (30 phút đầu) và prod-contain.sh (sau 30 phút).
set -euo pipefail
umask 077

D1_NAME="${D1_NAME:-vltk-web}"
CONFIG="${CONFIG:-backend/wrangler.toml}"
WRANGLER="${WRANGLER:-npx --yes wrangler@4.162.0}"
LOG="${LOG:-$HOME/vltk-tat-nhanh-$(date +%Y%m%d-%H%M%S).log}"

# 16 công tắc mặc định tắt — phải khớp MAC_DINH_TAT trong backend/src/congtac.js.
CONG_TAC=(
  uy-thac thuong-dn thuong-online thuong-cap tan-thu
  phuc-duyen diem-danh npc-hang npc-cong-trang npc-su-kien
  bang cong-thanh npc-kim-hoang npc-tay-luyen npc-huyen-tinh
  npc-vang
)
[ "${#CONG_TAC[@]}" -eq 16 ] || { echo "STOP: danh sách công tắc phải đúng 16" >&2; exit 1; }

# SQL: (1) object cong_tac đặt 16 khoá = false; (2) khoá RIÊNG ui_v5 = false
# (ui-v5-switch.js đọc docCauHinh(env, "ui_v5"), không đọc trong object cong_tac).
sql_noi() {
  local ds=""
  for ten in "${CONG_TAC[@]}"; do ds+="$([ -n "$ds" ] && echo -n ", ")'\$.$ten', json('false')"; done
  printf "INSERT INTO cau_hinh (khoa, gia) VALUES ('cong_tac', json_object(%s)) ON CONFLICT(khoa) DO UPDATE SET gia = json_set(COALESCE(cau_hinh.gia, '{}'), %s);\nINSERT INTO cau_hinh (khoa, gia) VALUES ('ui_v5', json('false')) ON CONFLICT(khoa) DO UPDATE SET gia = 'false';" \
    "$(printf "'%s', json('false'), " "${CONG_TAC[@]}" | sed 's/, $//')" "$ds"
}

SQL="$(sql_noi)"
echo "== SQL tắt nhanh =="
echo "$SQL"
if [ "${DRY:-0}" = "1" ]; then echo "DRY=1: không ghi D1."; exit 0; fi
[ "${CONFIRM:-}" = "tat-nhanh" ] || { echo "STOP: đặt CONFIRM=tat-nhanh để ghi D1 production" >&2; exit 1; }

echo "== SQL (ghi log trước khi chạy) =="
echo "$SQL" >>"$LOG"
echo "== Ghi D1 production ($D1_NAME) =="
$WRANGLER d1 execute "$D1_NAME" --remote --config "$CONFIG" --command "$SQL" 2>&1 | tee -a "$LOG"
echo "== Kiểm lại =="
$WRANGLER d1 execute "$D1_NAME" --remote --config "$CONFIG" --json --command "SELECT gia FROM cau_hinh WHERE khoa='cong_tac'" 2>&1 | tee -a "$LOG"

cat <<EOF

ĐÃ TẮT: 16 công tắc + UI V5. Log: $LOG

CANH BAO: KHONG dung lenh rollback duoi day neu ban T09 da phuc vu production (du chi mot phut): publisher cu ACK grant ma publisher moi giu lai, grant co the con trong outbox DO nen chua thay o D1; Q1-Q5 sach KHONG mo khoa rollback. Dung roll-forward hoac contain (cong tac, prod-contain.sh).
Rollback worker (CHI khi lich su deployments xac nhan CHUA TUNG co ban T09 phuc vu production, khong xet theo ban dang chay; lay version truoc o handoff):
  cd "$HOME/vltk-deploy-prod-<ngay-gio>/deploy-src/backend" && $WRANGLER rollback <version-truoc> --config wrangler.toml

Sau 30 phút:
  bash tools/deploy/prod-contain.sh

Bật lại có kiểm soát (chỉ sau khi xác định nguyên nhân):
  $WRANGLER d1 execute "$D1_NAME" --remote --config "$CONFIG" --command "UPDATE cau_hinh SET gia = 'true' WHERE khoa='ui_v5'"
EOF
