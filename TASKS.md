# TASKS.md — Backlog & phân công

> Trạng thái: `todo` → `in-progress` → `review` → `done` (+ `blocked` khi chờ câu hỏi).
> Mỗi task chỉ có một owner tại một thời điểm. Cập nhật file này khi bắt đầu/kết thúc.

## 0. Bối cảnh & gate

- Working tree hiện tại (`chore/team-workflow`) **không có** `package.json`, `.github/`, `tools/deploy/`; các test của candidate-4 (`uy-thac`, `ntc-onl`, `nhom-a`, `nho-phan2`, `k1-*`) chỉ tồn tại trên nhánh candidate. Mọi việc liên quan candidate-4 phải chạy trong worktree candidate-4.
- Baseline test đã biết: **70 đạt / 78 trượt** (38 test cần dữ liệu server1/Client_VLTK). Không được giảm số đạt.
- Gate trước khi deploy candidate-4: T005, T006, T007, T008 xong + `reviewer-strong` duyệt T009.
- Gate trước production: E09 do máy chủ quyết định, CI (T003), DDL 0025 nằm trong `portal/migrations` (T011), kế hoạch rollback DO, QA staging đạt.

## 1. Bảng task

| ID | Task | Owner | Reviewer | Trạng thái | Branch | Blocked by |
|---|---|---|---|---|---|---|
| T001 | `.DS_Store` vào `.gitignore` | Executor | Reviewer routine | done | `chore/team-workflow` | — |
| T002 | `package.json` tối thiểu + script test | Executor | Reviewer routine | done | `chore/team-workflow` | — |
| T003 | CI chạy test + kiểm coverage danh sách `BO` | Executor | Reviewer routine | review | `chore/t003-ci` | — |
| T004 | Task pilot (1 bug nhỏ, calibrate model) | Executor | Reviewer routine | done | `fix/t004-pilot` | — |
| T005 | Chốt trạng thái staging thật (D1 + Worker + `/ws`) | Chủ dự án (agent chỉ đọc) | Reviewer routine | done | — (ops) | — |
| T006 | Áp 0025 nếu thiếu + backup D1 | Chủ dự án (agent chỉ đọc) | Reviewer tăng cường | done (không cần) | — (ops) | — |
| T007 | Trả allowlist + dọn tài khoản `audit_ui_161111` | Executor (code) + Chủ dự án (D1) | Reviewer tăng cường | done | `chore/t007-staging-allowlist` | — |
| T008 | Baseline test candidate-4 + đăng ký test mới vào runner | Executor | Reviewer routine | done | `test/t008-baseline-c4` | — |
| T009 | Deploy staging candidate-4 + QA checklist A–G | Chủ dự án | Reviewer tăng cường | review (deploy xong, QA in-game chờ mật khẩu QA) | `codex/candidate-5-20261117` | Q4 |
| T010 | Đóng sổ nhánh + chốt UI-2 + QA UI máy thật | Executor | Reviewer routine | in-progress | `refactor/t010-branch-closeout` | Q3, Q6 |
| T011 | Port DDL 0025 sang `portal/migrations` | Executor | Reviewer tăng cường | review | `chore/t011-ddl-port` | Q11 (số thứ tự production) |
| T012 | Sửa devtool ủy thác báo 409 sai (`meta.changes=2` do trigger) | Executor | Reviewer tăng cường | review | `codex/candidate-5-20261117` | — |
| T013 | Kẹp nội lực theo tốc độ (native mana); giữ hợp đồng legacy | Executor | Reviewer tăng cường | done | `codex/candidate-5-20261117` | — |
| T014 | Chặn ủy thác bãi vượt cấp + chỉ dùng mẫu đúng bãi + chia lô/trần ngày | Executor | Reviewer tăng cường | review | `codex/candidate-5-20261117` | — |
| T015 | Bản quái chung theo vị trí máy chủ + online.c + cửa sổ 60s | Executor | Reviewer tăng cường | done (APPROVE v3) | `codex/candidate-5-20261117` | — |
| T016 | Nút "Nhận thưởng" nhiệm vụ ngày trong HUD | Executor | Reviewer tăng cường | done | `codex/candidate-5-20261117` | — |
| T017 | Tab "Công tắc" trong bảng quản trị | Executor | Reviewer tăng cường | done | `codex/candidate-5-20261117` | — |
| T018 | Bù icon thiếu từ payload deploy vào kho media cục bộ; test chỉ kiểm khi đủ media | Executor | Reviewer routine | done | `codex/candidate-5-20261117` | — |
| T019 | 10 công tắc NPC/bang + sửa khoá route thông báo hẹn/gian lận | Executor | Reviewer tăng cường | done | `codex/candidate-5-20261117` | — |
| T020 | Chặn nhịp epoch cũ trước khi ghi + presence ghi ngay khi đổi bãi/bản quái | Executor | Reviewer tăng cường | done | `codex/candidate-5-20261117` | — |
| T021 | Dọn runner: xoá 43 tên BO không có file, đăng ký 128 test pass (BO 240), ghi 50 test ngoài cờ | Executor | Reviewer routine | done | `codex/candidate-5-20261117` | — |
| T022 | Sửa lỗi mã hoá chuỗi HUD (main.js 15.005 U+FFFD / 957 dòng) | Executor | Reviewer routine | blocked | — | cần bản gốc trước chuyển mã |
| T025 | F12b: chống khoá tài khoản người khác + UPSERT nguyên tử bộ đếm đăng nhập (fail closed) | Executor | Reviewer tăng cường | review (chờ reviewer-strong) | `claude/vibrant-bohr-t0srle` | — |

## 2. Chi tiết task

### T001 — `.DS_Store` vào `.gitignore`

- **Mục tiêu**: `git status` sạch, không commit file rác macOS.
- **Phạm vi file**: `.gitignore`.
- **Không làm**: không xóa file chưa tracked ngoài `.DS_Store`.
- **Lệnh/kiểm tra**: `git status --short`; `git ls-files | grep -c DS_Store` (mong `0`).
- **Acceptance criteria**:
  - [ ] `.DS_Store` không còn xuất hiện trong `git status`.
  - [ ] Không xóa file nào khác.
- **Dependency**: không.
- **Rủi ro**: nếu `.DS_Store` đã tracked, cần `git rm --cached` trong cùng commit.

### T002 — `package.json` tối thiểu + script test

- **Mục tiêu**: chuẩn hóa lệnh test, mở đường cho CI.
- **Phạm vi file**: `package.json` (mới).
- **Không làm**: không thêm dependency runtime; không đổi `.mjs` hiện có.
- Lệnh/kiểm tra:
  - Nội dung tối thiểu `{"private":true,"type":"module","scripts":{"test":"node tools/chay-tat-ca-test.mjs","test:gate":"node tools/chay-test-ci.mjs"}}`.
  - `npm test` chạy runner và in tổng kết; `npm run test:gate` chạy runner với `KNOWN_FAIL` (4 test cần env/dữ liệu) và trả exit 0 khi không có trượt mới.
- **Acceptance criteria**:
  - [x] `npm test` chạy `node tools/chay-tat-ca-test.mjs`.
  - [x] Không phát sinh dependency mới (`package-lock.json` chỉ có root).
  - [x] `npm run test:gate` exit 0 trên nhánh tích hợp (99 đạt / 4 trượt đã biết / 52 bỏ qua).
- **Dependency**: không.
- **Rủi ro**: `"type":"module"` đổi cách Node hiểu `.js` ở root → phải chạy lại test sau khi thêm.

### T003 — CI chạy test + kiểm coverage danh sách `BO`

- **Mục tiêu**: mỗi PR tự chạy test; test mới không bị bỏ sót.
- **Phạm vi file**: `.github/workflows/test.yml` (mới), `tools/kiem-danh-sach-test.mjs` (mới).
- **Không làm**: chưa bật ESLint; không chạy nhóm cần dữ liệu ngoài trên CI.
- **Lệnh/kiểm tra**:
  - Workflow: `checkout` → `setup-node` (Node 26) → `npm test`.
  - Bước phụ: so `ls backend/test/*.mjs` với mảng `BO` trong `tools/chay-tat-ca-test.mjs`, fail nếu có file chưa đăng ký.
  - Ngưỡng: fail nếu có test trượt ngoài `KNOWN_FAIL` (`thuoc-giai-doc,so-nhap-skill,nhapphai,drop-catalog`), không dùng số đạt tuyệt đối vì mỗi nhánh có bộ test khác nhau.
- **Acceptance criteria**:
  - [ ] CI xanh trên PR mẫu.
  - [ ] Cố tình làm hỏng 1 test → CI đỏ.
  - [ ] Thêm 1 test mới không vào `BO` → CI đỏ.
- **Dependency**: T002, T008.
- **Rủi ro**: test phụ thuộc đường dẫn `/Volumes/...` sẽ fail trên runner Linux → phải rà trước khi bật required check.

### T004 — Task pilot

- **Mục tiêu**: calibrate thời gian/chi phí model trên một bug nhỏ thật.
- **Phạm vi file**: tùy bug chọn, tối đa 3 file.
- **Không làm**: không chọn bug thuộc economy/payment/permission.
- **Acceptance criteria**:
  - [ ] Test liên quan pass, reviewer routine approve.
  - [ ] Ghi lại thời gian/thử lại vào `CONTEXT.md`.
- **Dependency**: không.
- **Rủi ro**: chọn bug quá mơ hồ sẽ làm sai lệch số đo.

### T005 — Chốt trạng thái staging thật (chỉ đọc)

- **Mục tiêu**: thay các con số trong doc bằng dữ liệu thật trước khi deploy.
- **Phạm vi file**: không sửa code; ghi kết quả vào `CONTEXT.md`.
- **Không làm**: không chạy migration, không deploy, không sửa D1.
- **Lệnh/kiểm tra** (chưa cài wrangler → dùng `npx`):
  - `npx wrangler d1 execute DB --remote --config backend/wrangler.staging.toml --command "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('lich_hd','minh_chu','nhat_chia_se','tk_score_writes','tu_lam')"`
  - `npx wrangler d1 execute DB --remote --config backend/wrangler.staging.toml --command "SELECT COUNT(*) FROM users"`
  - `npx wrangler deployments list --config backend/wrangler.staging.toml`
  - `curl --http1.1 -i https://staging.vltk.us/ws` → mong `401`, không được `426`.
- **Acceptance criteria**:
  - [ ] Có bảng: 5 bảng có/không, số user, Worker version, mã HTTP `/ws`.
  - [ ] Ghi vào `CONTEXT.md` mục "Snapshot staging".
- **Dependency**: Q1.
- **Rủi ro**: `d1 migrations list` có thể báo `0024` dù bảng đã có (0025 nằm ngoài `portal/migrations`) → phải tin `sqlite_master`, không tin migrations list.

### T006 — Áp 0025 nếu thiếu + backup D1

- **Mục tiêu**: candidate-4 có đủ 5 bảng (`lich_hd`, `minh_chu`, `nhat_chia_se`, `tk_score_writes`, `tu_lam`).
- **Phạm vi file**: không sửa code; chỉ chạy DDL đã có.
- **Không làm**: không sửa/xóa bảng hay dữ liệu cũ.
- **Lệnh/kiểm tra**:
  - `npx wrangler d1 export DB --remote --config backend/wrangler.staging.toml --output staging-backup-20261117.sql`
  - `npx wrangler d1 execute DB --remote --config backend/wrangler.staging.toml --file backend/staging-migrations/0025_missing_tables.sql`
  - Chạy lại câu `sqlite_master` của T005.
- **Acceptance criteria**:
  - [ ] Đủ 5 bảng, số user không đổi.
  - [ ] Có file backup trước khi áp.
  - [ ] Ghi người chạy + thời điểm vào `CONTEXT.md`.
- **Dependency**: T005, Q1.
- **Rủi ro**: `--file` chạy nhiều câu, lỗi giữa đường không tự rollback → khôi phục từ backup; script chỉ dùng `CREATE TABLE IF NOT EXISTS` nên chạy lại an toàn.

### T007 — Trả allowlist + dọn tài khoản `audit_ui_161111`

- **Mục tiêu**: deploy không ghi đè biến chỉnh tay; staging hết tài khoản audit.
- **Phạm vi file**: `backend/wrangler.staging.toml` (dòng `STAGING_ALLOWED_ACCOUNTS`), script deploy (đảm bảo `--var`).
- **Không làm**: không đụng `wrangler.toml` production.
- **Lệnh/kiểm tra**:
  - Bỏ `audit_ui_161111` khỏi `STAGING_ALLOWED_ACCOUNTS`; trả `STAGING_COMBAT_QA_ACCOUNT` về giá trị trước phiên audit.
  - Kiểm script deploy truyền `--var STAGING_ALLOWED_ACCOUNTS:<giá trị cũ>`.
  - D1: `SELECT id,user FROM users WHERE user='audit_ui_161111'` → `DELETE` tài khoản, nhân vật `KiemThuUI`, dữ liệu liên quan.
- **Acceptance criteria**:
  - [ ] Allowlist chỉ còn tài khoản chủ dự án xác nhận.
  - [ ] Không còn row `audit_ui_161111` / `KiemThuUI`.
  - [ ] Deploy lại không làm đổi giá trị allowlist.
- **Dependency**: T005 (biết giá trị cũ), Q2.
- **Rủi ro**: thao tác permission + xóa D1 không hoàn tác → `reviewer-strong`, luôn `SELECT` trước `DELETE`.

### T008 — Baseline test candidate-4 + đăng ký test mới

