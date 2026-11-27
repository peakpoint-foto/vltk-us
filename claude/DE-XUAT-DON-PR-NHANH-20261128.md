# ĐỀ XUẤT DỌN PR/NHÁNH — 28/11/2026

**Chỉ là đề xuất. Phiên này không đóng PR, không xóa nhánh.** Số liệu lấy lúc 27/11/2026 từ `origin` (133 nhánh khác `main`; `main` = `3ac1981`) và REST `pulls?state=closed`. Chủ dự án quyết định từng dòng.

Cách phân loại: *ancestor* = tip nhánh là tổ tiên của `main` (xóa an toàn, không mất commit); *tip trùng* = PR đã squash-merge và tip nhánh đúng bằng head SHA của PR đã merge; *cherry* = `git cherry origin/main <nhánh>` (patch-id; `0 mới` nghĩa là mọi commit đều có bản tương đương trên `main`). Squash-merge nên nhánh vẫn 'ahead' dù nội dung đã vào `main`.

## 1. PR đang mở

| PR | Nhánh | Đề xuất | Lý do / bằng chứng | Ghi chú |
|---|---|---|---|---|
| [#106](https://github.com/peakpoint-foto/vltk-us/pull/106) | `fix/cho-mua-wallet-integer` | **Đóng** sau khi merge #135 | #135 là cùng commit, cherry-pick lên `main` 3ac1981 (+ mục registry bị thiếu); #106 cách `main` 27 commit | Không đóng trước khi #135 merge |
| [#92](https://github.com/peakpoint-foto/vltk-us/pull/92) | `fix/runtime-miniflare-persist` (base `fix/runtime-miniflare-compat`) | **Đóng** (hoặc làm lại từ `main` nếu cần) | PR chồng trên #73; chỉ 1/4 commit chưa có trên `main` (cherry); 5 file test workerd còn khác `main`, nên xem lại bằng `git diff origin/main origin/fix/runtime-miniflare-persist` trước khi đóng | Cần người xác nhận miniflare 3 `persist` đã được xử lý theo cách khác trên `main` |
| [#73](https://github.com/peakpoint-foto/vltk-us/pull/73) | `fix/runtime-miniflare-compat` | **Đóng** | 3/3 commit đã có bản tương đương trên `main` (cherry `0 mới`); base `6c191e9` cũ | Một số file test vẫn lệch 1–2 dòng so với `main`: không phải commit chưa merge mà là `main` đã sửa tiếp |
| [#70](https://github.com/peakpoint-foto/vltk-us/pull/70) | `test/toi-two-tab` (base `fix/toi-chi-doc-hoi-sinh-khi-vao`) | **Giữ hoặc làm lại** | Thêm 3 file Playwright hai tab (`toi-two-tab-*`) chưa có trên `main`; base là nhánh PR #68 (đã đóng không merge) nên PR không merge được thẳng vào `main` | Nếu muốn giữ test: mở PR mới từ `main` chỉ với 3 file test |
| [#66](https://github.com/peakpoint-foto/vltk-us/pull/66) | `fix/qc-contributor-test` | **Xem rồi đóng nếu `main` đã đủ** | Sửa 5 dòng ở `backend/test/qc-staging-contributors.mjs`; bản trên `main` khác bản nhánh (+1/−5) nên có thể đã được sửa theo cách khác. CI `test` trên `main` đỏ/xanh với file này chưa kiểm phiên này | Chạy `node --import ./backend/test/register.mjs backend/test/qc-staging-contributors.mjs` trên `main` trước khi quyết |
| #135, #136, #137 | do phiên 28/11 | Giữ (chờ merge) | | |

## 2. Đề xuất XÓA nhánh: tip là tổ tiên của `main` (25)

Không mất commit nào. Gồm các nhánh `codex/*`, `ui/*`, `fix/k1-*`… đã merge bằng merge-commit/fast-forward.

| Nhánh | ahead | Commit cuối | PR |
|---|---|---|---|
| `chore/tich-hop-nhanh-ton` | 0 | 2026-11-25 | #105m |
| `codex/candidate-0-20261115` | 0 | 2026-11-16 | — |
| `codex/candidate-1-20261116` | 0 | 2026-11-16 | — |
| `codex/candidate-2-20261116` | 0 | 2026-11-16 | — |
| `codex/candidate-3-20261116` | 0 | 2026-11-16 | — |
| `codex/candidate-4-20261117` | 0 | 2026-11-16 | — |
| `codex/candidate-5-20261117` | 0 | 2026-11-17 | — |
| `codex/map-import-20261115` | 0 | 2026-11-15 | — |
| `fix/chat-zone` | 0 | 2026-11-21 | #76x |
| `fix/client-session-cancel` | 0 | 2026-11-21 | #78m |
| `fix/client-throwheld` | 0 | 2026-11-21 | #80x |
| `fix/k1-ktc-20261116` | 0 | 2026-11-16 | — |
| `fix/k1-phan2-20261117` | 0 | 2026-11-16 | — |
| `fix/m4` | 0 | 2026-11-21 | #81x |
| `fix/media-path-404` | 0 | 2026-11-21 | #74x |
| `fix/nho-20261116` | 0 | 2026-11-16 | — |
| `fix/p2` | 0 | 2026-11-21 | #82m |
| `fix/pagehide-single-path` | 0 | 2026-11-21 | #79m |
| `fix/q` | 0 | 2026-11-21 | #83x |
| `fix/thoat-roi` | 0 | 2026-11-21 | #75m |
| `fix/ws-single-session` | 0 | 2026-11-21 | #77m |
| `test/ui-tren-candidate-3-20261116` | 0 | 2026-11-16 | — |
| `ui/phong-handjet-20261116` | 0 | 2026-11-16 | — |
| `ui/sua-hud-20261116` | 0 | 2026-11-16 | — |
| `ui/ui-fixes-20261116` | 0 | 2026-11-16 | — |

## 3. Đề xuất XÓA nhánh: PR đã squash-merge, tip trùng head của PR (60)

`#<số>m` = PR đã merge. Nội dung đã nằm trên `main` dưới dạng một squash commit; nhánh chỉ là bản sao lịch sử cũ.

| Nhánh | ahead | Commit cuối | PR |
|---|---|---|---|
| `chore/g0-nguong` | 116 | 2026-11-19 | #36m |
| `chore/go-release-proof` | 4 | 2026-11-19 | #43m |
| `chore/luoi-an-toan` | 5 | 2026-11-18 | #28m |
| `chore/r10-r11-r12-don-dep` | 4 | 2026-11-18 | #25m |
| `chore/r6-schema-baseline` | 3 | 2026-11-18 | #26m |
| `chore/tm12-token` | 78 | 2026-11-18 | #42m |
| `chore/v5-port-pr32` | 2 | 2026-11-19 | #52m |
| `chore/v5-port-pr33` | 3 | 2026-11-19 | #49m |
| `chore/v5-port-pr34` | 7 | 2026-11-19 | #44m |
| `chore/v5-port-pr35` | 3 | 2026-11-19 | #50m |
| `chore/v5-port-pr36` | 1 | 2026-11-19 | #47m |
| `chore/v5-port-pr37` | 17 | 2026-11-19 | #45m |
| `chore/v5-port-pr39` | 4 | 2026-11-19 | #48m |
| `chore/v5-port-pr41` | 7 | 2026-11-19 | #53m |
| `chore/v5-port-pr42` | 2 | 2026-11-19 | #51m |
| `ci/r8-portal-suite` | 2 | 2026-11-18 | #23m |
| `docs/deploy-20261122` | 2 | 2026-11-22 | #93m |
| `docs/final-deploy-20261118` | 1 | 2026-11-18 | #9m |
| `docs/go-ket-qua-20261118` | 2 | 2026-11-18 | #38m |
| `docs/handoff-sau-merge-20261118` | 2 | 2026-11-18 | #40m |
| `docs/postdeploy-20261118` | 1 | 2026-11-18 | #7m |
| `docs/qa-phase01` | 1 | 2026-11-18 | #12m |
| `docs/qa-phase3` | 1 | 2026-11-18 | #13m |
| `feat/prod-readiness-20261118` | 15 | 2026-11-17 | #1m |
| `feat/ui-v5-main` | 35 | 2026-11-18 | #31m |
| `fix/b5-boss-tg-guard` | 2 | 2026-11-18 | #24m |
| `fix/c1-tongkim-npc` | 5 | 2026-11-18 | #29m |
| `fix/fail-closed-switches` | 1 | 2026-11-18 | #10m |
| `fix/g1-asset-gate` | 105 | 2026-11-19 | #34m |
| `fix/g10-nearest-round` | 74 | 2026-11-18 | #33m |
| `fix/g11-clamp-name` | 76 | 2026-11-18 | #39m |
| `fix/g2-window-trans-fill` | 91 | 2026-11-19 | #35m |
| `fix/g4-readout-contrast` | 85 | 2026-11-19 | #32m |
| `fix/minhchu-atomic` | 2 | 2026-11-19 | #58m |
| `fix/pin-map-sau-63` | 1 | 2026-11-21 | #65m |
| `fix/portal-final-tests` | 3 | 2026-11-18 | #8m |
| `fix/prod-live-parity-20261118` | 3 | 2026-11-18 | #2m |
| `fix/r1-tongkim-ket-tran` | 7 | 2026-11-18 | #16m |
| `fix/r2-nhip-loai-quai` | 7 | 2026-11-18 | #17m |
| `fix/r3-cho-mon-cam` | 5 | 2026-11-18 | #18m |
| `fix/r4-boss-thuong-uid` | 4 | 2026-11-18 | #19m |
| `fix/r5-realm-hoi-sinh` | 3 | 2026-11-18 | #20m |
| `fix/r9-congtac-cas` | 3 | 2026-11-18 | #22m |
| `fix/release-gate-252` | 1 | 2026-11-18 | #4m |
| `fix/staging-portal-vars` | 3 | 2026-11-18 | #6m |
| `fix/staging-wiki-route` | 1 | 2026-11-18 | #5m |
| `fix/t022-ma-hoa` | 4 | 2026-11-18 | #27m |
| `fix/ui-v5-login-killswitch` | 2 | 2026-11-19 | #57m |
| `integrate/portal-c5` | 30 | 2026-11-18 | #3m |
| `perf/tm14-lazy-assets` | 77 | 2026-11-18 | #41m |
| `qa/staging-accounts` | 1 | 2026-11-18 | #11m |
| `refactor/go-c-kiem-cas` | 5 | 2026-11-18 | #30m |
| `test/asset-sw-visual` | 2 | 2026-11-19 | #56m |
| `test/backend-golden-trace` | 3 | 2026-11-19 | #54m |
| `test/client-behavior-net-reconnect` | 2 | 2026-11-19 | #60m |
| `test/client-behavior-traces` | 1 | 2026-11-19 | #55m |
| `test/client-touch-minimap` | 2 | 2026-11-19 | #62m |
| `test/golden-trace-boss-claim` | 1 | 2026-11-19 | #59m |
| `test/q01-rollback-harness` | 4 | 2026-11-19 | #61m |
| `test/registry-workerd` | 6 | 2026-11-19 | #46m |

## 4. Cần người xem: PR đóng không merge (`x`) (14)

Phần lớn là PR một commit đóng khi nội dung được gom vào PR khác. Trước khi xóa: `git cherry origin/main origin/<nhánh>`; các nhánh `chore/t003-ci`, `t007`, `t011`, `fix/t004-pilot`, `test/t008-baseline-c4`, `fix/runtime-miniflare-compat` cho `0 mới` (đã có trên `main`, xóa được).

| Nhánh | ahead | Commit cuối | PR |
|---|---|---|---|
| `chore/r7-asset-gate` | 6 | 2026-11-18 | #37x |
| `docs/revive-settle-note` | 1 | 2026-11-22 | #86x |
| `fix/cho-ds-moi-nguoi-ban-toi-da` | 1 | 2026-11-22 | #89x |
| `fix/dai-thanh-skmin` | 1 | 2026-11-22 | #90x |
| `fix/giao-dich-dong-loi-moi` | 1 | 2026-11-22 | #87x |
| `fix/kho-bo-doixu-chet` | 1 | 2026-11-22 | #88x |
| `fix/ky-tran-cac-ma-hoa` | 1 | 2026-11-21 | #69x |
| `fix/migration-0027-idempotent` | 1 | 2026-11-21 | #67x |
| `fix/mokho-du-lieu-hong` | 1 | 2026-11-22 | #85x |
| `fix/nho-doc-cong-cu-20261121` | 1 | 2026-11-21 | #71x |
| `fix/room-reward-payload-corrupt` | 1 | 2026-11-22 | #84x |
| `fix/runtime-miniflare-compat` | 3 | 2026-11-21 | #72x |
| `fix/tan-thu-khoa` | 1 | 2026-11-21 | #64x |
| `fix/toi-chi-doc-hoi-sinh-khi-vao` | 2 | 2026-11-21 | #68x |

## 5. Cần người xem: chưa có PR (20)

Ngoài nhóm `cherry 0 mới` ở mục 4, nhóm sau còn commit chưa có trên `main` (cherry): `chore/g0-harness` (94), `chore/team-workflow` (21), `feat/economy-port-20261118` (22), `feat/ui-v5` (104), `hotfix/prod-do-shim-20261118` (59), `go/base-20261118` (4), `idle/phase-0-20261116` (1), `fix/tui-phu-20261117` (1), `test/toi-two-tab` (3). Đề xuất: **đừng xóa** khi chưa có người xác nhận; `hotfix/prod-do-shim-20261118` và `feat/ui-v5` là dòng công việc lớn chưa vào `main`. Nhánh phiên 28/11 (`fix/cho-mua-wallet-integer*`, `fix/t09-b13-hardening`, `docs/prod-deploy-lenh-20261128`, `docs/don-pr-nhanh-20261128`) cũng nằm ở đây vì PR mở sau lúc lấy số liệu.

| Nhánh | ahead | Commit cuối | PR |
|---|---|---|---|
| `chore/g0-harness` | 103 | 2026-11-18 | — |
| `chore/t003-ci` | 3 | 2026-11-17 | — |
| `chore/t007-staging-allowlist` | 5 | 2026-11-17 | — |
| `chore/t011-ddl-port` | 2 | 2026-11-17 | — |
| `chore/team-workflow` | 22 | 2026-11-17 | — |
| `docs/prod-deploy-lenh-20261128` | 1 | 2026-11-27 | — |
| `feat/economy-port-20261118` | 24 | 2026-11-18 | — |
| `feat/ui-v5` | 117 | 2026-11-19 | — |
| `fix/cho-mua-wallet-integer` | 1 | 2026-11-25 | — |
| `fix/cho-mua-wallet-integer-r2` | 1 | 2026-11-27 | — |
| `fix/qc-contributor-test` | 1 | 2026-11-21 | — |
| `fix/runtime-miniflare-persist` | 4 | 2026-11-22 | — |
| `fix/t004-pilot` | 2 | 2026-11-17 | — |
| `fix/t09-b13-hardening` | 1 | 2026-11-27 | — |
| `fix/tui-phu-20261117` | 1 | 2026-11-16 | — |
| `go/base-20261118` | 4 | 2026-11-18 | — |
| `hotfix/prod-do-shim-20261118` | 59 | 2026-11-18 | — |
| `idle/phase-0-20261116` | 1 | 2026-11-16 | — |
| `test/t008-baseline-c4` | 1 | 2026-11-17 | — |
| `test/toi-two-tab` | 3 | 2026-11-21 | — |

## 6. PR merge nhưng nhánh có commit sau merge (1)

| Nhánh | ahead | Commit cuối | PR |
|---|---|---|---|
| `fix/r7-deploy-giu-backup` | 5 | 2026-11-18 | #21m |

## 7. Giữ: `archive/*` (8)

Tên nói là bản sao lưu bundle 15/11/2026; đề xuất giữ (không có PR, hàng trăm commit không có trên `main`). Chỉ xóa nếu đã có bản bundle ngoài repo.

| Nhánh | ahead | Commit cuối | PR |
|---|---|---|---|
| `archive/online-economy-replay-bundle-20261115` | 176 | 2026-11-14 | — |
| `archive/portal-security-bundle-20261115` | 58 | 2026-11-15 | — |
| `archive/server1-map-npc-drop-bundle-20261115` | 2 | 2026-11-14 | — |
| `archive/sn-mcv-combat-budget-bundle-20261115` | 47 | 2026-11-15 | — |
| `archive/sn-status-projection-bundle-20261115` | 6 | 2026-11-14 | — |
| `archive/staging-sn-hotfix-bundle-20261115` | 3 | 2026-11-14 | — |
| `archive/wip-e09-b31-do-death-bundle-20261115` | 177 | 2026-11-14 | — |
| `archive/wip-tk-composite-browser-bundle-20261115` | 42 | 2026-11-14 | — |

## 8. Hỏi chủ dự án: `claude/*` (5)

`claude/practical-ritchie-xm83xa` là việc khác theo HANDOFF-2026-11-27 (không đụng). `claude/determined-feynman-kghvc7` là nhánh phiên này.

| Nhánh | ahead | Commit cuối | PR |
|---|---|---|---|
| `claude/charming-hawking-ca65ou` | 1 | 2026-11-22 | — |
| `claude/determined-feynman-kghvc7` | 0 | 2026-11-16 | — |
| `claude/practical-ritchie-xm83xa` | 73 | 2026-11-22 | #96m,#95m,#91m |
| `claude/tender-meitner-00obn5` | 119 | 2026-11-19 | #63m |
| `claude/vibrant-bohr-t0srle` | 1 | 2026-11-22 | #94x |

## Cách thực hiện (khi chủ dự án đồng ý)

Xóa nhánh qua GitHub UI hoặc REST `DELETE /repos/peakpoint-foto/vltk-us/git/refs/heads/<nhánh>`; đóng PR qua UI. Với mục 2–3 có thể xóa hàng loạt; nên lưu danh sách `tên → SHA` (cột `sha` ở `list_branches`) trước khi xóa để khôi phục được.

## Chưa chứng minh

- Cột *tip trùng* chỉ chứng minh nhánh = head của PR đã merge, không chứng minh squash commit trên `main` chứa đúng diff đó (GitHub squash tạo commit mới).
- Chưa mở từng nhánh ở mục 4–5 để xem nội dung; chỉ dùng patch-id và PR state.
- Chưa kiểm CI từng PR.
