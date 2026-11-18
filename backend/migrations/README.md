# backend/migrations — baseline lược đồ D1 (R6)

`0001_baseline.sql` là **bản hợp nhất tự sinh** của 4 nguồn lược đồ trước đây:

1. `backend/schema.sql`
2. DDL lúc chạy trong `backend/src/schema.js` và các `*-schema.js` (cho, trade, chest, datau, pve, activity) + `room-rewards.js`
3. `portal/migrations/*.sql`
4. `backend/staging-migrations/*.sql`

## Sinh lại

```bash
node tools/migrations/tao-baseline.mjs
```

Script dựng SQLite trong bộ nhớ, áp lần lượt 4 nguồn (bỏ qua "already exists"), rồi dump `sqlite_master` thành DDL idempotent (`CREATE … IF NOT EXISTS`). **Không sửa tay** file baseline.

## Kiểm

```bash
node --import ./backend/test/register.mjs backend/test/schema-baseline.mjs
```

- D1 trống → chạy baseline 2 lần (idempotent) → đủ bảng/index.
- Smoke thật qua worker: `/api/dang-ky`, `/api/nv`, `/api/nhip`.

## Đối chiếu production (D4 — chỉ đọc)

Chủ dự án (hoặc phiên opencode có `wrangler login`) chạy, **chỉ SELECT/export**:

```bash
cd backend
npx --yes wrangler@4.162.0 d1 export vltk-web --remote --config wrangler.toml --output /tmp/prod-schema.sql
node tools/migrations/so-khop-baseline.mjs /tmp/prod-schema.sql
```

`so-khop-baseline.mjs` so danh sách bảng/cột prod với baseline và in phần lệch (không ghi gì lên D1).
Kết quả ghi vào `review-scratch/doi-soat-prod-20261118.md`.

## Cron cho retention (Info)

`index.js` có `scheduled()` cho room-reward retention nhưng `backend/wrangler.toml` production **chưa có** `[triggers]`. Retention đang tắt nên chưa cần. Khi bật retention, thêm vào `wrangler.toml` (việc của chủ dự án ở cổng cứng):

```toml
[triggers]
crons = ["17 3 * * *"]
```
