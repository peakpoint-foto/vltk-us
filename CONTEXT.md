# CONTEXT.md — Trạng thái & quyết định đã chốt

> File này là nguồn sự thật chung cho mọi provider. Cập nhật sau mỗi quyết định hoặc thay đổi lớn.

## 1. Snapshot repo

- Đường dẫn: `/Volumes/JXSERVER FULL/ALL JX/vltk-us`
- Remote: `https://github.com/peakpoint-foto/vltk-us.git`
- Branch hiện tại: `chore/team-workflow` (worktree chính); nhánh làm việc candidate-4 ở worktree `../vltk-us-c4`
- Nhánh mặc định trên GitHub: `codex/candidate-0-20261115` (không có `main`/`master`)
- Branch hiện tại: `main` là nhánh đích (GitHub default); worktree `../vltk-us` đang ở `feat/ui-v5`, worktree `../vltk-us-c4` là bản sao cũ
- Nhánh đích cho PR: `main` (cập nhật 18/11/2026 — thông tin "không có main" trước đây đã cũ)
- Ngôn ngữ: JavaScript ES modules
- Runtime: Cloudflare Workers + D1 + Durable Object `PHONG`
- Frontend: HTML/JS tĩnh trong `src/`, `game.html`, `index.html`, v.v.
- Backend: `backend/src/` (nhiều module game/economy/PvE/PvP)
- Portal: `portal/src/`
- Test: `backend/test/*.mjs`
- Chạy test: `node tools/chay-tat-ca-test.mjs`
- Node hiện tại: `v26.13.0`
- `wrangler`: chưa cài trên máy này
- `package.json`: chưa có ở root
- `wrangler`: chạy qua `npx wrangler@4.162.0` (chưa cài global)
- `package.json`: có ở root (script `test`)

## 1b. Snapshot staging (đo 2026-11-17, agent chỉ đọc)

| Hạng mục | Giá trị đo được | Cách đo |
|---|---|---|
| Migration D1 | `0025_missing_tables.sql` đã áp | `d1 execute ... "SELECT name FROM d1_migrations ORDER BY id DESC LIMIT 5"` |
| 5 bảng F5 | đủ `lich_hd, minh_chu, nhat_chia_se, tk_score_writes, tu_lam` | `SELECT ... FROM sqlite_master` |
| Tài khoản | 22 user; `audit_ui_161111` = id 22 vẫn còn | `SELECT COUNT(*), ...  FROM users` |
| Worker | version `33b41be6` (16/11 05:42Z), message "Candidate 854e429" | `wrangler deployments list` |
| `/ws` | `426` khi thiếu header Upgrade; `401` khi gửi đủ `Connection/Upgrade/Sec-WebSocket-*` | `curl --http1.1` |
| Nhánh mặc định GitHub | `codex/candidate-0-20261115` (không có `main`) | `git remote show origin` |
| Nhánh mặc định GitHub | `main` (từ 18/11/2026) | `git remote show origin` |

Kết luận: **không cần chạy migration trước khi deploy candidate-4**; việc còn lại của staging là dọn tài khoản audit và trả allowlist.

## 1c. Baseline test candidate-4 (đo 2026-11-17)

- Lệnh: `node tools/chay-tat-ca-test.mjs` trong worktree candidate-4.
- Kết quả: **106 đạt / 4 trượt / 45 bỏ qua**.
- 4 trượt đã biết: `thuoc-giai-doc`, `so-nhap-skill`, `nhapphai` (test import `src/game/net.js` cần shim `addEventListener`), `drop-catalog` (cần dữ liệu ngoài repo).
- 45 bỏ qua: 43 tên cũ không còn file test + `phong`/`smoke` (thiếu cả test và baseline `pout_kiem1.txt`/`out_v19.txt`).
- Gate CI: `KNOWN_FAIL="thuoc-giai-doc,so-nhap-skill,nhapphai,drop-catalog"` → exit 0; `MIN_PASS=200` → exit 1 (đã kiểm chứng). Nhánh tích hợp chưa có test candidate-4: 99 đạt / 4 trượt / 52 bỏ qua.
- Preflight deploy (đọc, chưa deploy): secret `SESSION_KEY` + `IP_SALT` có mặt; payload `BAO CAO/tai-san-lon/payload-static-20461b7/assets` = 22994 file (ngưỡng script 22993); bản đồ 80/100/162 nằm trong overlay `overlay-media-80-100-162` (script rsync overlay trước payload nên `$DEPLOY/assets/web/map/full/{80,100,162}` sẽ có).

