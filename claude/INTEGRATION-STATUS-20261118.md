# INTEGRATION STATUS — portal archive ↔ main (18/11/2026)

## Nhánh

- `integrate/portal-c5`, tách từ `fix/prod-live-parity-20261118` (PR #2).
- Chưa push/PR, chưa merge, chưa deploy.

## Đã port từ `archive/portal-security-bundle-20261115`

- `backend/src/wiki/*` (7 module + catalog).
- `backend/src/portal-staging-entry.js`.
- `portal/src/*`: wiki-server/view, cms-api/list/policy/revisions/view, home-view, public-cache, request-policy, image-upload; cập nhật `server.js`, `view.js`, `asset-version.js`, `app.js`.
- `portal/public/*`: CSS/JS portal mới (wiki, home, cms, ui), giữ `portal.css`.
- `portal/test/*` (27 test), `portal/tools/*`.
- `src/game/logout-selector.js`, `src/game/lookup-ref.js`.
- `tools/wiki/*` (39).
- `portal/migrations/0028_cms_revisions.sql` (đổi tên từ `0014_cms_revisions.sql` để không trùng số với `0014_two_realms_economy.sql`; prod ledger đang có tên cũ).
- `backend/staging-migrations/0012_pve_actor_visits.sql`, `0018_cms_revisions.sql`.
- `backend/wrangler.portal-staging.toml`.
- Giữ lại thay đổi PR #1: đóng đăng ký portal khi `PUBLIC_REGISTRATION=0`.

## Test hiện tại

- Backend gate: **250/0/2** (PASS; +4 test kinh tế).
- Portal test chạy tay: **25/27 PASS**.
  - PASS: wiki-search, wiki-catalog, wiki-assets, wiki-metrics, wiki-compat, wiki-expanded-display, wiki-routes, wiki-cache, request-policy, home-v2, logout-selector, cms-list, cms-revisions, cms-routes, portal, staging-safety, ui-navigation, seo-routes, game-logout, game-lookup, image-upload, ...
  - FAIL: `schedule` (test archive kỳ vọng id dạng `tongKim`; main dùng id số — cần chốt contract), `seo-crawl` (cần chạy live/network).
- Đã sửa: auth body guard (`readJsonObject`), tra-cuu wiki flag, logout-safe (`net.js`), maintenance exemption cho `dang-xuat`, portal registration-closed, catalog rebuild + manifest hash, CMS migration 0028.


## Đã port thêm kinh tế

- `tui.js` `nhanMon`, `api/npcvang`, `npcsukien`, `npccongtrang`, `npckimhoang`, `satthu`, `thuongcap`, `npchuyentinh`: CAS + bảo toàn quà.
- 5 test conservation/replay; 4 vào BO (250).
- `inventory-conservation` để ngoài BO: 2 ca lệch contract main (`shop`, item use), ghi rõ.
- Gate local: **250/0/2**; worktree không PC: 215/0/35.

## Còn phải làm (theo spec planner)

1. **Backend economy/auth/DO:** hợp nhất 118 file chung, đặc biệt `backend/src/index.js`, `api/nhip.js`, `api/nv.js`, `api/taikhoan.js`, `phong/*`, `trade-contract.js`, `quai-chung.js`, `san-nhim.js`. Giữ guard main + fix archive (npc conservation, drink replay-safe).
2. **PVE add/add:** `pve-world.js`, `pve-schema.js`, `pve-catalog.json`, `phong/pve-world.js`; chọn main + test tương thích storage prod.
3. **Client:** port `net.js` logout-safe + `hud.js` `document.baseURI`; wiring `logout-selector` vào `main.js`; hợp nhất `huongdan.js`/`trothu.js` cho `lookupRef`.
4. **Config:** tag `v2-pve-world`, PORTAL vars, `/wiki` (đã có ở PR2); quyết định cron (live không cron).
5. **D1:** 0014_cms_revisions vs 0014_two_realms; 0014–0019; backup trước.
6. **Test:** chạy toàn bộ 27 portal + 31 backend archive; so golden với prod `15316bcd`.
7. **Review:** reviewer-strong cho backend/economy/DO.

## Quyết định cần chủ dự án

- PVE storage: lấy main làm chuẩn (cần test tương thích) hay archive?
- Có giữ docs portal-wiki/audit economy trong repo không?
- Chấp nhận tên migration `0028_cms_revisions.sql` cho fresh deploy (prod ledger vẫn ghi `0014_cms_revisions.sql`)?
