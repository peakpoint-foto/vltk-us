# PROD DEPLOY — 18/11/2026

## Chuỗi deploy

1. **P0 shim** (archive `hotfix/prod-do-shim-20261118` @ `2284c38`)
   - Version: `ac140d57-ea59-44dc-a54d-c63d41a33c5f`
   - Mục đích: archive bỏ qua row DO `v:2` thay vì crash, bảo vệ rollback.
   - Verify: `/play/` 200, `/api/nv/0` 401, `/ws` 404 (đúng archive config).

2. **D1 migrations prod**
   - Backup: `$HOME/prod-migrate-20261118-092703/prod-before-migrate.sql`, sha256 `111f23b8...`.
   - Áp `0010–0019` bằng `--file`; stamp `0007,0009–0019,0028`.
   - Không exec `0028_cms_revisions` (prod đã có bảng/cột CMS); chỉ stamp.
   - Users 8 / characters 4 giữ nguyên.

3. **Main deploy** (`main` @ `eae6e9e`, release gate `252/0/2`)
   - Version: `5a54f9ab-ef42-443e-9b26-cfeabcdfb7ad`; sau khi xoá secret QA, version hiện tại `6e16d7fb-0648-4e40-95fa-a3656076800b`
   - Deploy log: `$HOME/vltk-deploy-prod-20261118-093741`.
   - Preset 16 công tắc OFF + `uy-thac` OFF; verify 27/27.
   - Edge: `/play/` 200, `/api/nv/0` 401, `/ws` 426/401, `/claude/...` 404, 5 icon 200.
   - Post: `/wiki/` 200, `/api/portal/wiki/search` 200, `/dang-ky/` 303, `/api/weekly`/`supporter` 401.
   - Rollback target ghi trong log; shim version `ac140d57` là target an toàn.

4. **Secrets**
   - Đã xoá `STAGING_QA_ACCOUNT_1/2`, `STAGING_QA_PASSWORD_1/2` khỏi prod.
   - Còn `SESSION_KEY`.

5. **Staging**
   - Thêm `/wiki` + 5 biến `PORTAL_*`; deploy version `e40eb841`.
   - Gỡ `audit_ui_161111` khỏi allowlist; D1 staging users 22→21.

## Việc còn theo dõi

- 24h quan sát 5xx/login, sau đó mới bật `uy-thac` + 16 khoá kinh tế dần.
- `schedule`/`seo-crawl` test portal là lệch contract/live, không chặn.
- `runtime-optional` CI chạy tay (thiếu helper miniflare).

## Cập nhật cuối 18/11

- Deploy lần cuối: `main` @ `56a014f`, release gate `252/0/2`.
- Version production hiện tại: **`c8315bf4-81f7-4b55-ac21-55af9b6ab86d`**.
- Log: `$HOME/vltk-deploy-prod-20261118-101427`.
- Verify: `/` 200, `/play/` 200, `/wiki/` 200, API wiki 200, `/ws` 426, `/api/nv/0` 401, `/dang-ky/` 303, `/claude/...` 404, `/api/weekly` 401.
- 27 công tắc verify-only PASS; secrets chỉ còn `SESSION_KEY`.
- **Bắt đầu cửa sổ quan sát 24h:** `2026-11-18T03:16Z` (10:16 VN).
- **Mốc bật `uy-thac`:** sau `2026-11-19T03:16Z` nếu không có 5xx/login bất thường.
- Sau đó bật 16 khoá kinh tế dần, mỗi lần một khoá.