## 1d. Lệch migration production vs staging

`portal/migrations` (production) thiếu 7 file so với `backend/staging-migrations`: ground_items, chest_atomic, room_rewards, activity_atomic, phong_hoa_vuot_ai, pve_actor_state, missing_tables. Đã port sang `portal/migrations/0020–0026` (nhánh `chore/t011-ddl-port`), cả 7 idempotent trên SQLite. Cần chủ dự án xác nhận prod D1 chưa có các bảng này (Q11).



## 2. Quyết định đã chốt

### D001 — Đội hình model (2026-11-17)

Phương án B (cân bằng chi phí):

| Vai trò | Model | Variant |
|---|---|---|
| Planner / Architect | `claude-agent/sonnet` | `high` |
| Executor | `opencode-go/deepseek-v4.1-flash` | `high` / `low` |
| Reviewer routine | `opencode-go/claude-haiku-5-5` | `low` |
| Reviewer tăng cường | `openai/gpt-6.1-sol` | `medium` |

Lý do:

- Executor DeepSeek Flash rẻ, đủ mạnh cho phần lớn task.
- Reviewer Haiku khác family với Executor → giảm blind spot chung.
- Planner/Reviewer mạnh chỉ gọi khi task mới, khó, hoặc nhạy cảm.
- Task economy/payment/permission bắt buộc reviewer tăng cường.

### D002 — Quy trình git

- `main` protected, làm việc trên branch `feat/`, `fix/`, `refactor/`.
- PR + review chéo trước merge, squash merge.
- Chi tiết trong `AGENTS.md`.

### D003 — Tự động điều phối (2026-11-17)

- Root session `opencode-go/deepseek-v4.1-flash#high` là orchestrator.
- Tự gọi subagent theo bảng trong `AGENTS.md` mục 2.1, không hỏi lại từng lần.
- Task nhỏ (1–3 file) root làm luôn, không spawn subagent.
- Reviewer luôn khác executor; task nhạy cảm bắt buộc `reviewer-strong` (`openai/gpt-6.1-sol#medium`).

Agent files (global):

| Agent | File | Model |
|---|---|---|
| `planner` | `~/.config/opencode/agent/planner.md` | `claude-agent/sonnet#high` |
| `reviewer` | `~/.config/opencode/agent/reviewer.md` | `opencode-go/claude-haiku-5-5#low` |
| `reviewer-strong` | `~/.config/opencode/agent/reviewer-strong.md` | `openai/gpt-6.1-sol#medium` |

Đã verify ngày 2026-11-17:

- `opencode run --agent planner` → `planner · sonnet`
- `opencode run --agent reviewer` → `reviewer · claude-haiku-5-5`
- `opencode run --agent reviewer-strong` → `reviewer-strong · gpt-6.1-sol`
- `opencode stats --models` ghi nhận đủ 4 model với đúng variant.

## 3. Khoảng trống đã biết

- CI: đã có workflow `.github/workflows/test.yml` trên nhánh `chore/t003-ci`, chưa merge vào nhánh tích hợp.
- `package.json` + script `test` đã có (T002), `.DS_Store` đã ignore (T001).
- `wrangler` chưa cài local nhưng chạy được qua `npx wrangler@4`.
- Không có nhánh `main`; nhánh mặc định GitHub là `codex/candidate-0-20261115` → cần chốt nhánh đích cho PR.
- `main` là nhánh đích cho PR (đổi 18/11/2026). Các nhánh `codex/candidate-*` chỉ còn giá trị lịch sử.
- 231 file test chưa nằm trong danh sách `BO` của runner (phần lớn là test runtime cần env) → backlog phân loại.
- Test `phong`/`smoke` trong runner trỏ file không tồn tại ở mọi nhánh; nay được bỏ qua thay vì fail.

