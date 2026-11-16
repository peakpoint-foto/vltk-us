# Candidate-3 – staging nội bộ (không production)

Nhánh `codex/candidate-3-20261116` = candidate-2 + allowlist `audit_ui_161111` + F5 + F10 + HUD.

| Mục | Thay đổi | Rủi ro |
|---|---|---|
| Allowlist | `wrangler.staging.toml`: thêm `audit_ui_161111` | Thấp |
| F5 | `staging-migrations/0025_missing_tables.sql`: 5 bảng `lich_hd, minh_chu, nhat_chia_se, tk_score_writes, tu_lam` (`IF NOT EXISTS`, chỉ thêm bảng) | Thấp; có backup D1 trước |
| F10 | Chỉ 6 lệnh 501, đều là công cụ dev/QT (xem `F10-LENH-501.md`); sửa chờ 1,2 s thừa khi thoát phiên | Thấp |
| HUD | Dòng "Diệt quái hôm nay x/30" trong bảng nhiệm vụ, chỉ đọc `GET /api/nhiem-vu` mỗi 20 s; không đổi quy tắc thưởng | Thấp |
| Danh hiệu | **Chưa làm**: repo không có dữ liệu danh hiệu nào (server lẫn client) nên không có gì để hiển thị | Cần dữ liệu từ bạn |
| PvE server quyết định | Chỉ thiết kế: `PVE-SERVER-AUTHORITATIVE-DESIGN.md` | Chưa code |

## Chạy
```
cd ~/vltk-us-deploy && git fetch origin && git checkout codex/candidate-3-20261116 && git pull origin codex/candidate-3-20261116
bash tools/deploy/staging-candidate-3.sh
```
Script: sao lưu D1 → liệt kê migration chờ (phải đúng 1) → gõ `MIGRATE` → kiểm tra đủ 5 bảng → dry-run → gõ `DEPLOY` → kiểm tra cạnh.
Nếu `d1 migrations list` in định dạng khác dự kiến, script dừng an toàn (không áp gì); khi đó báo lại.

## QA sau deploy
1. Đăng nhập `qa219220_n14` và `audit_ui_161111` (cả hai phải vào được).
2. Thoát phiên/hồi sinh: không còn chờ thừa.
3. Bảng nhiệm vụ góc trái có "Diệt quái hôm nay", số tăng khi giết quái thường, mất khi đã nhận thưởng.
4. Mở: Minh Chủ, Tự làm (Dã Tẩu/Sát thủ), Nhặt chia sẻ, lịch hoạt động (admin): không lỗi 500.
5. Đánh liên tục 5 phút bằng đòn thường + chiêu diện rộng vẫn ăn EXP (kiểm F1 lần nữa).

## Kết quả test (workspace Claude)
`e09-khong-bang-chung`, `chuanhoa`, `private-farm-legacy`, `cho-gia-nguyen`, `staging-access-runtime`, `migration-0025-missing-tables`, `migration-security`: PASS.
Test cần chạy với `--import ./backend/test/register.mjs`.
