# PROD PARITY — đọc thật 17–18/11/2026

> Phát hiện: production **không còn là bản 14/11** như handoff ghi.
> Lần đọc này chỉ dùng lệnh read-only.

## Version đang phục vụ

- Version: `15316bcd-2233-481f-b7ee-6e4f03de7d6a`
- Created: `2026-11-16T05:50:22.079Z`
- Author: `khoa.vnd92@gmail.com`
- Source: `Secret Change`
- Traffic: 100%.
- Deployments list có nhiều bản 16/11; bản mới nhất 05:50:22.

## Bindings/vars live (quan trọng)

- Migration tag live: **`v2-pve-world`** (không phải `v2`).
- Handlers: chỉ `fetch` (không có `scheduled`/cron).
- Có sẵn trên prod, **không được làm mất khi deploy**:

- `PHONG` (Phong)
- `PVE_WORLDS` (PveWorld) — nghĩa là migration v2 đã có hiệu lực
- `DB` (`vltk-web`)
- `MEDIA` (`vltk-media`)
- `ASSETS`
- `PORTAL_CMS_V2_ENABLED=1`
- `PORTAL_HTML_CACHE_ENABLED=1`
- `PORTAL_V2_ENABLED=1`
- `PORTAL_WIKI_ENABLED=1`
- `PORTAL_WIKI_SHARED_CLIENT_ENABLED=1`
- `SESSION_TTL=604800`

**Không có:** `REALM_COMPAT`, `REALM_ID`, `STAGING_*`, `TEST_MODE`, `PVE_ACTOR_PREVIEW`, `ROOM_REWARD_RETENTION_ENABLED`.

Secrets: `SESSION_KEY`, `STAGING_QA_ACCOUNT_1/2`, `STAGING_QA_PASSWORD_1/2`.
→ **Nợ bảo mật:** secret QA staging đang nằm trên prod; cần chủ dự án quyết định xoá sau khi xác nhận không dùng.

## D1 production

- `users=8`, `characters=4`, `admins=1` (admin: `quantri`).
- `online.c` đã có.
- `cau_hinh` tồn tại, **không có dòng `cong_tac`** → mọi công tắc mặc định BẬT trừ `uy-thac`.
- `weekly_totals`, `supporter_entitlements`: **chưa có** (0014–0019 chưa áp).
- `pve_visits`: đã có (0025 đã áp), 0 dòng.
- Ledger hiện có: `0001–0006`, `0014_cms_revisions.sql`, `0020–0027`; thiếu `0007`, `0009–0019` (đúng như handoff cảnh báo).

## Code đang chạy

`/src/game/main.js` prod (418.641 byte) có `Ủy thác`, `Kỳ Trân Các`, nhưng **không** có `Túi hồi`, `Thần Hành Phù`, `Công tắc`, `uy-thac` → gần với candidate-3 hơn candidate-5. Không phải bản 14/11.


## HTTP hiện tại

- `/play/` 200
- `/ws` 404
- `POST /api/nv/0` anon 401
- `/api/weekly`, `/api/supporter` anon 401
- `/claude/ma-hoa-main-20261117.txt` 404 (chưa public)
- `/dang-ky/` 200, `/dang-nhap/` 200

## Hệ quả cho kế hoạch

1. **Phải giữ `PVE_WORLDS` + migration v2 + 5 biến PORTAL_* trong `backend/wrangler.toml`.** Nếu deploy config cũ sẽ xoá binding/vars, hỏng portal/PvE.
2. **Rollback về 14/11 có thể đã bị chặn** vì PveWorld v2 đã có; rollback target phải là version `15316bcd...` hiện tại.
3. **Không thêm `PVE_ACTOR_PREVIEW`**: PvE routes vẫn 404; chỉ giữ binding để không phá trạng thái hiện tại.
4. `REALM_COMPAT=1` vẫn cần thêm; current code có thể trước realm gate.
5. `cau_hinh.cong_tac` chưa có → preset 16 OFF là thay đổi thật đầu tiên; snapshot sẽ là `{}`.
6. `/ws` 404 hiện tại; thêm `/ws` vào `run_worker_first` sẽ mở alias.
7. 5 secret QA staging trên prod: nợ bảo mật, không chặn deploy nhưng cần xử lý.
8. **Trước deploy:** lưu metadata migration tag hiện hành + namespace ID (`wrangler versions view --json` nếu có, hoặc API); nếu tag lệch `v2`, dừng và hỏi, không ép deploy.

## Bằng chứng

- `wrangler deployments list --config backend/wrangler.toml --json`
- `wrangler deployments status --config backend/wrangler.toml`
- `wrangler versions view 15316bcd-... --config backend/wrangler.toml`
- `wrangler secret list` / D1 SELECT read-only.