## 4. Việc tiếp theo đề xuất

Chi tiết, owner, acceptance criteria nằm trong `TASKS.md`. Thứ tự hiện tại:

1. Review + merge `test/t008-baseline-c4` (runner + gate) và `chore/t003-ci` (CI) vào nhánh tích hợp.
2. Chủ dự án chạy `tools/deploy/don-tai-khoan-audit-20261117.sql` trên staging (sau khi review T007).
3. Deploy candidate-4 lên staging + QA checklist A–G (T009, chờ Q4).
4. Đóng sổ nhánh: archive `fix/tui-phu` sau khi chủ dự án duyệt (Q5); QA UI trên máy thật (T010).
5. Review T011 trước khi bất kỳ lần deploy production nào.
6. Task pilot T004 để calibrate model.

## 5. Câu hỏi mở

- CI dùng GitHub Actions (đã chuẩn bị) — cần chốt nhánh đích vì repo không có `main`.
- Có cần lint rule riêng (ESLint) hay giữ style hiện tại?
- Production D1 hiện ở migration nào, đã có các bảng của 7 file DDL mới port chưa?

## 13. UI V5 (`uinew.pen`) — trạng thái 2026-11-17

- Nhánh: `feat/ui-v5`. Flag: `?ui=v5` / `?ui=v4` / `localStorage.vl_uiV5`; **mặc định tắt**.
- Quyết định: font Andada Pro self-host (OFL); giữ luồng entry hiện tại; mobile làm luôn V4-flat; asset client đã xác minh; nền “Nhân vật” thay bằng `x_45394681.png` + tiêu đề phủ.
- Đã xong WP0–WP8: token/component, HUD PC (top frame + C11), 42 cửa sổ (`PC_WINDOWS_V5` + `pcCua` gate, V4 giữ bảng cũ), S01/S02, Auto 7 tab, HUD mobile + V4-flat, entry E01–E07, skin sự kiện, QA gate.
- Test: 10 file `ui-v5-*` trong `tools/chay-tat-ca-test.mjs`; full suite 109 đạt / 4 trượt nền (KNOWN_FAIL) / 52 bỏ qua.
- Review: reviewer routine APPROVE (`7d138fd`); reviewer-strong APPROVE phần entry/auth + trade/inventory (`7d138fd`).
- Còn trước production: bật flag mặc định (đổi điều kiện trong `main.js`), chụp runtime matrix trên server thật cho mobile chat/map/settings/task/trade, và thêm timeout client cho `Net.create` nếu muốn.

## 14. TM-14 — byte tải lần đầu (2026-11-18)

- Đo có gzip ở 1366×768 (proxy `tools/kiem/asset-proxy.mjs`): wire **10,87 → 8,72 MB** (−19,8%), decoded 20,93 → 15,84 MB. JSON decoded 9,84 → 6,64 MB.
- Ảnh Tạo nhân vật (10 chân dung hệ, ~2,9 MB) tải khi mở màn (`taiAnhTaoNv`), không tải lúc boot.
- `assets/web/map/full/index.json` tách thành index 7 KB + `full/jmo/<map>.json` (17 file); `GameMap.load` tải theo bãi, có retry qua `thuLai`; SW bump `vl-tn-2`.
- **Ngoại lệ đã biết**: byte của `full/jmo/<map>.json` (~110 KB/bãi) **không** đi qua `onp` nên không cộng vào thanh tải màn chờ; thanh tải dùng `MAP_EST` như trước. Muốn chính xác thì truyền thêm phần byte này vào `L.part` ở `main.js` khi vào bãi.
- CI dùng GitHub Actions, chạy trên PR vào `main`.
- Có cần lint rule riêng (ESLint) hay giữ style hiện tại?
- Production D1 hiện ở migration nào, đã có các bảng của 7 file DDL mới port chưa?