- **Mục tiêu**: chứng minh không thoái bộ so với baseline 70 đạt.
- **Phạm vi file**: `tools/chay-tat-ca-test.mjs` (mảng `BO`), ghi chú nhóm cần env.
- **Không làm**: không sửa logic test để "cho pass"; không xóa test đang fail.
- **Lệnh/kiểm tra** (trong worktree candidate-4):
  - `node tools/chay-tat-ca-test.mjs` → ghi "N đạt / M trượt" + danh sách trượt.
  - `node --import ./backend/test/register.mjs backend/test/uy-thac.mjs` (lặp cho `uy-thac-nhip`, `ntc-onl`, `nhom-a`, `nho-phan2`, `k1-vat-dung`, `k1-phan2`).
  - Đối chiếu `ls backend/test/*.mjs` với `BO`, thêm test candidate-4 còn thiếu.
  - Tách nhóm cần env (`nho-phan2-runtime`, `travel-authority-runtime`, cần `AUDIT_TOOL_MODULES`) thành chú thích/danh sách riêng.
- **Acceptance criteria**:
  - [ ] Số đạt ≥ 70, không test nào trượt vì lý do mới.
  - [ ] Test mới của candidate-4 có trong `BO`.
  - [ ] Danh sách test cần env được ghi rõ.
- **Dependency**: không.
- **Rủi ro**: ~200 test chạy tuần tự khá lâu → chạy nền; `smoke`/`phong` lệch baseline chỉ chấp nhận khi cố ý.

### T009 — Deploy staging candidate-4 + QA checklist A–G

- **Mục tiêu**: candidate-4 lên staging và được xác nhận từng tính năng.
- **Phạm vi file**: `claude/candidate-4-status-20261117.md` (mới, ghi QA).
- **Không làm**: không deploy production; không tự ý bật công tắc `uy-thac` ngoài lúc QA.
- **Lệnh/kiểm tra** (worktree candidate-4):
  - `bash tools/deploy/staging-candidate-4.sh`
  - Bật `uy-thac` trong quản trị → QA mục D → tắt lại.
  - QA theo `docs/FINAL-INTEGRATION-20261114/DEPLOY-STAGING-CANDIDATE-4.md`.
- **Acceptance criteria**:
  - [ ] T005–T008 xong trước khi chạy.
  - [ ] A–G có PASS/FAIL + log hoặc ảnh chứng cứ.
  - [ ] `uy-thac` trở về TẮT sau QA.
  - [ ] Kế hoạch rollback bằng văn bản (deploy lại commit candidate-2).
- **Dependency**: T005, T006, T007, T008; reviewer-strong approve.
- **Rủi ro**: ủy thác/BCH/ntc/tăng ích chạm economy + Durable Object `PHONG` → mọi lỗi phải ghi vào file ngay, không để trong chat.

### T010 — Đóng sổ nhánh + chốt UI-2 + QA UI máy thật

- **Mục tiêu**: hết nhánh lơ lửng, hết quyết định UI bỏ ngỏ.
- **Phạm vi file**: `CONTEXT.md`, có thể `src/game/dienthoai.js`, `game.css` (chỉ khi chốt khác code hiện tại).
- **Không làm**: không merge `fix/tui-phu` nguyên nhánh; không merge lại `ui/*` nếu đã nằm trong C4.
- **Lệnh/kiểm tra**:
  - `git merge-base --is-ancestor <sha> origin/codex/candidate-4-20261117` cho `3535322`, `7813b25`, `9b42a7c`, `e8e9e38` (local và remote đang lệch SHA).
  - `git diff --stat codex/candidate-4-20261117...fix/tui-phu-20261117`
  - `git log --oneline codex/candidate-4-20261117..fix/tui-phu-20261117`
  - QA thiết bị: iPhone Safari + Android Chrome, kéo cần, pinch, double-tap, HUD 1,5×/2×, viewport 375/390/412/768.
- **Acceptance criteria**:
  - [ ] Có bảng "nhánh → SHA thực tế trong C4 / chưa" trong `CONTEXT.md`.
  - [ ] UI-2 chốt bằng văn bản (giữ khóa chụm, tối đa 115%).
  - [ ] Delta của `tui-phu` (nếu có) nằm trong commit riêng từ C4; không còn delta thì `archive/fix-tui-phu-20261117`.
  - [ ] `idle/phase-0` giữ riêng; 8 `archive/*` không merge.
- **Dependency**: T009, Q3 (UI-2), Q6 (xoay ngang).
- **Rủi ro**: bỏ nhầm fix chỉ có ở `tui-phu`.

### T011 — Port DDL 0025 sang `portal/migrations`

- **Mục tiêu**: production tự áp được 5 bảng, không phụ thuộc script thủ công.
- **Phạm vi file**: `portal/migrations/0025_*.sql` (mới).
- **Không làm**: không sửa nội dung DDL ngoài việc thêm file vào đúng thư mục; không đổi `wrangler.toml` production.
- **Lệnh/kiểm tra**: so nội dung với `backend/staging-migrations/0025_missing_tables.sql`; `npx wrangler d1 migrations list --remote` trên staging thấy `0025`.
- **Acceptance criteria**:
  - [ ] File mới giữ nguyên `CREATE TABLE IF NOT EXISTS` + index.
  - [ ] `d1 migrations list` báo `0025` đã áp trên staging.
- **Dependency**: Q1 (xác nhận staging đã áp).
- **Rủi ro**: nếu staging đã áp bằng `--file`, migrations list coi như chưa áp → cần chủ dự án chốt cách đánh dấu để tránh áp trùng.

## 3. Câu hỏi mở (blocker)

| ID | Câu hỏi | Chặn task |
|---|---|---|
| ~~Q1~~ | ~~Staging đã áp 0025 chưa?~~ **Đã trả lời 17/11 bằng dữ liệu thật**: `d1_migrations` có `0025_missing_tables.sql`, đủ 5 bảng. | — |
| Q2 | Allowlist cuối cùng giữ `qa219220_n14` + `finalqa_20261114` (đã bỏ `audit_ui_161111` trong code)? Đồng ý xoá user id 22 + nhân vật `KiemThuUI` khỏi D1 staging? | T007 (phần D1), T009 |
| Q3 | UI-2: chốt giữ khóa chụm 2 ngón, tối đa 115%? | T010 |
| Q4 | `uy-thac`: giữ TẮT sau QA hay bật production? Ai duyệt? | T009 |
| Q5 | `fix/tui-phu` đồng ý lưu trữ (đã xác minh C4 có cả 2 tính năng + test pass)? | T010 |
| Q6 | Điện thoại nằm ngang: chặn vĩnh viễn hay mở lại? | T010 |
| Q7 | Chấp nhận tên "Túi hồi tân thủ" + icon Thần Hành Phù tạm? | T009 |
| Q8 | Soát bảng vũ khí theo phái `backend/src/tan-thu.js` (`THEO_PHAI`)? | backlog |
| Q9 | Chọn kiểu áo Phi Phong từ danh sách ảnh (kho ảnh ngoài repo)? | backlog |
| Q10 | Duyệt thiết kế PvE server-authoritative + CI GitHub Actions? | backlog, T003 |
| Q11 | Production: 7 file DDL vừa port sang `portal/migrations` (0020–0026) có trùng với bảng đã tạo tay trên prod D1 không? Có cần chạy `d1 migrations list` trên prod trước khi merge? | T011, T009 |
| Q12 | Hồi máu/nội lực: chốt server là nguồn duy nhất — có chấp nhận bỏ phần cộng ở client (cảm giác hồi chậm hơn) và client chỉ hiển thị số server gửi? | T013 |
| Q13 | Ủy thác bãi vượt cấp + tăng ích tổ đội tin `s.c`: có chặn cứng theo bãi/cấp và theo trạng thái server (có thể giảm tốc độ cày của người chơi)? | T014, T015 |
| Q14 | Nhiệm vụ ngày hiện đếm kill nhưng không có chỗ nhận thưởng, và bảng công tắc không có UI quản trị: mở cả hai trong lô này hay chỉ mở UI công tắc trước? | T016, T017, T019 |
| Q15 | 492 icon trang bị + 58 icon Kỳ Trân Các thiếu file: lấy từ kho media ngoài git hay chấp nhận hiện icon trắng? | T018 |

## 3b. Nhật ký thực thi 2026-11-17 (agent, có bằng chứng)

Worktree: `../vltk-us-c4` @ `origin/codex/candidate-4-20261117` (2ef9f5b).

- T005: `d1_migrations` staging có `0025_missing_tables.sql`; 5 bảng `lich_hd, minh_chu, nhat_chia_se, tk_score_writes, tu_lam` đều tồn tại (`bang_co=5`); `users` = 22 tài khoản; `audit_ui_161111` = user id 22 vẫn còn; Worker mới nhất `33b41be6` (16/11 05:42Z, message "Candidate 854e429"); `/ws` trả `426` khi thiếu header Upgrade, `401` khi gửi đủ header (đúng hành vi).
- T006: không cần chạy — 0025 đã áp.
- T008: 7 test candidate-4 PASS (`uy-thac`, `uy-thac-nhip`, `ntc-onl`, `nhom-a`, `nho-phan2`, `k1-vat-dung`, `k1-phan2`). Runner cũ có 43 tên test không tồn tại + 2 so baseline `phong`/`smoke` trỏ file không tồn tại. Sau khi sửa (nhánh tổng `codex/candidate-5-20261117`): **109 đạt / 1 trượt / 45 bỏ qua**, exit 0 với `KNOWN_FAIL=drop-catalog`. 1 trượt còn lại (`drop-catalog`: "ms:12: thiếu icon") là thiếu media ngoài repo.
- T004: pilot fix `src/game/net.js` — bọc `addEventListener("pagehide", ...)` bằng `typeof addEventListener === "function"`; 3 test `thuoc-giai-doc`, `so-nhap-skill`, `nhapphai` chuyển từ FAIL sang PASS. Không đổi hành vi browser.
- T010: `is-ancestor` xác nhận `3535322` (ui/ui-fixes remote), `7813b25` (ui/ui-fixes local), `9b42a7c` (ui/sua-hud), `e8e9e38` (ui/phong-handjet), `7e62891` (fix/nho) **đều nằm trong candidate-4**. `b89a721` (fix/tui-phu) **không** nằm trong C4; C4 đã có `src/tui-hoi.js` + `src/than-hanh.js` và test `nho-phan2` PASS → tui-phu là bản triển khai thay thế.
- T011: `portal/migrations` thiếu 7 file so với `backend/staging-migrations` (đã port sang 0020–0026); cả 7 chạy được và idempotent trên SQLite in-memory.
- T010 (bảng bằng chứng `git merge-base --is-ancestor <sha> origin/codex/candidate-4-20261117`):

| Nhánh | SHA | Trong candidate-4 |
|---|---|---|
| `ui/ui-fixes-20261116` (remote) | `3535322` | có |
| `ui/ui-fixes-20261116` (local) | `7813b25` | có |
| `ui/sua-hud-20261116` | `9b42a7c` | có |
| `ui/phong-handjet-20261116` | `e8e9e38` | có |
| `fix/nho-20261116` | `7e62891` | có |
| `fix/tui-phu-20261117` | `b89a721` | **không** |

