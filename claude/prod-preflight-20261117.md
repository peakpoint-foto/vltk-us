# Preflight production D1 `vltk-web` — 17/11/2026 (chỉ đọc)

> **Cập nhật cuối ngày: ĐÃ ÁP DDL theo uỷ quyền của chủ dự án — xem mục 5.**

## 5. Đã áp production (17/11, uỷ quyền trực tiếp)

- Backup: `/Users/mac/prod-backup-20261117.sql`, 372.867 byte, sha256 `54c36c4011b722399987a3c74dc17c877a1bf97fe186d224298ddcdc4c76de09`.
- Áp lần lượt bằng `--file` (không dùng `migrations apply`): `0020_ground_items`, `0021_chest_atomic`, `0022_room_rewards`, `0023_activity_atomic`, `0024_phong_hoa_vuot_ai`, `0025_pve_actor_state`, `0026_missing_tables`, `0027_online_mode` — **8/8 `success: true`**.
- Kiểm sau áp: `co_mat = 10` (5 bảng `ground_items/room_rewards/room_reward_quarantine/pve_visits/tk_score_writes` + trigger `pve_character_visit` + 4 index `ground_items_zone_expiry/chest_once/phu_quy_owner/nhat_chia_se_luc`); `online` có cột `c`.
- Ledger: `INSERT OR IGNORE` 8 tên vào `d1_migrations` → `changes: 8`, đếm lại `n: 8`.
- Smoke sau áp (Worker prod hiện là bản 14/11): `/play/` 200, `/api/nv/0` anon 401, `GET /ws` 404 (bản Worker cũ chưa có route `/ws` — không do DDL).
- Dữ liệu không đổi bởi DDL: `users 8`, `characters 4`, `ground_items 0`.


Lệnh dùng: `npx wrangler@4 ... --remote --config backend/wrangler.toml` (binding `DB`, database `vltk-web`).

## 1. Migration ledger lệch với `portal/migrations`

- `d1 migrations list` báo **20 file đang chờ**, gồm `0007_nhat_ky.sql`, `0009_tong_kim.sql`, `0010…0027`.
- `d1_migrations` (6 dòng mới nhất): `0014_cms_revisions.sql`, `0006_bao_loi.sql`, `0005_cms_seo.sql`, `0004_tinh_nang_nho.sql`, `0003_kho_ruong.sql`, `0002_nguyen_tu.sql`.
- `0014_cms_revisions.sql` **không tồn tại** trong `portal/migrations` (portal có `0014_two_realms_economy.sql`) ⇒ production từng dùng **bộ migration khác tên**; không thể tin `migrations apply`.

**Kết luận:** KHÔNG chạy `wrangler d1 migrations apply` trên prod — sẽ chạy lại 0007…0027 và có thể lỗi ở UNIQUE/ALTER.

## 2. Bảng/trigger/index hiện có

Có sẵn (đo trực tiếp): `lich_hd`, `minh_chu`, `nhat_chia_se`, `phong_hoa`, `phu_quy`, `ruong_tb`, `tu_lam`, `viem_de`, trigger `characters_ver`. Tổng 65 bảng.

Thiếu: `ground_items`, `room_rewards`, `room_reward_quarantine`, `pve_visits`, `tk_score_writes`, trigger `pve_character_visit`.

Index thiếu: `chest_once`, `phu_quy_owner`, `ground_items_zone_expiry`, `nhat_chia_se_luc`; bảng `phong_hoa` **không có index nào**.

`online` chỉ có 5 cột (`user_id, ten, zone, slot, luc`) → **thiếu `c`** (0027 chưa áp).

## 3. Dữ liệu trùng (chặn UNIQUE)

| Bảng | Số dòng | Nhóm trùng |
|---|---|---|
| `ruong_tb` | 2 | **0** |
| `phu_quy` | 1 | **0** |

⇒ `CREATE UNIQUE INDEX` của `0021`/`0023` an toàn tại thời điểm đo. `phong_hoa` chưa đếm trùng — chạy lại câu trong runbook trước khi áp `0024`.

## 4. Kế hoạch áp thay thế (không dùng `migrations apply`)

1. `npx wrangler d1 export DB --remote --config backend/wrangler.toml --output prod-before-ddl.sql` + sha256.
2. Áp từng file bằng `--file`, đúng thứ tự, chỉ file còn thiếu:
   `0020_ground_items.sql` → `0021_chest_atomic.sql` → `0022_room_rewards.sql` → `0023_activity_atomic.sql` → `0024_phong_hoa_vuot_ai.sql` → `0025_pve_actor_state.sql` → `0026_missing_tables.sql` → `0027_online_mode.sql`.
   Tất cả `IF NOT EXISTS` (trừ `0027` ALTER — chỉ chạy khi `PRAGMA table_info(online)` chưa có `c`).
3. Đồng bộ ledger: sau khi áp, `INSERT OR IGNORE INTO d1_migrations(name) VALUES (...)` cho đúng các tên ở trên để lần `migrations list` sau không báo chờ. **Không xoá/đổi tên** dòng cũ (`0014_cms_revisions.sql` giữ nguyên).
4. Kiểm sau áp: 6 tên thiếu ở mục 2 phải có, `PRAGMA table_info(online)` có `c`, các index ở mục 2 phải tồn tại.
5. Rollback: DDL thuần thêm; deploy lại Worker cũ, giữ bảng/cột mới (không drop). `0021/0023` fail do trùng dữ liệu thì đối soát tay, không xoá lịch sử.