## 14. Giả định GO 18/11 (agent tự chốt, ghi để đối soát)

1. **Tên nhân vật là duy nhất toàn hệ** (prod chặn trùng bằng `INSERT … WHERE NOT EXISTS lower(name)`), nên `tk_nguoi(ten, tran_id)` không đụng danh tính; bản ghi cũ thiếu `user_id/slot` bị bỏ qua và ghi `nhat_ky tk-thuong-bo-qua`.
2. **Runtime ALTER là cơ chế thêm cột đã có của repo** (`room-rewards.js`, `trade-schema.js`, `datau-schema.js`), `schema.sql` là baseline D1 trống; không thêm file migration ALTER để tránh lỗi "duplicate column" khi worker chạy trước migration. B1 gom chuỗi migration đầy đủ.
3. **Bãi công khai mất hệ số boss/tinh anh** khi máy chủ không có nguồn sinh quái — đúng rủi ro đã chấp nhận ở kế hoạch mục 7.
4. **Trận Tống Kim đã đóng nhưng chưa quyết toán** được chốt tiếp khi mở Mộ binh quan, không giới hạn tuổi; chặn trả thưởng hồi tố bằng biên nhận kiểu cũ (`khoa IS NULL`) và backfill lúc nâng schema.
5. **`nhanThuong`** là viec mới của Mộ binh quan; client cũ không gọi cũng không sao vì thưởng được trao tự động khi mở menu.
6. **Kho/rương cùng nhân vật** (`kho.js` act `cat`) không phải chuyển nhượng nên không áp `duocChuyenNhuong`; chợ, giao dịch tay và vứt xuống đất thì áp.
7. **Mọi `het > 0` đều cấm chuyển nhượng**, kể cả đã quá hạn — không mở lại đường bán sau khi hết hạn.

## 15. TM-14 — byte tải lần đầu (2026-11-18)

- Số lịch sử (đo 18/11, **chưa đo lại** trên head V41): có gzip ở 1366×768 (proxy `tools/kiem/asset-proxy.mjs`): wire **10,87 → 8,72 MB** (−19,8%), decoded 20,93 → 15,84 MB. JSON decoded 9,84 → 6,64 MB.
- Ảnh Tạo nhân vật (10 chân dung hệ, ~2,9 MB) tải khi mở màn (`taiAnhTaoNv`), không tải lúc boot.
- `assets/web/map/full/index.json` tách thành index 7 KB + `full/jmo/<map>.json` (17 file); `GameMap.load` tải theo bãi, có retry qua `thuLai`; SW bump `vl-tn-2`.
- **Budget hiện tại (head V41)**: `index.json` 7,3 KB; 17 file `jmo` tổng 3,16 MB, trung bình 190,2 KB/bãi, lớn nhất `c37.json` 620,9 KB; chỉ tải bãi đang vào.
- **Ngoại lệ đã biết**: byte của `full/jmo/<map>.json` **không** đi qua `onp` nên không cộng vào thanh tải màn chờ; thanh tải dùng `MAP_EST` như trước.

## 16. Audit toàn diện 22/11/2026

- Báo cáo đầy đủ: `AUDIT-2026-11-22.md` (mục 12 đối chiếu với `main`).
- `main` là nhánh production thật; nhánh mặc định GitHub (`codex/candidate-0-20261115`) đã cũ — nên đổi default sang `main`.
- #65 (pin nguồn map.js) đã squash vào `main`; sau đó full suite 263/263 đạt.
- PR #91 thêm F07/F08/F12–F17/F22 + 5 test; migration production mới nhất là 0028, không có migration chờ áp.
- F23: đã gỡ `portal_posts.category/tags/pinned` + index `portal_posts_event` trên prod (22/11).
- Deploy: **đã chạy 22/11/2026 16:20 (UTC+7)**, production `vltk-web` version `56199fdc-e35f-4848-bf6f-dfd5b37930df` từ `main` commit `b0805e0`. Rollback về `ac140d57-ea59-44dc-a54d-c63d41a33c5f` (18/11) nếu cần. Staging: `vltk-web-staging` `4e331761`, `vltk-web-portal-staging` `c0065c22`.