Kết luận T010: báo cáo handoff sai ở chỗ "các nhánh UI chưa nằm trong candidate nào". `fix/tui-phu` là bản triển khai thay thế (C4 có `src/tui-hoi.js`, `src/than-hanh.js`, test `nho-phan2` PASS) → đề nghị archive, không cherry-pick.
- T009 (deploy staging, chạy hộ chủ dự án): version mới `f3d096b0` (deployment 2026-11-17T01:07:35Z), source SHA `0c881ac`; media 25662 file có sẵn + 23 file mới; `d1-pending` = 0 migration; config dùng `STAGING_ALLOWED_ACCOUNTS="qa219220_n14,finalqa_20261114"`; edge checks 200/401/426/401/403 đúng; `/` `/play/` `/tin-tuc/` `/dang-nhap/` 200; `main.js` có đủ chuỗi tính năng mới. Báo cáo chi tiết: `claude/candidate-5-status-20261117.md`.
- T007 phần D1 (chạy hộ chủ dự án): đã xoá user id 22 `audit_ui_161111` + nhân vật; `users` 22 → 21; `SELECT COUNT(*) ... audit = 0`; `cau_hinh.khoa='cong_tac'` không có dòng → `uy-thac` TẮT.
- Còn chờ: checklist A–G mục 1–13 cần phiên đăng nhập nhân vật (mật khẩu QA chỉ ở private file ngoài repo).
- Lô 1 (Q&A 17/11, chủ dự án chốt): commit `780a3da` + `fd50d21` — `capQuaCao` chặn bãi vượt cấp (ngưỡng 20 như `nhip`), bỏ fallback tốc độ chéo bãi, chia lô 2.000 kill/lượt + trần 4.000 kill/ngày, kinh tế 30 %/2h/6h/BCH +4h, Thần Hành Phù mở 341/342, `minLevel` 341/342 = 75. Test mới `uy-thac-an-toan` (6 bất biến). Gate: **111 đạt / 1 trượt (drop-catalog) / 45 bỏ qua**, exit 0.
- Lô 1 sau review: `43f8770` giữ phần dư chia lô ở `ut.du` (nhịp không ghi đè), dư < 90 s không bỏ, `thieuBch` theo ngân sách giờ; `8880472` chốt xong thì hạ `ut.dang`. Deploy staging version `5a6e3a64`.
- QA Lô 1 trên Worker thật (tài khoản QA, bật/tắt công tắc qua API): bãi vượt cấp `quaCap=1` không trừ giờ; bãi chưa đo `khongDo=1`; chia lô 1.999 + 1.999 kill qua hai nhịp; tắt công tắc OK.
- T015 (audit reviewer-strong): `a9ae79a` — bản quái chung do máy chủ ghi `srv.chung` lúc vào bãi (bỏ tin `s.c` mỗi nhịp), cửa sổ online 3 phút → 60 giây; test `nhom-a` thêm case cờ giữa phiên bị bỏ qua.
- T013 (hồi máu/nội lực): **chưa sửa**, xem mục phân tích dưới.
- Lô 2 (Q&A tiếp): `a9ae79a` bản quái chung ghi `srv.chung` (bị review reject); v2 `23ebb66`+`840c3f5` chuyển sang **committed state** `srv.vt.c/viTri.c` do `travel.js` ghi/xoá, thêm cột `online.c` (migration 0027), `tang-ich-doi` lọc `o.c=1`, cửa sổ 60 s. T013 kẹp nội lực **chỉ native mana** (legacy giữ hợp đồng `private-mana-api`). T016 nút nhận thưởng nhiệm vụ trong HUD + `api/nhiemvu.js` nhận `body.o`. T017 tab "Công tắc" trong `src/game/quantri.js`. T019 thêm 10 công tắc NPC/bang + sửa khoá route `quan-tri/thong-bao-hen`, `quan-tri/gian-lan`.
- QA Lô 2 trên staging (version `ac7b76be`, SHA `840c3f5`): 27 công tắc (có `npc-vang`, `uy-thac`), bật/tắt 200; nhận thưởng nhiệm vụ 200, EXP 8.502.998 → 13.502.998; `online.c=1` khi `viTri.c=1` sau nhịp; UI deploy có "Công tắc" và "nv:nhan".
- T020 (2 minor của reviewer): `a9a2d8e` — nhịp mang `travelEpoch` cũ bị từ chối 409 `travel-stale` trước mọi thay đổi; `ghiOnline` bỏ throttle khi zone/slot/bản quái đổi. QA staging (version `3de85b2d`): stale → 409, cờ và zone giữ nguyên; đổi bản quái → `online.c` 0→1 trong 3,5 giây. Test `nhom-a` 12 PASS.
- T018 (icon) **done**: 492/495 đường dẫn có trong payload deploy; đã copy vào `assets/web/icon/` (gitignore). `drop-catalog` PASS, gate **112 đạt / 0 trượt**. Test bỏ kiểm icon khi kho media chưa checkout (CI). KNOWN_FAIL đã bỏ.
- T021 (dọn runner): xoá 43 tên BO trỏ file không tồn tại; chạy thử 178 test chưa đăng ký, **đăng ký 128 test đang pass + 1 test ma-hoa** → BO **241**, ghost 0. Gate: **241 đạt / 0 trượt / 2 bỏ qua** (`phong`, `smoke` không có file). 50 test còn ngoài cờ ghi ở `claude/test-ngoai-cam-20261117.txt`: 27 cần `AUDIT_TOOL_MODULES` (miniflare), 5 lỗi path máy cá nhân, 18 cần dữ liệu ngoài repo.
- T022 (mã hoá) **blocked, đã kiểm nguồn**: mọi bản main.js trên đĩa đều hỏng như nhau — repo (15.005), payload `BAO CAO/tai-san-lon/payload-static-20461b7/src/game/main.js` (15.013), `main.js.damaged` (19.239); bundle `BAO CAO/tai-san-lon/repo/web-version-all.bundle` có 46 revision của file, **tất cả ~15.048 U+FFFD** (kể cả branch `main` ea220a0, chỉ có trong bundle, GitHub không có main). U+FFFD = byte gốc đã mất, không thể khôi phục ngược. Đã tạo `tools/liet-ke-ma-hoa.mjs` + `claude/ma-hoa-main-20261117.txt` (957 dòng, 298 dòng code/string) để sửa khi có bản gốc; test `ma-hoa` chặn nợ tăng.
- T022 (mã hoá) **đã sửa trên nhánh `fix/t022-ma-hoa` @ `e4dfcb8` (PR #27), chờ merge — chưa đóng trên `main`**: mọi bản `main.js` trong git đều hỏng (~15.000 U+FFFD, byte gốc đã mất — `main.js.damaged` 19.239 U+FFFD/354.493 byte, đã xoá ở GO-A9, khôi phục bằng `git show <sha>:src/game/main.js.damaged`). Cách đóng: bỏ/cắt **comment** chứa U+FFFD (660 dòng bỏ, 295 dòng cắt đuôi), giữ nguyên code (đối chiếu từng dòng sau khi bỏ comment: 9.636/9.636 dòng khớp `origin/main`). Test `ma-hoa` trên nhánh đó yêu cầu **0 U+FFFD**; trên `main` hiện vẫn cho phép comment hỏng (<= 16000) nên suite `main` vẫn xanh.
- T004 (pilot): sửa chuỗi HUD ủy thác bị hỏng mã hoá (`b�n`/`m�n` → `bán`/`món`) tại `src/game/main.js:2243`. Còn ~15.007 ký tự U+FFFD trong main.js (659 dòng comment + 299 dòng code/string) → tách thành T022.
- T015 v3 (theo review): `5ed80f9` chặn client ghi `viTri.c` qua PUT (giữ vị trí DB), xoá cờ bản quái khi rời bãi bằng nhịp; `a059e57` mọi autosave legacy đều qua `hopNhat`.
- QA staging (version `0e86bb09`, SHA `a059e57`): PUT `viTri.c=1` từ client → response không có `c`; từ bãi 19 có cờ, nhịp sang zone 53 → `srv.vt.c=0`; `online.c=1` khi mode do máy chủ ghi. Gate: **111 đạt / 1 trượt (drop-catalog) / 45 bỏ qua**. Chờ `reviewer-strong` duyệt v3 trước khi bật `uy-thac`.
- T012 (sửa 409 ủy thác): gốc là `meta.changes=2` do trigger ghi thêm dòng; sửa sang `Number(changes) < 1`, thêm test `uy-thac-dev` (mock 2 → 200, 0 → 409); deploy SHA `1529ed4` rồi gọi lại trên staging → **200**, `quai:2520, kn:509010, tien:57230`, `conGiay` 14400→10800. Gate `110 đạt / 1 trượt (drop-catalog) / 45 bỏ qua`.
- Đính chính: "hạ admin không hiệu lực" là do hai lệnh của agent chạy song song; kiểm tuần tự cho thấy thu hồi admin có hiệu lực ngay (`/api/toi` → false, `quan-tri/*` → 403).

## 4a. Quyết định chốt 17/11 (Q&A)

- T022: chưa chốt được nguồn sạch — client/payload/bundle đều hỏng byte gốc; chờ bản `main.js` trước chuyển mã hoặc cho phép viết lại theo ngữ cảnh.
- Nhánh đích: tạo **`main`** từ candidate-5 @ `3fe550a`, đã push (GitHub trước đó không có `main`).
- Production D1: chỉ được preflight read-only; kết quả ở `claude/prod-preflight-20261117.md`.
- `uy-thac`: **đã bật trên staging** (`cau_hinh.cong_tac = {"uy-thac":true}`), giữ TẮT ở production đến khi chủ dự án bật.
- 50 test ngoài cờ: thêm job CI `runtime-optional` (continue-on-error) chạy 27 test cần `AUDIT_TOOL_MODULES`.

## 4. Thứ tự thi hành

1. T001, T002 (rẻ, mở đường CI) — song song với T005.
2. T005 → T006 → T007 → T008.
3. Reviewer tăng cường duyệt T009 → chủ dự án deploy + QA.
4. T010 (đóng sổ nhánh, UI máy thật) → báo cáo Nhóm C (chỉ kiểm Tống Kim/Phong Hỏa/Viêm Đế/Vượt Ải/quái chung/bùa đồng đội/lịch GM + các tin WS) là task tiếp theo sau T010.
5. T003 (CI) sau T008; T011 sau Q1; T004 chạy bất kỳ lúc nào.
6. Idle (`idle/phase-0`) chỉ bắt đầu sau khi ủy thác được QA xác nhận trong T009.

## 4b. Runbook production — D1 migrations 0020–0027

> Chỉ chạy trên **production D1** khi chủ dự án duyệt. Thứ tự dưới đây suy ra từ phụ thuộc bảng. **Không phải mọi DDL đều idempotent:** `0002`/`0005` là `ALTER TABLE … ADD COLUMN`; `0016`–`0019` và `0028` có `CREATE TABLE/INDEX/TRIGGER` (0019 còn `DROP TABLE` + `RENAME`); `0027` là `ALTER TABLE online ADD COLUMN c`. Vì vậy chỉ chạy mỗi file **một lần** theo ledger, không chạy lại file đã áp dụng (preflight 0 cho thấy ledger đang lệch).

**0. KẾT QUẢ PREFLIGHT 17/11 (đọc thật trên prod `vltk-web`): ledger lệch — xem `claude/prod-preflight-20261117.md`. Tóm tắt: 20 file bị coi là “chờ” (0007, 0009–0027); `d1_migrations` chứa tên lạ `0014_cms_revisions.sql`; thiếu 5 bảng + 1 trigger + 4 index; `online` chưa có cột `c`; `ruong_tb`/`phu_quy`/`phong_hoa` không có nhóm trùng. ⇒ KHÔNG chạy `d1 migrations apply`; áp từng file `--file` rồi `INSERT OR IGNORE` vào `d1_migrations`.**

**0b. Chốt trước khi chạy**

- Nhánh đích: repo **không có `main`**; GitHub default là `codex/candidate-0-20261115`. Cần chủ dự án chốt nhánh merge (đề xuất: tạo `main` từ candidate-5 sau review, rồi PR từ candidate-5).
- Sao lưu: `npx wrangler d1 export <DB_prod> --remote --config backend/wrangler.toml --output prod-before-0020.sql` + ghi sha256.
- Preflight trùng dữ liệu (dừng nếu có kết quả > 0):
  `SELECT user_id,slot,ngay,ma,COUNT(*) c FROM ruong_tb GROUP BY 1,2,3,4 HAVING c>1;`
  `SELECT user_id,slot,COUNT(*) c FROM phu_quy GROUP BY 1,2 HAVING c>1;`
  `SELECT user_id,slot,ngay,COUNT(*) c FROM phong_hoa GROUP BY 1,2,3 HAVING c>1;`
- Kiểm migration hiện tại: `npx wrangler d1 migrations list <DB_prod> --remote --config backend/wrangler.toml`.

**1. Thứ tự áp (bắt buộc)**

| Bước | File | Ghi chú |
|---|---|---|
| 1 | `0020_ground_items.sql` | bảng `ground_items` + 2 index |
| 2 | `0021_chest_atomic.sql` | `ruong_tb` + UNIQUE `chest_once` (cần preflight trùng) |
| 3 | `0022_room_rewards.sql` | `room_rewards`, `room_reward_quarantine` |
| 4 | `0023_activity_atomic.sql` | `phu_quy`, `viem_de` (UNIQUE `phu_quy_owner` cần preflight) |
| 5 | `0024_phong_hoa_vuot_ai.sql` | `phong_hoa` (UNIQUE theo user/slot/ngay) |
| 6 | `0025_pve_actor_state.sql` | `pve_visits` + **trigger trên `characters`** |
| 7 | `0026_missing_tables.sql` | `lich_hd`, `minh_chu`, `nhat_chia_se`, `tk_score_writes`, `tu_lam` (FK `users`) |
| 8 | `0027_online_mode.sql` | `ALTER TABLE online ADD COLUMN c` — chỉ chạy nếu `PRAGMA table_info(online)` chưa có `c` |

Lệnh mẫu từng bước:
`npx wrangler d1 execute <DB_prod> --remote --config backend/wrangler.toml --file portal/migrations/0020_ground_items.sql`

**2. Kiểm sau khi áp**

- `SELECT name FROM sqlite_master WHERE type IN ('table','trigger') AND name IN (...)` đủ 10 bảng + `pve_character_visit` + `characters_ver`.
- `PRAGMA table_info(online)` có cột `c`.
- `npx wrangler d1 migrations list` không còn pending.
- Deploy Worker mới **sau** khi DDL xong (code đọc `online.c`).

**3. Rollback**

- DDL thuần thêm bảng/cột: rollback = deploy lại Worker cũ, **giữ** bảng mới (không mất dữ liệu), không cần drop.
- Không rollback mù DO/receipts; `PveWorld` migration v2 chặn quay về bản 14/11.
- Nếu `0021/0023/0024` fail vì dữ liệu trùng: **không xoá lịch sử**; đối soát thủ công rồi chạy lại.
- `0027` đã có cột thì bỏ qua (ALTER sẽ lỗi `duplicate column`).

**4. Khác biệt số thứ tự**

- `backend/staging-migrations/` có lịch sử riêng (0020–0027) đánh số khác `portal/migrations/` (0001–0027). **Không** copy số từ staging sang portal; portal đã có 0001–0019 của production.

### T023 — UI V5 theo `uinew.pen`

- **Mục tiêu**: áp thiết kế V5 vào web client, UI-only, có feature flag và rollback.
- **Phạm vi file**: `src/game/ui-v5.css`, `uiwin.js`, `windows.js`, `hud.js`, `dienthoai.js`, `trothu.js`, `main.js`, `fonts.css`, `index.html`, `game.html`, `backend/test/ui-v5-*.mjs`, `tools/chay-tat-ca-test.mjs`.
- **Không làm**: backend, economy, handler/API, `wrangler.toml`, Durable Object.
- **Lệnh/kiểm tra**: `node tools/chay-tat-ca-test.mjs`; `?ui=v5` + `?ui=v4` trên 1366×900, 1280×800, 390×844; ảnh `docs/qa/ui-v5/`.
- **Acceptance criteria**:
  - [x] Flag mặc định tắt; `?ui=v4` giữ nguyên bảng cửa sổ và CSS cũ.
  - [x] 42/42 cửa sổ có `data-w5` + `PC_WINDOWS_V5`; S01/S02 cho túi/giao dịch.
  - [x] Auto 7 tab, key `hero.auto` giữ nguyên.
  - [x] Entry E01–E07 restyle, giữ `Net.login`/`Net.create`, chặn gửi trùng.
  - [x] Test `ui-v5-*` (10 file) pass; reviewer routine + reviewer-strong approve.
  - [ ] Bật mặc định production + runtime matrix trên server thật (ngoài đợt này).
- **Dependency**: không.
- **Rủi ro**: font serif ở nhãn nhỏ; asset quyền (đã xác minh); mobile thật chưa chụp runtime.
- **Owner**: executor.
- **Reviewer**: reviewer routine + reviewer-strong (entry/trade) — đã APPROVE tại `7d138fd`.
- **Branch**: `feat/ui-v5`.

### T024 — Khắc phục thẩm mỹ UI V5 (Q&A đã chốt)

- **Mục tiêu**: xử lý backlog thẩm mỹ theo `docs/PLAN-UI-V5-AESTHETICS-REMEDIATION.md`, cổng tối thiểu trước khi bật mặc định.
- **Quyết định đã chốt**: Q2 list-view trade 44px; Q3 ≤3 vai vàng/vùng (mỗi vai 1); Q4 staging-only webp map 37/53/380, 225 theo nhu cầu; Q8 sans cho <14px; Q10 cổng tối thiểu A0+A2+A4+A5-hotfix+A6+A7.
- **Đã xong**: A1 token (`ffa9a9a`), A2 clamp + `#snh` (`b123d87`), A4 bàn phím 186×239 (`051dfce`), A6/A7 vàng + sans (`051dfce`), A0 harness `tools/ui-v5-matrix.mjs` + metrics.
- **Đã xong thêm**: A5 list-view trade 44px (shenron, 2 reviewer APPROVE), A0 harness `tools/ui-v5-matrix.mjs`, A7 sans cho chữ ≤13px, xoay mật khẩu QA (không còn trong code).
- **Đã xong**: A3 map webp staging-only 37/53/380/225 (`tools/ui-v5-map-build.mjs`), A8 metrics sạch 3 view (minFont 12, overlap/offscreen 0, serifSmall 0), A9 bật mặc định; QA char chạy zone 225 với map deploy.
- **Review**: reviewer-strong APPROVE A5; reviewer routine **APPROVE cuối** (`50e7a79`) — boxes task/boss không giao, map deploy tự động, test 111/4 nền. Không còn blocker.
- **Tồn tại nhỏ (không chặn)**: đo thêm giao khung nền `.dt-v5nv`/`#btg` ở mobile; mỗi lần deploy phải rebuild map staging (index revert HEAD).
- **Kiểm tra**: `node tools/chay-tat-ca-test.mjs`; `node tools/ui-v5-matrix.mjs` (staging).
- **Reviewer**: reviewer routine + reviewer-strong (A5 trade).
- **Branch**: `feat/ui-v5`.

### T025 — F12b: khoá tài khoản người khác + race bộ đếm đăng nhập

- **Nguồn**: review bảo mật 22/11/2026 (mức trung bình) cho `b0805e0` (F12).
- **Phạm vi file**: `backend/src/api/taikhoan.js`, `backend/test/audit-regressions.mjs`.
- **Thay đổi**:
  - Mỗi lượt thử giữ chỗ bằng `INSERT ... ON CONFLICT DO UPDATE SET count=count+1 RETURNING count` cho `loginfail:<tên>:<IP16>:<window>` rồi `loginfail-user:<tên>:<window>` **trước** khi so mật khẩu; vượt trần → 429.
  - Ghi bộ đếm lỗi → 503 + `console.error` (fail closed), không nuốt lỗi.
  - Đăng nhập đúng: xoá bộ đếm (tên, IP), trả lại 1 lượt ở bộ đếm theo tên, ghi `loginok:<tên>:<IP16>` (TTL `LOGIN_OK_TTL`, mặc định 7 ngày).
  - Chỉ vượt trần theo tên: (tên, IP) có `loginok` còn hạn vẫn được so mật khẩu; vẫn chịu trần theo (tên, IP). IP lạ vẫn 429.
  - Giữ "Sai tên hoặc mật khẩu" và luôn băm khi tài khoản không tồn tại.
- **Acceptance criteria**:
  - [x] 5 IP × 10 lần sai → chủ ở IP từng thành công 200; IP lạ 429.
  - [x] 20 request sai song song cùng IP → ≤ LOGIN_FAIL_MAX lượt 401.
  - [x] Lỗi ghi bộ đếm → 503.
  - [x] `node tools/chay-tat-ca-test.mjs`: 263 đạt, 0 trượt.
  - [ ] `reviewer-strong` duyệt trước merge (task chạm auth).

## 5. Mẫu task mới

```md
### Txxx — <tên task>

- **Mục tiêu**:
- **Phạm vi file**:
- **Không làm**:
- **Lệnh/kiểm tra**:
- **Acceptance criteria**:
  - [ ]
- **Dependency**:
- **Rủi ro**:
- **Owner**:
- **Reviewer**:
- **Branch**:
```

## 6. Quy tắc cập nhật

- Bắt đầu task: đổi trạng thái `todo` → `in-progress`, ghi branch.
- Chờ câu hỏi/Q&A: đổi sang `blocked`, ghi mã Q.
- Gửi review: đổi `in-progress` → `review`.
- Merge xong: `review` → `done`, ghi commit/PR.
- Task nhạy cảm (economy/payment/permission/auth/Durable Object): ghi rõ reviewer tăng cường.


---

# TASKS — chiến dịch GO 18/11/2026

Nhật ký tiến độ đầy đủ: `claude/GO-TIEN-DO-20261118.md` (nhánh `go/base-20261118`).
Kế hoạch: `claude/ke-hoach-go-20261118.md`. Báo cáo review: `claude/bao-cao-review-code-20261118.md`.

## Nhóm A — vá lỗi đã xác nhận

| ID | Việc | Nhánh |
|---|---|---|
| GO-A1 | R1 Tống Kim: quyền kết trận, điểm từ `tk_tran`, thưởng một lần theo uid/slot, hàng chờ nhận | `fix/r1-tongkim-ket-tran` |
| GO-A2 | R2 `/api/nhip` chỉ nhận loại quái máy chủ biết | `fix/r2-nhip-loai-quai` |
| GO-A3 | R3 chợ/giao dịch/vứt đất chặn món cấm chuyển nhượng (`het`/`kbh`) | `fix/r3-cho-mon-cam` |
| GO-A4 | R4 thưởng boss thế giới theo uid+slot (cherry-pick `4e570f6`) | `fix/r4-boss-thuong-uid` |
| GO-A5 | R5 realm: chỉ hồi sinh ở bãi thành, chặn giả zone/đổi bãi khi chết | `fix/r5-realm-hoi-sinh` |
| GO-A6 | R7 script deploy giữ `d1-before.sql`, chỉ dọn `deploy-src` | `fix/r7-deploy-giu-backup` |
| GO-A7 | R8 portal suite vào CI/gate, sửa test HUD base | `ci/r8-portal-suite` |
| GO-A8 | R9 `datCongTac` ghi có CAS, khoá hỏng từ chối ghi | `fix/r9-congtac-cas` |
| GO-A9 | R10/R11/R12 dọn repo + tài liệu, chép kế hoạch/báo cáo | `chore/r10-r11-r12-don-dep` |
| GO-A10 | B5 thanh boss thế giới chặn NaN/undefined | `fix/b5-boss-tg-guard` |
| GO-A11 | T022 mã hoá `main.js` | `fix/t022-ma-hoa` |

## Nhóm B

| ID | Việc | Nhánh |
|---|---|---|
| GO-B1 | R6 baseline lược đồ D1 + test D1 trống → migrate → smoke | `chore/r6-schema-baseline` |
| GO-B2 | Lưới an toàn: công tắc từ xa UI V5, `tat-nhanh.sh`, `canary.mjs` | `chore/luoi-an-toan` |

## Nhóm C

GO-C1 (mới): DO Tống Kim — đánh NPC Nguyên Soái không kiểm phe/tầm đánh/replay (`backend/src/phong/tongkim.js:217-283`), mức major.

## Nhóm D

| ID | Việc | Nhánh |
|---|---|---|
| GO-D-b | Tân Thủ Đan / Thần Hành Phù | `feat/tan-thu-dan-than-hanh-phu` |
| GO-D-c | UI V5 mặc định + matrix trình duyệt | `feat/ui-v5-main` |

## Nhóm E — lưu trữ nhánh (tag `archive/*`, không xoá)

`feat/economy-port-20261118`, `integrate/portal-c5`, `feat/prod-readiness-20261118`, `fix/prod-live-parity-20261118`, `hotfix/prod-do-shim-20261118`.

## Nhóm F

GO-F: script đối soát D1 prod chỉ `SELECT` + báo cáo `review-scratch/doi-soat-prod-20261118.md`.

## S01 follow-up — golden trace mở rộng

- Trace hiện phủ: đăng ký/tạo nhân vật, nhịp thường + lặp, đổi bãi, thư, điểm danh, công tắc bật/tắt, chết/phạt EXP.
- Chưa phủ trong cùng trace: trade, boss/thuyền, claim/presence, revive, throttling/429, nhịp "old"/đổi epoch, receipt/checkpoint của PVE/room reward.
- `datetime('now')` của SQLite vẫn theo đồng hồ thật nhưng được chuẩn hóa `<time>`; mở rộng sang presence cần cố định hàm SQL này trước.

## S04 follow-up — client behavior traces

- Trace hiện phủ: boot/login order, Hotkeys desktop, cửa sổ trans:0 tạo/hover/click/kéo, TravelQueue prepare/timeout/replay/reconnect/đổi epoch/đổi nhân vật, reviveAck order, minimap/mobile source contract, offline no-remote.
- Chưa phủ thành hành vi DOM thật: touch mobile (`chamgiu`/`dienthoai`), hover tooltip đầy đủ, minimap canvas render, WS reconnect thật, ảnh offline. Các mục này cần browser harness S03/R34.

## S03 follow-up — asset/SW visual

- Gate node-only hiện phủ: 6 profile fixture, V5/DPR/mobile/tablet, contrast/clip/font/goldTop, manifest gate hash, 17 jmo, SW/preloader generation, 4 mutant đỏ.
- Chưa chạy Playwright/Chromium thật: ảnh V4/V5/kill switch, ảnh bãi quái/phó bản, lạnh/ấm, đổi map, ảnh offline. Cần browser harness `tools/ui-v5-matrix.mjs` + `docs/qa/ui-v5/tham-my/metrics.json` tái tạo trên môi trường có Playwright.

## Audit 22/11/2026 — PR #91 (`claude/practical-ritchie-xm83xa`)

| ID | Việc | Trạng thái |
|---|---|---|
| A-F07 | `server-offline.mjs` chỉ nghe 127.0.0.1, chặn Host/Origin lạ, bỏ CORS, chặn traversal/dotfile/save.json | done (deploy 22/11 16:20, 56199fdc) |
| A-F08 | Autosave đếm `online` (cache) thay vì quét bảng tài khoản | done (deploy 22/11 16:20, 56199fdc) |
| A-F12 | Giới hạn đăng nhập 2 tầng (tên+IP, tên), luôn băm để không lộ tài khoản | done, đã deploy 22/11; **còn nợ reviewer-strong hậu kiểm** |
| A-F13 | Chợ từ chối giá thiếu/0/âm | done, đã deploy 22/11; **còn nợ reviewer-strong hậu kiểm** |
| A-F14/F15/F17 | Lọc màu richText, `.assetsignore` file cấu hình, CSP WebSocket đúng host | done (deploy 22/11 16:20, 56199fdc; CSP kiểm `wss://vltk.us`) |
| A-F16 | `minify = true` cho 3 Worker | done (deploy 22/11, bundle 7,47 MB, start 91 ms) |
| A-T | 5 test chặn tái diễn: wrangler-config, migration-ledger, schema-coverage, cho-market, audit-regressions | done (5/5 OK local) |
| A-F22 | portal-staging `migrations_dir` trỏ chuỗi production | done (deploy 22/11, c0065c22) |
| A-F23 | Cột thừa `category/tags/pinned` + index `portal_posts_event` trên prod D1 | done (gỡ 22/11, 24 bài giữ nguyên) |
| A-F10 | Bản quyền asset | kiểm kê xong 27/11: `claude/A-F10-ASSET-KIEM-KE-20261127.md`; chờ chủ dự án gửi đánh giá pháp lý (§6 của tài liệu) |
| A-F11 | `docs/` 125.8 MB | ảnh đã chuyển ra `E:/vltk-docs-images/` (#124). **Quyết định 27/11/2026 (tự quyết): KHÔNG viết lại lịch sử git** (cần force-push, làm hỏng mọi nhánh/PR đang có, và lịch sử chính là bản sao lưu đầy đủ 185 ảnh — sha256 185/185 đã đối chiếu) nên không cần nơi sao lưu thứ hai; thư mục `E:/vltk-docs-images/` chỉ là bản làm việc. Clone nặng vẫn còn: chấp nhận. Mở lại nếu kích thước clone thành vấn đề thật (khi đó dùng `git filter-repo` có chủ dự án duyệt, sao lưu ảnh ra nơi khác trước) |
| T17 Chợ Trời (còn lại) | Tin bị ẩn khi hai lần đăng song song cùng qua kiểm ô sạp | **Quyết định 27/11/2026 (tự quyết): chấp nhận, không làm thêm UI.** Kiểm ô sạp ở `api/cho.js dinhGia` (#131) nằm ngoài lô D1 nên race hiếm; production có 0 tin (kiểm 27/11); hậu quả chỉ là một tin không hiện ở sạp (client báo "N tin không hiện hết"), tiền/đồ không mất, `thuHoi` theo id vẫn chạy ở server. Mở lại nếu ghi nhận ca thật: khi đó thêm thu hồi tin ẩn ở client hoặc đưa kiểm ô vào lô D1 |
| A-F18 | Tách module client (`main.js` 4.906 dòng, `windows.js` 2.426 dòng) | **hoãn đến sau deploy T09** (chủ dự án chốt 27/11). Số đo 27/11: 241 hàm cấp cao nhất, 88 biến `let`/`var` dùng chung; chỉ 14 hàm (76 dòng) không đụng trạng thái dùng chung → phải gom trạng thái vào đối tượng truyền tham số, tách từng cụm bằng PR nhỏ kèm smoke trình duyệt |
| A-F11 (đo 25/11; phương án 26/11: `claude/A-F11-DOCS-IMAGES-20261126.md`) | `docs/` đã nằm trong `.assetsignore` nên KHÔNG vào bundle deploy; chỉ làm nặng repo: 195 MB trên đĩa, 571 file git, trong đó 178 ảnh PNG ≈ 181 MB (`CHUAN-HOA` 127 MB, `qa` 34 MB, `AUDIT-ONLINE-20261113` 21 MB, `FINAL-INTEGRATION-20261114` 12 MB), ảnh lớn nhất ≈ 2 MB. Phương án 2 (27/11): 185 ảnh `.png`/`.webp` chuyển sang `E:/vltk-docs-images/` (kho ngoài, đối chiếu lại 185/185 sha256 theo `claude/A-F11-image-manifest-20261126.tsv` ngày 27/11 trước khi xóa khỏi cây), `.gitignore` bỏ qua `docs/**/*.png|webp`, ghi chú `claude/A-F11-IMAGES-MOVED-20261127.md`; giữ `.md`/`.json`. `npm test` sau khi xóa ảnh: 332 đạt, 0 trượt, 2 bỏ qua. Lịch sử git CHƯA viết lại (clone vẫn nặng); Git LFS / `filter-repo` (phương án 3/4) chưa làm, cần lệnh riêng. | phương án 2 xong, chờ duyệt PR |

## Rà soát 23–24/11/2026 — nhánh `chore/rasoat-20261123`

- Đã tích hợp cục bộ các sửa đợt A, Dã Tẩu (`c8e634f`), escape XSS client (`2fab416`) và chặn mặc vật phẩm hết hạn (`b797ff2`); đã vào `main` qua PR #97 (chưa deploy).
- Kiểm tra nhánh sau tích hợp: `node tools/chay-tat-ca-test.mjs` đạt 318, trượt 0, bỏ qua 2 (`phong`, `smoke`). Bản XSS chưa kiểm bằng trình duyệt thật.
- T09 room rewards: đã merge PR #104 (25/11). Review xác nhận rollback về publisher cũ có thể xóa grant trong outbox sau pin hoặc quarantine; cần thiết kế shadow bền vững và reconcile, đánh giá rollback/rolling deploy, kiểm thử Durable Object thực và hai reviewer trước khi xét tích hợp.
- Xóa tài khoản quản trị: tái hiện SQLite việc xóa nhân vật trước khi xóa user thất bại do FK `portal_account_versions`. Bản sửa đã merge PR #103 (25/11).
- Mã quà `ma_qua_ct.het=0` (26/11): đối chiếu D1 production và staging chỉ đọc: `ma_qua` có 0 dòng ở cả hai (không có dữ liệu cũ bị ảnh hưởng). Đã sửa `hetHan`: có dòng `ma_qua_ct` thì dòng đó là nguồn duy nhất (`het=0` = không hết hạn, không tính lại từ `ma_qua.ngay`); chỉ mã cũ chưa có dòng mở rộng mới tính từ ngày tạo + số ngày. Trước đây admin bỏ hạn (`het=0`) rồi tắt/mở mã sẽ ghi lại hạn suy từ `ngay`. Test `ma-qua-het`.
- GO-C3 (27/11/2026, PR chờ duyệt): luật bản đồ cấm của hai đường Thần Hành Phù nay có MỘT nguồn (`khuCam` trong `than-hanh.js`; `tui-phu.js` không còn bản sao). Đường đặt điểm hồi sinh (`/api/than-hanh`, đặt `srv.portal`) hết cấm 341/342, khớp quyết định chủ dự án 17/11; 3360 (bến đò Phong Lăng Độ, cùng c336 với 336 mà shenxingfu.lua cấm) bị cấm ở cả hai đường (trước đó đi lại từ 3360 được). Test `tui-phu` so khớp hai đường trên mọi bản đồ hợp lệ. **Quyết định 27/11/2026 (chủ dự án giao tự quyết): KHÔNG gộp, giữ hai trường vì khác ngữ nghĩa.** `srv.portal` = điểm về của Thổ Địa Phù ở bãi (client `main.js thanHanhMo` → `/api/than-hanh`, chuỗi nhãn là bản dịch nguyên văn của shenxingfu.lua); `hero.revival` = điểm hồi sinh sau chết trong thành (đặt bằng mở rương `api/mokho.js` hoặc menu server `vat-dung.js` chon `hoisinh`, đọc ở `death-relog.js`/`revival.js`; test `nho-phan2-runtime` ghim). Không đổi nhãn: hai nhãn đã khác nghĩa trong chính câu chữ ("lần sau … thổ địa phù sẽ đến nơi này" so với "lần sau hồi sinh về nơi này"). GO-C3 đóng.
- Weekly-page: đã cài phương án A (26/11, thiết kế `claude/DESIGN-weekly-page-pending-20261126.md`): `requestId` của `deliver`/`claim-kills` là `w1-<tuần>-<k|d>-<n>` do máy chủ cấp qua `GET /api/weekly` (`next`), máy chủ từ chối id lệch trạng thái (`weekly-request-id`, 409) trước mọi ghi nhưng vẫn replay receipt đã có; pending hỏng bị bỏ thay vì khóa (test khóa fail-closed của PR #99 được thay bằng hợp đồng mới). Chưa kiểm staging bằng hai tab thật; test `weekly-progress-workerd` (workerd) chưa chạy.
- HUD/devtool: đã tích hợp xử lý dòng nhiệm vụ rỗng và cho phép thử tải lại sau lỗi mạng/HTTP (`93b17fd`); test hẹp pass, chưa kiểm giao diện bằng trình duyệt.
- QA staging 25/11 (`vltk-web-staging`, version `dad6a27b`, tài khoản `qa26a6`; hash mật khẩu đặt tạm rồi khôi phục): #68 đăng nhập + `/api/toi` → 200, dữ liệu nhân vật không đổi (nhân vật không ở trạng thái chết nên chưa chứng minh được ca hồi sinh); #94 sai mật khẩu 10 lần → 401, từ lần 11 → 429, đăng nhập đúng tên khác vẫn 200; #89 giá 0 → 400, nhưng chợ staging đang trống nên chưa kiểm được trần 10 tin/người bán. #87 (qa26a1 mời qa26a6): đã đóng lời mời → 409 "Người chơi đó đã đóng lời mời giao dịch", mở lại → 200; cờ `srv.tradeOpen` đã khôi phục về chưa đặt, hàng `giao_dich` do QA tạo đã xoá. #88 (`/api/do` `act:doiXu`, qa26a6): route hoạt động, trả 409 `mint-forbidden` "Phiên bản này không đổi ngân lượng sang Xu." do chính sách realm của staging; ví không đổi (gold 0, xu chưa đặt); chưa chứng minh được đường đổi thành công vì policy đang cấm. Staging được deploy lại bằng `tools/deploy/staging-main.sh` từ `main` (version `6f36a8ae`, 25/11; edge check 200/401/426/401/403 đúng). Kết quả QA trên version này (`qa26a1`/`qa26a6`, mật khẩu/nhân vật/cờ đã khôi phục): #81 nhận thưởng nhiệm vụ → 200 +10 EXP, DB khớp phản hồi, nhận lại → 409; #64 (bật tạm `tan-thu`, khôi phục `{"uy-thac":true,"tan-thu":false}`) nhận phần 2 rồi nhận đủ / nhận bù cho nhân vật cũ đều chỉ có đúng 1 Túi hồi `ms:5131` và 1 Thần Hành Phù, nhận lại → 409 `da-nhan`; #89 (seed 12+3 tin bằng D1, đã xoá) danh sách công khai trần 10 tin/người bán, hiện tên nhân vật, không lộ tên đăng nhập. Không deploy `main` lên staging được: script cần ~23k asset media từ `BAO CAO/tai-san-lon` mà ổ C: chỉ còn vài trăm MB.
- QA #68 (26/11, staging `vltk-web-staging`, `qa26a6`, ô 0): đặt `srv.mau.hp=0` trong D1 rồi `POST /api/dang-nhap` → 200, `POST /api/drink-stream {o:0}` → 200: hồi sinh tại Ba Lăng (zone 53, 7548/3966, đúng `BA_LANG.zone` vì chưa có `revival`), `srv.mau` = `{hp:20,mp:2}`, `srv.chet` bỏ, ghi bền (D1 đọc lại khớp phản hồi, `ver` +1). Đã khôi phục: `users.bam`, `characters.data` và `ver` khớp bản sao so sánh nguyên văn (`E:/vltk-deploy-out/qa68/before.json`). Chưa kiểm: nhánh có `hero.revival` và ngoại lệ Tống Kim/Phong Hỏa.
- Thiết kế chờ duyệt (26/11): `claude/DESIGN-weekly-page-pending-20261126.md` (khuyến nghị requestId tất định theo lần thứ n) và `claude/DESIGN-t09-rollback-20261126.md` (sổ conflict + công cụ gỡ quarantine). Chưa có mã.
- Các mục audit khác chưa hoàn thành; không coi toàn repo đã được sửa hoặc các kiểm thử workerd/staging là đã chạy. QA staging cần tài khoản cho #68, #89, #87, #88, #64, #81.

## T09 — blocker còn lại sau vòng sửa 24/11/2026 (đã merge PR #104, 25/11)

| ID | Việc | Trạng thái |
|---|---|---|
| T09-B1 | Receipt lệch outbox (identity/payload/exp/zone) → publisher ghim `room_reward_quarantine` reason `receipt-mismatch` (chỉ khi `claimed=0`), grant ở lại outbox, claim không cấp | done, test nhip + SQLite (`room-reward-corrupt-payload`, `qc-loot-receipts`) |
| T09-B2 | owner-not-found / character-changed / legacy chỉ ACK khi đọc lại đúng evidence; ghi quarantine có `NOT EXISTS receipt`; receipt xuất hiện giữa chừng → không ACK, ghim nếu không trùng grant | done |
| T09-B3 | Owner bị xóa giữa đọc và insert (room path): insert có `EXISTS users/characters`, không ACK khi không có receipt | done (room path); `private`/`qcLoot` đã có guard sẵn |
| T09-B4 | 150 grant EXP trong một lần flush > 1000 query D1 | done — đo thật bằng test: 1200 STATEMENT (có position) → 600 (có position) / 450 (không position). Gom batch: 1 read/grant (JOIN receipt+quarantine+owner+position+checkpoint), 1 nhóm ghi nguyên tử/grant (receipt+position không bị tách chunk), 1 read xác minh/grant. Giới hạn: ≤ 4 statement/grant, ≈ 250 grant/flush là mức chạm trần 1000 THEO CÁCH ĐẾM STATEMENT (chưa tính `flushQcLoot`, ≤ 4 statement/grant, cùng invocation); chưa có trần số grant mỗi flush. **Số liệu là số statement = cận trên bảo thủ của quota "query mỗi invocation"**: tài liệu D1 (https://developers.cloudflare.com/d1/platform/limits/, Batch limits) tính mỗi `db.batch()` là MỘT query, nên mức chạm trần thật cao hơn; test in thêm số lần gọi `db.batch` và `prepare().run/first/all` riêng. Chunk ghi lỗi được phát lại từng nhóm để một grant hỏng chỉ chặn phần sau nó như cũ |
| T09-B5 | Cold-load conflict | tái hiện được 1 biến thể: DO nạp nguội lùi sau position D1 (checkpoint vẫn thấp) → cấp lại sequence đã có → `UNIQUE(producer,sequence)` lỗi mọi lần publish, kể cả sau khi action đã commit. Sửa: `preflightRoomRewardSource` thêm `MAX(position.sequence) > sequence đã commit` → `ReceiptCheckpointConflict` (chặn trước mọi action, không cấp sequence). Biến thể checkpoint-ahead đã có test sẵn. Rủi ro: false positive chặn DO nếu D1 có position vượt sequence đã commit — theo bất biến hiện tại (position chỉ ghi sau khi `save` commit sequence) chỉ xảy ra khi source bị khôi phục lùi; mở khóa vẫn cần thao tác thủ công (như checkpoint-ahead). Cần reviewer-strong |
| T09-B6 | Receipt `claimed=1` lệch / lệch vị trí | done — lệch vị trí (`room-reward-receipt-position`) giờ là conflict (không ACK, không throw, các grant còn lại vẫn publish); receipt `claimed=1` lệch chỉ báo conflict: không ghim, không thu hồi, không xóa (test pin trạng thái hàng trước/sau). `receiptPosition` hỏng cấu trúc vẫn throw (grant sai định dạng, `validateReceiptState` đã chặn trước khi tới đây) |
| T09-B7 | Pin sai nghĩa: receipt tốt bị ghim vì outbox bị ghi đè cùng id → cần thao tác gỡ quarantine thủ công | công cụ `tools/ops/room-reward-reconcile.mjs` (PR #110): dry-run mặc định; `--apply --id <id> --audit <file> --confirm-outbox-checked --grant-hash <hash>` từng hàng. Đọc/ghi D1 chỉ bằng `wrangler d1 execute --command` một câu lệnh, không shell. Không chứng minh `--command` nhiều câu lệnh là một giao dịch → fail-closed: 3 lệnh tự guard chạy tuần tự (S1 UPDATE claimed 2→0; S2 DELETE quarantine; S3 resolve sổ), mọi tiền tố an toàn; kết quả `applied`/`noop-guard`/`partial`/`unknown-result`. S3 đọc lại receipt sau S2 (khớp grant theo `roomGrantReceiptMatches`, claimed 0/1) rồi guard đúng hàng sổ đã đọc (id+grant_hash+resolved=0+last_seen) + đúng receipt vừa đọc lại + vị trí + không có phiên bản grant khác chưa resolved. Khi S3 không qua guard công cụ KHÔNG in lệnh SQL bỏ guard: yêu cầu chạy lại dry-run `--id <id>` rồi apply lại; lớp `ledger-resume` (KHÔNG còn quarantine nào, đúng một phiên bản chưa resolved, receipt khớp) chỉ làm S3 với đủ guard; receipt khớp mà còn quarantine lý do khác → `b-verify-manual`. Dry-run `--id <id>` đọc trực tiếp receipt/quarantine/position/mọi hàng sổ (kể cả đã resolved). **Vòng 6: xác nhận outbox gắn với PHIÊN BẢN grant**: dry-run in `grantHash` (+ `quarantineHash`, `receiptHash`); MỌI lớp apply (`a-unpin`, `a-unpin-resume`, `paid-cleanup`, `ledger-resume`) bắt buộc CẢ `--confirm-outbox-checked` VÀ `--grant-hash`; công cụ đọc lại, hash hiện tại ≠ hash cung cấp → từ chối, không ghi, không audit (test: hash khác; đổi sang phiên bản B sau dry-run); audit lưu hash + cờ + operator. Cặp tham số là lời xác nhận của người vận hành, KHÔNG kiểm chứng được bằng máy (log chỉ có id, không phân biệt phiên bản grant); chỉ dùng khi có bằng chứng độc lập (dump/storage của DO, hồ sơ sự kiện sinh grant), không thì đường thủ công `b-verify-manual`. S2 `meta.changes=0` không chứng minh trạng thái (thông điệp không khẳng định quarantine còn/claim bị chặn). Lệnh ghi đã gửi mà lỗi/mất phản hồi/JSON hỏng = `unknown-result`; chỉ D1 từ chối (`success=false`) là xác định. Lớp: `a-unpin`, `a-unpin-resume`, `paid-cleanup`, `ledger-resume`, `c-claimed`, `position-mismatch`, `b-verify-manual`. Test: `room-reward-reconcile` (25 test). Diễn tập staging: xem T09-B10 (chạy trước khi có cờ/hash xác nhận và lớp `ledger-resume`) |
| T09-B7b | Vòng 7 của PR #110: guard chủ sở hữu, `applied` sạch, ca B7 thủ công, test runtime không phụ thuộc alarm | `room-reward-reconcile`: S1/S2/S3 guard nhân vật của receipt còn tồn tại và thuộc đúng `(user_id, slot)` (`room_rewards` không có FK tới `characters`; API xóa nhân vật vẫn cho phép khi `claimed=2`); owner mất lúc dry-run → `b-verify-manual` "owner mất" và từ chối apply; xóa giữa inspect và S1 → `noop-guard`, giữa S1 và S2 → `partial` (test). Trước `applied`, đọc lại sổ theo id: còn hàng chưa resolved mà S3 không xử lý → `applied-ledger-pending` (không báo `applied` sạch; chạy lại bằng lớp `ledger-resume`) (test). Runbook mục 4 ca B7: bước BẮT BUỘC xử lý grant B còn trong outbox DO trước khi gỡ ghim/cấp bù; chỉ đặt `resolved=1` sau khi xác minh nguồn conflict đã được xử lý, chưa xử lý được thì ghi ca vẫn mở. Test runtime: fixture `room-reward-ledger-entry.mjs` tắt `alarm()` nên chỉ các lượt publish tường minh chạy (chạy 3 lần liên tiếp đều PASS). `DESIGN` mục 5.4/6.3: tiêu chí "diễn tập rollback trên staging" được thay bằng (a) test DO thật hoán publisher cũ, (b) diễn tập công cụ trên D1 staging (T09-B10), (c) rollback thật KHÔNG diễn tập (cấm bởi chính sách roll-forward-only) — **đã được chủ dự án duyệt ngày 26/11/2026 (xem T09-B11)** |
| T09-B7c | Vòng 8 của PR #110: adapter wrangler, đọc đúng id, kiểm lại cuối, hai người duyệt | Adapter: JSON hợp lệ sai cấu trúc (`[]`, `[{}]`, `results:null` khi đọc; phần tử đầu không phải object hoặc `success≠true` khi ghi) là `unreadable-response`, không phải "SELECT rỗng"/"ghi thành công": lúc đọc trước S1 → dừng, không ghi gì, thoát 2; sau khi đã gửi ghi (kể cả lần kiểm sổ cuối) → `unknown-result`, không bao giờ `applied` (test với 3 dạng sai ở `ledgerExists`, đọc receipt, kiểm sổ cuối, phản hồi lệnh ghi). `--apply --id` chỉ đọc ĐÚNG id đích (`readTarget`, không `collectIds` toàn bảng; test giám sát SQL: không SELECT nào không khóa theo id). Trước `applied` đọc lại receipt+quarantine cho MỌI nhánh (kể cả khi lúc inspect chưa có hàng sổ): receipt lệch payload/EXP/claimed sau S2 → `partial` (test). Runbook GATE mục 4: điều kiện hai người duyệt độc lập TRƯỚC mọi `--apply` production (tên hai người, đường dẫn bằng chứng, dry-run đã đối chiếu ghi vào audit/PR/TASKS); cờ `--confirm-outbox-checked`/`--grant-hash` không thay thế phê duyệt; công cụ không kiểm tra điều này (không thêm `--approved-by`) |
| T09-B7d | Vòng 9 của PR #110: snapshot cuối, `success` bắt buộc, định danh đích D1, DESIGN mục 3/4 | `room-reward-reconcile`: trước `applied` đọc lại bằng MỘT câu SELECT (một snapshot) receipt, quarantine, position, chủ sở hữu (nhân vật+user), mọi hàng sổ chưa resolved; `applied` sạch chỉ khi receipt khớp grant (claimed 0/1), không còn quarantine, position khớp (hoặc vắng đúng như lúc inspect), chủ sở hữu còn đúng, không còn hàng sổ mở; lệch → `partial` / `applied-ledger-pending` (test: đổi/xóa position, xóa nhân vật, đổi slot ngay sau S2 khi chưa có hàng sổ; exit code 2). `changesOf` và adapter đòi `success===true` (thiếu `success` dù có `meta.changes` hợp lệ → `unknown-result` và DỪNG chuỗi; test cho S1, S2, S3, paid-cleanup, mức DB). Dry-run (`target`) và mọi dòng audit mang `{db, config, mode, databaseIds}` (database_id lấy từ khối `d1_databases` của config) (test staging vs production cùng grantHash). `DESIGN` mục 3 (Mức 0) và mục 4: chỉ dẫn gốc "dump rồi mới rollback" / "cửa sổ ngắn khi D1 sạch" được đánh dấu NGAY TẠI CHỖ là đã bị thay thế bởi chính sách roll-forward-only; rà `T09-ROLLBACK-GATE` không còn chỉ dẫn trái. `backend/test/strict-db.mjs`: lệnh ghi trả `success:true` như D1 thật |
| T09-B7e | Vòng 10 của PR #110: nguyên tắc P1/P2 của công cụ đối soát, phân trang, giới hạn con trỏ sổ | **P1 — mọi hàng/field đọc lúc inspect được guard lại trong từng lệnh ghi theo kiểu "đúng như đã đọc"** (có thì phải còn đúng, vắng thì phải còn vắng): hàng `room_reward_positions` đã đọc phải còn và còn đúng producer/sequence (`EXISTS`), hàng vắng phải còn vắng (`NOT EXISTS`) ở S1/S2/S3 (và paid-cleanup/ledger-resume); bảng sổ vắng lúc inspect phải còn vắng (guard `sqlite_master`); kiểm tra cuối cũng dùng cùng quy tắc cho position. Các phần đã guard từ trước: receipt (mọi cột + payload), quarantine (reason+payload), chủ sở hữu, phiên bản grant khác, đúng hàng sổ (`id,grant_hash,last_seen`). **P2 — mọi phản hồi đọc được xác thực cấu trúc**: adapter đòi `results` là mảng mà MỌI phần tử là object (và phản hồi ghi đòi `success===true`); tool kiểm từng truy vấn (settlement, snapshot cuối, hàng sổ, position, owner, `ledgerExists`) có đủ cột bắt buộc đúng kiểu; sai → `unreadable-response` (trước S1: dừng không ghi gì, thoát 2; sau khi ghi: `unknown-result`). Test: `[{"results":[null]}]`/`[1]`/`["x"]` ở probe khi có hàng sổ phiên bản B chưa resolved → không lệnh ghi nào được gửi. **Phân trang**: `collectIds` (dry-run toàn bộ) phân trang theo khóa (quarantine theo `id`, sổ theo `(id, grant_hash)`) với `LIMIT` (`PAGE_SIZE=200`, tiêm được); test nhiều trang kể cả nhiều phiên bản của một id nằm vắt qua ranh giới trang. **Con trỏ sổ: bỏ cam kết "backlog sẽ được ghi hết"**; ghi sổ cho backlog > 25 là cố gắng, xoay vòng theo chỉ số, không bảo đảm phủ (danh sách ứng viên không ổn định: `queueRoomRewards` xóa rồi chèn lại khóa tài khoản); test chỉ khẳng định hành vi trong điều kiện thứ tự ổn định. `DESIGN` mục 5.4: tiêu chí thay thế đã được duyệt, phần còn thiếu duy nhất là hai review độc lập |
| T09-B7f | Vòng 11 của PR #110: race quanh sổ (cùng họ P1), DDL sổ tách khỏi batch bắt buộc, `pickLedger` | **P1 cho CHÍNH hàng sổ cùng hash**: S1/S2 guard thêm hàng sổ (id, grant_hash) đã đọc: có lúc inspect thì phải còn, `resolved=0`, đúng `last_seen` (publisher cập nhật `last_seen` giữa S1 và S2 → S2 không xóa quarantine, `partial` kèm hướng dẫn chạy lại; trước S1 → `noop-guard`); vắng lúc inspect thì phải còn không có hàng chưa resolved cùng hash. **Snapshot cuối kiểm bảng sổ TRONG snapshot** (`ledger_table_present` từ `sqlite_master` cùng câu SELECT, không dùng cờ lúc inspect): bảng vừa xuất hiện hoặc biến mất so với lúc inspect → `partial` (vòng 12: cách đọc hàng sổ đã đổi thành MỘT câu, xem T09-B7g). **DDL bảng sổ tách khỏi `roomRewardSchema`** (`ledgerSchema`, lỗi bị bắt, log `room-reward-ledger-schema-error`, ghi sổ bị bỏ qua tới khi bảng có mặt; publisher và claim vẫn chạy). **`pickLedger`**: xoay vòng theo chỉ số, chỉ duyệt tối đa 25 phần tử, không sao chép backlog, bỏ mọi câu "ưu tiên grant mới" (code/DESIGN/GATE/TASKS) |
| T09-B7g | Vòng 12 của PR #110: snapshot cuối MỘT câu, trần chi phí có DDL, runbook diễn tập staging | **Snapshot cuối luôn là MỘT câu SELECT**: khi bảng sổ đã có lúc inspect, câu đó gồm cả số hàng sổ chưa resolved của id (subquery) cùng receipt/quarantine/position/owner/`ledger_table_present` nên không còn khe giữa hai câu (bảng biến mất giữa chừng → lỗi "no such table" → `unknown-result`, không `applied`); bảng vắng lúc inspect → câu không tham chiếu bảng sổ, `ledger_table_present`=1 → `partial`. Test tiêm thay đổi ngay trước câu SELECT cuối (đóng hàng sổ + tạo quarantine → `partial`; hàng sổ mới → `applied-ledger-pending`; xóa bảng → `unknown-result`; đúng MỘT câu SELECT cuối). **Cam kết chi phí sửa lại**: tổng chi phí flush ≤ chi phí trước PR + `LEDGER_PER_FLUSH` (25) + tối đa 1 statement DDL (`CREATE TABLE IF NOT EXISTS`) ở flush có conflict ĐẦU TIÊN trên mỗi isolate/đối tượng DB (kể cả khi migration 0029 đã tạo bảng); flush kế tiếp không DDL (test đo flush đầu = flush sau + đúng 1). Giữ DDL (không thay bằng SELECT `sqlite_master`: cùng 1 statement, không bớt gì). **Runbook GATE mục 5 bước 1**: staging dùng `staging-migrations` (không có 0029) → chạy đúng DDL của 0029 bằng `d1 execute --command`, KHÔNG `migrations apply`; `migrations apply` chỉ cho config có `migrations_dir` chứa 0029 (production) và sau khi `migrations list` chỉ còn 0029 chờ áp |
| T09-B7h | Vòng 13 của PR #110: P1 rộng cho position/chủ sở hữu, khóa đích D1, thông điệp S3 | **Position cho mọi nhánh apply**: luôn đọc hàng position; grant không mang producer/sequence mà receipt có position → `b-verify-manual` (từ chối apply); vắng → guard `NOT EXISTS` ở S1/S2/S3 + `p_present` ở snapshot cuối. **Ánh xạ chủ sở hữu khi grant không mang `uid`**: guard `EXISTS(users WHERE id=<user_id receipt> AND ten=<grant.account>)` ở S1/S2/S3 và `owner_account_matches` ở snapshot cuối (cùng câu SELECT). **Khóa đích D1**: `lockTarget` xác định MỘT `database_id` (khối `d1_databases` cấp cao nhất khớp `--db`; không duy nhất/không UUID/chỉ có trong `[env.*]` → từ chối cả dry-run), `freezeConfig` ghi một config đóng băng trong thư mục tạm dùng cho MỌI lệnh wrangler (kiểm với `wrangler d1 execute --local` thật; `--local` giữ `--persist-to` cạnh config gốc), apply bắt buộc `--database-id <uuid>` khớp dry-run (`target.databaseId`), đọc lại config gốc trước mỗi lệnh ghi và từ chối nếu `database_id` đổi, audit lưu uuid; runbook GATE mục 4/5 thêm cờ. **S3 `meta.changes=0`**: giữ `partial` nhưng chỉ nói "guard của S3 không khớp", không khẳng định trạng thái hiện tại của sổ. Giới hạn: đường `--remote` với config đóng băng chưa chạy lại trên D1 staging (chỉ test offline và wrangler `--local` thật) |
| T09-B7i | Vòng 14 của PR #110: chủ sở hữu đã đối soát đến S3, hash receipt/quarantine, guard nội dung grant của hàng sổ | **S3 giữ tuple (user_id, slot, character_id)** đã đối soát lúc inspect: lần đọc lại trước S3 và snapshot cuối đòi đúng tuple đó (lệch → `partial`, không gửi S3), S3 tự guard tuple trong câu lệnh (`resolveStatement({owner})`); test đổi đồng thời ánh xạ tài khoản và chủ receipt (cả đường sau S2 lẫn lớp `ledger-resume`, kèm kiểm mức câu lệnh có đối chứng). **`--receipt-hash <hash\|none>` và `--quarantine-hash <hash\|none>` bắt buộc** cho mọi lớp apply cùng `--grant-hash`/`--database-id`; receipt/quarantine đổi sau dry-run (ví dụ claimed 2→1) → từ chối không ghi không audit; audit lưu cả ba hash; runbook GATE mục 4 cập nhật. **Guard hàng sổ gồm cột `grant`** ở S1/S2/S3 (thay nội dung giữ nguyên khóa → không gỡ ghim, không resolve; câu ghi dài hơn, đã có kiểm giới hạn dòng lệnh) |
| T09-B7j | Vòng 15 của PR #110: claim CAS theo nội dung, toàn vẹn hàng sổ, audit tách pha, test CLI đủ cờ | **Claim CAS** (`backend/src/room-rewards.js`, đường nóng trả thưởng): hai UPDATE `claimed = 1` (realm và không realm) thêm `typeof/CAST(zone)`, `typeof/CAST(exp)`, `payload IS ?` bằng giá trị đã đọc như nhánh `claimed = 2`; không khớp → `changes()` guard rollback cả batch; test xen kẽ đọc A → sửa/ghim/gỡ ghim → batch (cả hai nhánh, kể cả chỉ đổi `exp`/`zone`), claim bình thường không đổi, kiểm bằng đột biến (bỏ CAS thì trượt). **Toàn vẹn hàng sổ**: `inspect` tính lại hash từ cột `grant` và so với `grant_hash`; lệch/không đọc được → `b-verify-manual` `ledger-row-corrupt` (apply từ chối, không ghi). **Audit tách pha** (`read-before-S3`/`read-final` khác pha ghi): SELECT thất bại sau khi đã gửi lệnh ghi → `unknown-result` "đã ghi, chưa xác minh" (kể cả `ledger-resume`/`paid-cleanup`), chưa ghi gì → `error`; thông điệp "S3 bị D1 từ chối" chỉ cho lệnh ghi S3 bị từ chối xác định. **Test**: `mainRaw` ở hai test (final snapshot, ledger table) thiếu `--receipt-hash`/`--quarantine-hash` nên CLI bị chặn trước S1 mà assert vẫn qua; đã truyền đủ cờ, kiểm file audit có dòng `partial`, và `test()` giờ đòi MỌI hook chen ngang đã chạy ≥1 lần (rà toàn bộ file bằng cách này, không còn test nào bị chặn sớm ngầm) |
| T09-B7k | Vòng 16 của PR #110: điều kiện tiên quyết claim CAS, snapshot cuối thuần, `--target <mode>:<uuid>`, precheck-refused | **Blocker:** `--confirm-claim-cas-deployed` bắt buộc cho mọi lớp apply (lời xác nhận của người vận hành, công cụ không kiểm chứng được): mọi Worker/DO đang phục vụ là bản có claim CAS (vòng 15) và claim của bản cũ đã kết thúc (`wrangler deployments list` 100% trên version CAS, đã chờ quá thời gian tối đa request/DO); thiếu cờ → từ chối, không ghi, không audit; audit lưu cờ; GATE mục 0/4/5 và DESIGN nêu đây là điều kiện chặn apply production (deploy bản CAS trước, chờ, rồi mới dùng công cụ; cấm khi còn bản trước T09 hoặc T09 trước CAS). **Snapshot cuối:** `grantReceiptMatchesOwner` (vị từ thuần, `backend/src/room-rewards.js`) dùng `owner_ok`/`owner_account_matches`/user_id/slot/character_id trong snapshot, không gọi `roomGrantReceiptMatches` (không truy vấn chủ sở hữu ngoài snapshot); test đếm MỌI SELECT sau S2/S3 cho 4 dạng grant (có/thiếu uid, characterId) = đúng 1, và kết quả lệch sau S2 vẫn `partial`. **`--target <remote\|local>:<uuid>` thay `--database-id`** (cờ cũ bị từ chối): dry-run in `target.token`, apply đòi khớp cả chế độ lẫn uuid, remote↔local cùng uuid bị từ chối trước mọi lệnh; audit lưu token; GATE mục 4/5 cập nhật lệnh mẫu. **Precheck-refused:** `beforeWrite` từ chối trước khi gửi → audit `precheckRefused` (S1/S2/S3), "Sx CHƯA được gửi" (không còn "bị D1 từ chối"); `error` nếu chưa gửi lệnh ghi nào, `partial` nếu đã gửi S1/S2; test UUID config đổi ngay trước S1/S2/S3. Kiểm: reconcile 50, ledger 17, corrupt-payload 24, atomic 14, runtime workerd 2 PASS ×3, `npm test` (xem báo cáo vòng 16). Chưa làm: Mức 3, hai reviewer độc lập, chạy production; `--remote` chưa diễn tập lại với `--target`/`--confirm-claim-cas-deployed`. |
| T09-B11 | Phê duyệt đổi tiêu chí kiểm chứng (26/11/2026) | Chủ dự án duyệt thay tiêu chí "diễn tập rollback trên staging" bằng test DO thật hoán publisher + diễn tập công cụ trên D1 staging; rollback phiên bản thật không diễn tập (roll-forward-only). Hai reviewer độc lập vẫn chưa có. |
| T09-B12 | Quyết định T09 Mức 3 (27/11/2026) | Chủ dự án chốt **không làm Mức 3** (bản "sàn rollback" mang guard ACK vào publisher cũ). Không có rollback dưới T09: chỉ Mức 0–2 + roll-forward/contain (`tools/deploy/prod-contain.sh`), vĩnh viễn cho đến khi mở lại quyết định. Nếu về sau cần rollback dưới T09 thì Mức 3 phải làm TRƯỚC deploy T09 đầu tiên. Ghi tại `claude/DESIGN-t09-rollback-20261126.md` §6, `claude/T09-ROLLBACK-GATE-20261126.md`, `claude/PROD-DEPLOY-RUNBOOK.md`. |
| T09-B13 | `harness-gate verify` #114+#115 (27/11/2026, `verify 1a00044^` trên `8725b10`, diff 420.211 ký tự) | verifier-a (`gpt-6.2-sol:high`) **changes**, verifier-b (`gpt-6.1-sol:high`) **changes**; KHÔNG approve. Blocker duy nhất là chữ trong TASKS ("T09-B12 ghi #114/#115 đã merge khi verify chưa chạy lại") — nay đã chạy, không còn nghĩa. Concern (hardening, không phải lỗi đường phục vụ): (1) `tools/ops/room-reward-reconcile.mjs:375` apply không ràng buộc position với dry-run đã duyệt; (2) `backend/src/room-rewards.js:142` upsert mở lại hàng sổ `resolved=0` từ conflict đọc trước đó — fail-safe (thừa bằng chứng, không mất); (3) `reconcile.mjs:643` token `local:<uuid>` không định danh kho `--persist-to`; (4) `reconcile.mjs:183` hàng sổ JSON hỏng + không pin → `--evidence` bỏ id; (5) `reconcile.mjs:484` lỗi ghi audit hậu thao tác che mất kết quả. **Quyết định 27/11 (tự quyết): chấp nhận, không chặn deploy** (công cụ chỉ chạy sau sự cố có người trực, mọi concern fail-safe); làm hardening ở PR riêng; approve sạch cần sửa rồi chạy lại verify. |
| T09-B12 | Quyết định merge #114/#115 (26/11/2026) | Chủ dự án tự duyệt merge #114 (code: sổ conflict, claim CAS) và #115 (công cụ đối soát + docs) khi `harness-gate verify` chưa chạy lại được (verifier OpenAI Codex hết hạn mức `usage_limit_reached`; diff #110 419k > 400k nên đã tách). Trạng thái verifier ở thời điểm quyết định: verifier-b approve (vòng 16); verifier-a còn 1 blocker + 3 concern ở vòng 16, đã sửa ở vòng 17 nhưng CHƯA verify lại. `npm test`: #114 331 đạt/0 trượt; cây đầy đủ (#115) 332 đạt/0 trượt. Hai reviewer độc lập vẫn chưa có. Migration `0029` CHƯA áp ở production và phải áp trước khi deploy bản chứa #114. Production chưa deploy; đường claim CAS chỉ có test SQLite. |
| T09-B13 | Diễn tập staging bản cuối (26/11/2026, sau khi deploy `main` `3addb3d` lên `vltk-web-staging`, version `9d149399-3366-4a46-9234-a47384deda1f`) | Bộ cờ đầy đủ `--target`, `--confirm-claim-cas-deployed`, `--grant-hash`, `--receipt-hash`, `--quarantine-hash`, `--confirm-outbox-checked`, `--audit` trên D1 staging `--remote`, dữ liệu chèn tay `t09-final-1/2` (đã xóa). Dry-run in `target.token=remote:cd2055f2-e56a-44ef-b6d4-a8a48ff16a36` và đủ ba hash. Từ chối (exit 2, D1 không đổi: `claimed=2`, quarantine 1, resolved 0): thiếu `--target`; `--target local:<uuid>` (đổi chế độ); uuid sai; thiếu `--confirm-claim-cas-deployed`; `--receipt-hash` sai. Apply đúng cờ → `applied`, `changes {receipt:1,quarantine:1,ledger:1}`, D1 `claimed=0`, không quarantine, `resolved=1`. `t09-final-2` (receipt `claimed=1` khớp + quarantine pin) → `paid-cleanup`, `changes {receipt:null,quarantine:1,ledger:1}`, receipt giữ `claimed=1`. Audit 4 dòng (intent + applied cho từng id) đều mang `target.token` và `confirmClaimCasDeployed=true` (`E:/vltk-deploy-out/qa68/audit-t09-final.jsonl`). Chưa diễn tập remote: đường `partial`/`noop-guard`/`unknown-result` (chỉ test offline), claim CAS trên D1 thật. |
| T09-B16 | Xử lý 5 concern verifier T09-B13 (28/11/2026, nhánh `fix/t09-b13-hardening`) | (1) **sửa**: `receiptHash` của dry-run nay phủ cả hàng `room_reward_positions` đã đọc, nên apply từ chối khi position đổi (xuất hiện/mất) sau dry-run đã duyệt; không thêm cờ. (3) **sửa**: token `--local` thành `local:<uuid>@<12 hex sha256 đường dẫn kho --persist-to>`; `remote:` giữ nguyên; token cũ không có `@…` bị từ chối ở máy cần kho (`KHÔNG khớp đích thực tế`). (4) **sửa**: `--evidence` xuất cả lớp `grant-unreadable` (hàng sổ JSON hỏng, không ghim), kèm văn bản thô cột `grant` (cắt 4000 ký tự) trong `versions[].raw`. (5) **sửa**: lỗi ghi audit SAU thao tác không che kết quả D1: kết quả/lỗi giữ nguyên `status` + thêm `auditError` (CLI in CẢNH BÁO); lỗi audit TRƯỚC thao tác (intent) vẫn chặn ghi. (2) **không sửa, có lý do**: `room-rewards.js` upsert mở lại `resolved=0` khi cùng phiên bản grant tái conflict là hành vi thiết kế (conflict mới sau resolve phải mở lại); race với flush đọc cũ chỉ làm thừa bằng chứng (fail-safe), và cách chặn cần so thứ tự đọc/ghi giữa DO và công cụ ngoài, tăng rủi ro đường phục vụ mà T09 đang giữ nguyên. Test mới trong `room-reward-reconcile` (54 đạt). Chưa chứng minh: chưa diễn tập remote D1 các thay đổi này; `harness-gate verify` **chưa** chạy lại được (cả hai model trả code=1, xem `claude/AUDIT-GIT-20261128.md`); review độc lập 28/11: 1 approve + 1 changes nhẹ (5 điểm hardening), không có approve sạch. |
| T09-B14 | Staging `REALM_ID="ctc"` (26/11/2026) | Chủ dự án đồng ý (chat 26/11) thêm `REALM_ID = "ctc"` vào `backend/wrangler.staging.toml` (chỉ staging; production không đổi, vẫn `REALM_COMPAT=1` không `REALM_ID`) để QA `/api/weekly` (trước đó 503 `realm-config`) và claim CAS ở chế độ realm. Hệ quả: staging chạy realm policy `ctc` (chặn mint Xu ngoài exchange/donation/refund, bãi riêng, `muaKtc`/`moRuong` đóng) — khác hành vi non-realm đã QA trước đây. Merge không qua verifier (hết hạn mức), theo quyết định của chủ dự án. |
| T09-B15 | QA staging có `REALM_ID=ctc` (26/11/2026, version `84528346-d7d1-4684-9e6c-67c4601d6f24`, `main` `59b41d2`) | **Weekly (#109):** `GET /api/weekly` 200 với `next {claimKills:w1-2026-11-23-k-0, deliver:w1-2026-11-23-d-0}`; `claim-kills` id đúng → 409 `weekly-kills` (chưa đủ 100 quái); id cũ `w1-1999-01-04-k-9` → 409 `weekly-request-id`. Hai tab cùng `deliver` với cùng id (song song): tab A 200 `replayed:false`, `total:2`; tab B 200 `replayed:true`, `total:2` (không cấp hai lần); sau đó `next.deliver` = `…-d-1`, thịt 5→0; gửi lại id cũ → 200 replay. **Claim CAS trên D1 thật:** vị từ CAS (`typeof/CAST/payload IS`) với zone/exp/payload sai → `changes` 0, đúng → 1; đường claim thật của mã (realm `json_set`) qua `POST /api/nhip` claim receipt `claimed 0→1`, payload có `baseExp/awardedExp/policyVersion`, không quarantine. **Chưa kiểm:** nhánh race thật (receipt đổi giữa đọc và ghi) và rollback `changes()` guard của batch trên D1 — chỉ test SQLite; vị từ CAS kiểm bằng literal chứ không bind. Dữ liệu `qa26a6` (bam, data, ver) khôi phục khớp byte; hàng weekly và receipt thử đã xóa. |
| T09-B8 | Sổ conflict bền vững (Mức 1 của `claude/DESIGN-t09-rollback-20261126.md`) | cài trong PR #110: bảng `room_reward_conflicts(id, grant_hash, reason, grant, first_seen, last_seen, resolved)` khóa `(id, grant_hash)`; `grant_hash` = SHA-256 của chuỗi `JSON.stringify(identity(grant))` đúng thứ tự khóa (không sắp xếp) vì publisher so payload theo byte. Migration `0029_room_reward_conflicts.sql` (chưa áp ở production), `roomRewardSchema`, `schema.sql`, baseline. Upsert giữ `first_seen`, mở lại hàng `resolved=1`. Không phải bằng chứng ACK. **Không có trần ghim** (receipt lệch luôn bị ghim ngay như trước PR). **Sổ bị chặn cứng `LEDGER_PER_FLUSH = 25` upsert/flush cho MỌI loại conflict (gồm nhánh `_legacy`)**: grant và legacy dùng CHUNG một danh sách, một hạn mức, một con trỏ xoay vòng, và được ghi SAU các thao tác publish/ghim (`writeLedger` trong `finally` của `flushRoomRewards`) nên grant tốt vẫn publish trong cùng flush. Con trỏ khóa theo phạm vi flush (**vòng 6: `Map` với khóa `'*'` / `'a:'+account`**, nên tài khoản `__proto__` hay `*` không làm hỏng/đè con trỏ; test hồi quy >25 conflict với `onlyAccount='__proto__'` và `'*'`). **Giới hạn đã chấp nhận (vòng 6)**: con trỏ chỉ sống trên instance DO, nạp nguội liên tiếp đưa nó về 0 nên backlog > 25 qua nhiều cold start có thể ghi lại nhóm đầu; sổ chỉ là bản sao phụ, nhóm đầu đổi khi ACK; không thêm cơ chế lưu bền. Lỗi riêng của việc ghi sổ không bao giờ thoát khỏi đường publish/save: bắt trong `writeLedger`, log `room-reward-ledger-error` (chỉ id), không throw (test qua `qcEvent` thật). **Phép đo trong test là số STATEMENT, cận trên bảo thủ của quota query D1** (tài liệu D1 tính mỗi `db.batch()` là một query); test in thêm `batches`/`direct`. **Trần tổng = chi phí trước PR + 25 + tối đa 1 DDL ở flush conflict đầu tiên mỗi isolate/đối tượng DB (vòng 12)**. Test: `room-reward-conflict-ledger` (17: 250 receipt lệch lần đầu đều bị ghim, `claimRoomRewards` thật không trả receipt nào; backlog 700 (28 flush); 350 grant thiếu characterId → tổng ≤ baseline + 25 (+ DDL nếu là flush conflict đầu tiên của DB đó); backlog legacy 60; hỗn hợp 40+40 ≤ 25/flush, grant tốt publish TRƯỚC khi ghi sổ; flush toàn phòng/`onlyAccount` xen kẽ ghi đủ 50; `__proto__`/`*`; DDL sổ lỗi không làm hỏng publisher/claim; đo DDL flush đầu vs flush sau), `room-reward-corrupt-payload` (lỗi sổ qua qcEvent), `room-reward-conflict-ledger-runtime` (Durable Object thật, `workerd`; **vòng 6: assertion outbox đọc từ instance DO MỚI sau khi dispose + tạo lại Miniflare trên cùng thư mục lưu trữ**, giới hạn: là khởi động lại workerd chứ không mô phỏng cắt điện giữa hai lệnh ghi storage). **Không** làm rollback sâu an toàn: grant chưa vào sổ vẫn có thể mất |
| T09-B9 | Thu bằng chứng (Mức 0) | `claude/T09-ROLLBACK-GATE-20261126.md`: truy vấn Q1–Q5 (Q4 receipt và position dùng CÙNG tập id), checklist **thu bằng chứng** (không phải cổng an toàn), dump ở `logs/t09-rollback/<UTC>/` + bản chép ngoài repo, quy trình thủ công ca B7, mục 5 diễn tập staging. **Chính sách duy nhất, không có ngoại lệ (vòng 4):** một khi bản T09 đã phục vụ production — dù chỉ một phút — chỉ roll-forward hoặc contain (công tắc) cho đến khi có sàn rollback Mức 3 do chủ dự án duyệt (Mức 3 **chưa làm**). **Vòng 6: điều kiện "chưa từng có bản T09 phục vụ production" xét theo LỊCH SỬ deployments, không theo bản đang chạy** (một hotfix không chứa T09 chạy sau một bản T09 vẫn là "đã từng"); `PROD-DEPLOY-RUNBOOK.md` mục Abort/rollback và các script sửa tương ứng. **Đã BỎ ngoại lệ "rollback ngay nếu Q1–Q5 sạch"**: grant có thể còn trong outbox DO hoặc đang publish nên chưa thấy ở D1 kể cả ngay sau deploy đầu tiên; bảo trì không dừng `/ws` và `/api/ws`, alarm retry tới ~5 phút. Đồng bộ ở `tools/deploy/prod-candidate-5.sh` (thông báo lỗi + cảnh báo "KHÔNG dùng nếu bản T09 đã phục vụ" cạnh dòng in lệnh rollback), `tools/deploy/tat-nhanh.sh`, `tools/deploy/canary.mjs`, `claude/PROD-DEPLOY-RUNBOOK.md`, `claude/ke-hoach-go-20261118.md` |
| T09-B10 | Diễn tập công cụ đối soát trên D1 staging `vltk-web-staging` (26/11/2026 02:28–02:33 UTC, người chạy: orchestrator/Claude, lệnh theo `claude/T09-ROLLBACK-GATE-20261126.md` mục 5) | done một phần. Staging dùng `staging-migrations` (không có 0029) nên bảng `room_reward_conflicts` được tạo bằng đúng câu DDL của migration qua `d1 execute`; dữ liệu `t09-rehearsal-1/2` CHÈN TAY (không có cách để publisher DO ghim thật ở staging), đã xóa sau khi chạy. Kết quả thật: dry-run đọc `--remote --command` đúng (`a-unpin`, `matches:true`); `--apply --id t09-rehearsal-1` → `applied`, `changes {receipt:1,quarantine:1,ledger:1}` (lần đầu quan sát `meta.changes` D1 remote), D1 sau đó `claimed=0`, không còn quarantine, sổ `resolved=1`; apply lần hai → từ chối (`id không có trong quarantine… hoặc sổ chưa resolved`), không đổi hàng nào; `t09-rehearsal-2` (receipt `claimed=1` khớp grant + quarantine pin) → `paid-cleanup`, `changes {receipt:null,quarantine:1,ledger:1}`, receipt giữ `claimed=1`. CHƯA diễn tập trên remote: đường dừng giữa chừng (`partial`/`noop-guard`, chỉ có test với wrangler giả), publisher ACK sau unpin, claim bản cũ chen giữa, và rollback phiên bản thật. Bảng `room_reward_conflicts` rỗng còn lại trên staging. Lần chạy lại 26/11 (sau vòng 6, bản có `--grant-hash`/`--confirm-outbox-checked`, trước guard chủ sở hữu và `applied-ledger-pending` của vòng 7): `t09-rehearsal-3` — dry-run in `grantHash` khớp hàng sổ; apply không cờ → từ chối (exit 2); `--grant-hash 000…` → từ chối, D1 không đổi (`claimed=2`, quarantine 1, resolved 0); apply đúng cờ + hash → `applied`, `changes {receipt:1,quarantine:1,ledger:1}`, D1 `claimed=0`, không quarantine, `resolved=1`; đã xóa dữ liệu thử. Guard chủ sở hữu và `applied-ledger-pending` chưa diễn tập trên D1 remote (chỉ test offline). Lần chạy lại 26/11 07:50 UTC với bản vòng 13 (config đóng băng, `--database-id`; trước khi thêm `--receipt-hash`/`--quarantine-hash` của vòng 14): `t09-rehearsal-4` — dry-run `--remote` in `databaseId` `cd2055f2-e56a-44ef-b6d4-a8a48ff16a36` và `grantHash` khớp sổ; apply thiếu `--database-id` → từ chối (exit 2); `--database-id` sai → từ chối, D1 không đổi (`claimed=2`, quarantine 1, resolved 0); đúng cờ + hash + database-id → `applied`, `changes {receipt:1,quarantine:1,ledger:1}`, D1 `claimed=0`, không quarantine, `resolved=1`; audit mang `target.databaseId`; đã xóa dữ liệu thử. `--receipt-hash`/`--quarantine-hash` chưa diễn tập trên D1 remote (chỉ test offline). |
| AUDIT-GIT-20261128 | Kiểm tra toàn diện git + hoàn thiện nền repo (28/11/2026, nhánh `fix/hoan-thien-repo-20261128`) | **Đã sửa:** nhánh mặc định GitHub `codex/candidate-0` → `main`; lệnh verify bàn giao sai base (`1a00044^` → `1aa04f4^`); T09-B16 ghi sai trạng thái verify; guard entrypoint 6 file dùng `realpathSync` (test-registry đỏ trên macOS vì `/var` → `/private/var`); CI thêm `push: main`; `tools/ops/` + `tools/deploy/` vào `sensitivePaths` (T3); ignore `audit-scratch/`, `review-scratch/`, `*.pen`. **Bằng chứng:** `test-registry: PASS`, suite macOS 298 đạt/0 trượt/37 bỏ qua; PR CI xanh. **Chưa làm:** `harness-gate verify` (omp không có credential), deploy (chờ chủ dự án). |
| T09-B17 | Xử lý 5 điểm hardening còn lại của #136 (28/11/2026, cùng PR #142) | (1) `evidenceLines` xuất thêm `quarantine` (reason + payload cắt 4000) cho nhánh quarantine hỏng/bị cắt; (2) `main` trả mã 3 khi **đã gửi lệnh ghi D1** (kể cả `paid-cleanup`/`applied-ledger-pending`, không chỉ `applied`) mà ghi audit thất bại (trước đó vẫn 0); (3) `auditError` dùng `String(e?.message ?? e)` cho callback ném non-Error; (4) header/usage đổi `--target <remote\|local>:<uuid>` → `<token>` (đúng dạng `local:<uuid>@<12 hex>`); (5) test: assert `--persist-to` đúng đường dẫn đã hash, evidence có `quarantine`, exit 3, non-Error. Test `room-reward-reconcile`: 55 đạt/0 trượt (thêm ca throw path: đã gửi ghi + audit lỗi -> mã 3). |
| STAGING-DEPLOY-20261128 | Deploy staging (28/11/2026 13:22 UTC, source `main` `d0e934a`) | Version `4357e861-1939-4a0a-824b-5e6255c8869d`. Payload `payload-static-20461b7` đã sửa 1 file 0 byte (`ma_rh_011_mg04.spr`, khôi phục từ bản trùng cùng SHA) + xoá 5 `.DS_Store`/1 bản trùng → khớp pin `22caa4e4…` (22.993 file). Asset gate PASS; D1 backup `8224335a…`; `No migrations to apply`; edge: `/play` 200, `/api/nv` 401, `/ws` 426/401, `/api/dang-ky` 403. Log `review-scratch/staging-deploy-20261128.log`. |
