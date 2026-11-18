# PROD MIGRATION PLAN — 18/11/2026

> Chỉ chủ dự án chạy mutate. Không dùng `wrangler d1 migrations apply`.
> Nguồn: `node tools/deploy/reconcile-ledger.mjs` (read-only) → `claude/prod-ledger-20261118.txt`.

## Hiện trạng ledger prod

Có: `0001–0006`, `0014_cms_revisions.sql`, `0020–0027`.

Thiếu:
`0007_nhat_ky.sql`, `0009_tong_kim.sql`, `0010_room_reward_positions.sql`,
`0011_room_reward_checkpoints.sql`, `0012_room_reward_retention.sql`,
`0013_room_reward_retention_job.sql`, `0014_two_realms_economy.sql`,
`0015_supporter_entitlements.sql`, `0016_wallet_journal.sql`,
`0017_weekly_progress.sql`, `0018_pve_runs.sql`, `0019_weekly_pve.sql`,
`0028_cms_revisions.sql`.

Lạ: `0014_cms_revisions.sql` (không có file cùng tên trong `portal/migrations`).

## Nguyên tắc

1. Backup D1 + sha256 trước mọi thay đổi.
2. Mỗi file: đối chiếu `sqlite_master` xem đối tượng đã có chưa.
3. Nếu đã có đủ → chỉ `INSERT OR IGNORE` tên vào `d1_migrations`.
4. Nếu thiếu → `wrangler d1 execute ... --file <file>`, kiểm, rồi stamp tên.
5. Không chạy `0028_cms_revisions.sql`: prod đã có bảng/cột CMS từ `0014_cms_revisions`; chỉ stamp `0028_cms_revisions.sql`.
6. Không xoá đổi tên dòng ledger cũ.

## Thứ tự đề xuất

| Bước | File | Ghi chú |
|---|---|---|
| 1 | `0007_nhat_ky.sql` | bảng nhật ký |
| 2 | `0009_tong_kim.sql` | |
| 3 | `0010_room_reward_positions.sql` | |
| 4 | `0011_room_reward_checkpoints.sql` | |
| 5 | `0012_room_reward_retention.sql` | |
| 6 | `0013_room_reward_retention_job.sql` | |
| 7 | `0014_two_realms_economy.sql` | main; không đụng `0014_cms_revisions` |
| 8 | `0015_supporter_entitlements.sql` | |
| 9 | `0016_wallet_journal.sql` | |
| 10 | `0017_weekly_progress.sql` | |
| 11 | `0018_pve_runs.sql` | |
| 12 | `0019_weekly_pve.sql` | |
| 13 | stamp `0028_cms_revisions.sql` | **không exec** |

## Lệnh mẫu (owner)

```bash
npx --yes wrangler@4.162.0 d1 export DB --remote --config backend/wrangler.toml \
  --output prod-before-migrate-20261118.sql
shasum -a 256 prod-before-migrate-20261118.sql

# kiểm đối tượng
npx --yes wrangler@4.162.0 d1 execute DB --remote --config backend/wrangler.toml \
  --command "SELECT name,type FROM sqlite_master WHERE name IN ('nhat_ky','tong_kim',...)"
```

Script reconcile:

```bash
node tools/deploy/reconcile-ledger.mjs --config backend/wrangler.toml --d1 vltk-web
node tools/deploy/reconcile-ledger.mjs --config backend/wrangler.toml --d1 vltk-web \
  --apply --yes --stamp "0007_nhat_ky.sql,0009_tong_kim.sql,..."
```

## Kiểm sau áp

```sql
SELECT name FROM sqlite_master WHERE type='table'
  AND name IN ('weekly_totals','weekly_sources','supporter_entitlements','wallet_journal','pve_runs','nhat_ky');
PRAGMA table_info(online);          -- có cột c
SELECT COUNT(*) FROM users;         -- phải vẫn 8
SELECT COUNT(*) FROM characters;    -- phải vẫn 4
SELECT name FROM d1_migrations ORDER BY id;
```

## Rollback

- DDL additive: giữ bảng/cột, deploy lại Worker cũ.
- Nếu lỗi giữa chừng: dừng, không stamp tiếp; đối chiếu `sqlite_master` rồi chạy lại file idempotent (nếu có).
- Không drop bảng, không xoá dữ liệu người chơi.

## Việc chưa quyết

- Có cần `0018/0019` ngay không (weekly/PVE chưa mở UI)?
- Có xoá secret `STAGING_QA_*` trên prod không?