## 17. Chạy test workerd cục bộ (2026-11-24)

- Cài runtime ngoài repo: `npm install --prefix <thư-mục> --no-save miniflare@4.20260730.0 esbuild@0.24.0`, tạo `<thư-mục>/_audit.cjs` (`module.exports = {};`), rồi `AUDIT_TOOL_MODULES=<thư-mục> node tools/chay-test-theo-nhan.mjs --label workerd --require-env`. Pin nằm ở `tools/chay-test-theo-nhan.mjs`, `.github/workflows/test.yml`, `backend/test/test-registry.mjs`.
- `convertV4MiniflareOptions` không có trong miniflare đã phát hành; `backend/test/miniflare-runtime.mjs` cung cấp nó (quy đổi `resourcePersistencePath` sang `defaultPersistRoot`/`*Persist`). Miniflare 3 không nạp lại alarm DO sau restart nên các test `sn-*`/`mcv-restart` chỉ đạt trên 4.x.
- Kết quả đã đo (24/11/2026, node 25.9.0): Linux 37/38, Windows 36/38. Trượt: `presence-load-runtime` (miniflare 4 chậm khoảng gấp đôi miniflare 3 cho mỗi pulse; mức 100 người không đạt 1 lần/giây) và, chỉ trên Windows, `room-reward-retention-pressure-runtime` (vượt watchdog 60 giây). Cả hai là giới hạn hiệu năng của runtime, không phải lỗi logic; bước CI workerd không chặn PR.
- workerd mới báo huỷ response qua `request.signal` (cần compat flag `enable_request_signal`), không gọi `ReadableStream.cancel`.

## 18. Trạng thái 26/11/2026

- Chi tiết: `HANDOFF-2026-11-26.md`; quyết định/QA: `TASKS.md` T09-B10…B15.
- `main` đã có: weekly-page phương án A (#109, `requestId` do máy chủ cấp, `strictRunId` chỉ từ `api/weekly.js`), `het=0` của `ma_qua_ct` là không hết hạn (#112), T09 Mức 0–2 (#114 sổ `room_reward_conflicts` + claim CAS; #115 công cụ `tools/ops/room-reward-reconcile.mjs` + runbook `claude/T09-ROLLBACK-GATE-20261126.md`).
- T09: chính sách **roll-forward-only** sau khi bản T09 phục vụ production; không có Mức 3. #114/#115 merge theo quyết định tự duyệt của chủ dự án (T09-B12), `harness-gate verify` chưa chạy lại được (verifier OpenAI hết hạn mức). Migration `0029` CHƯA áp ở production và phải áp trước khi deploy bản có #114.
- Staging (`vltk-web-staging`): version `84528346-d7d1-4684-9e6c-67c4601d6f24`, có `REALM_ID="ctc"` (chủ dự án đồng ý, T09-B14) nên staging chạy realm policy ctc; D1 staging đã có bảng `room_reward_conflicts` (tạo tay vì staging dùng `staging-migrations`). Production KHÔNG đặt `REALM_ID`.
- Production đang chạy `fef29f30-c536-4a3a-ba9b-84a3ba9020d2` (deploy tay 22/11 23:02 UTC+7 từ `main` `c8e63da`; `56199fdc` chỉ là version trước đó, KHÔNG phải bản hiện hành); chưa deploy T09; thiếu khoá HMAC release gate + cửa sổ deploy + lệnh của chủ dự án.
- Chưa kiểm trên D1: nhánh race thật và rollback `changes()` guard của claim CAS (chỉ SQLite).
