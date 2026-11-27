# CHECKLIST DEPLOY PRODUCTION — vltk-web (27/11/2026)

Checklist thao tác cho lần deploy production đầu tiên có T09 (#114, #115) và weekly-page (#109, #111, #112). **Chưa deploy**; mọi bước cần chủ dự án có mặt và ra lệnh. Không thay `claude/PROD-DEPLOY-RUNBOOK.md` (thủ tục gốc) và `claude/T09-ROLLBACK-GATE-20261126.md` (chính sách); tài liệu này chỉ sắp thứ tự và ghi các điểm chặn đã biết tới 27/11/2026.

> **CHÍNH SÁCH (không có ngoại lệ):** khi bản có T09 đã phục vụ production dù một phút, **chỉ roll-forward hoặc contain** (`prod-contain.sh`). Không `wrangler rollback` về `56199fdc` hay bản trước T09. Xét theo lịch sử deployments, không theo bản đang chạy.

## A. Trạng thái nền (đọc từ repo lúc 27/11/2026)

| Mục | Giá trị | Nguồn |
|---|---|---|
| `main` | `5d74288` (sau #122) | `git log` |
| Production đang chạy | **`fef29f30-c536-4a3a-ba9b-84a3ba9020d2`** (deploy 22/11 16:02Z = 23:02 UTC+7, `wrangler deploy` tay từ `main` `c8e63da` #96), 100% traffic. KHÔNG phải `56199fdc` như `CONTEXT.md` §18 và handoff 25–26/11 ghi. Không chứa T09 (`54b59d3`, `1c59626`, `1a00044` đều không phải tổ tiên của `c8e63da`) | `wrangler deployments list` 27/11 + transcript phiên audit |
| Staging | `84528346-d7d1-4684-9e6c-67c4601d6f24`, có `REALM_ID="ctc"` | `CONTEXT.md` §18 |
| Production `REALM_ID` | KHÔNG đặt (giữ nguyên) | `CONTEXT.md` §18 |
| Migration bắt buộc | `portal/migrations/0029_room_reward_conflicts.sql`, áp TRƯỚC deploy | `prod-candidate-5.sh` bước 3c |
| Test trên `main` | Trước #122 (`4fff67a`): 331 đạt, 1 trượt (`wrangler-config`), 2 bỏ qua. Sau #122: **332 đạt, 0 trượt, 2 bỏ qua (`phong`, `smoke`)** chạy cục bộ trên nhánh fix (cạnh `server clone`), CI PR #122 `test` + `gate` xanh. Chưa chạy lại cục bộ trên `5d74288` sau merge | mục B, I.0 |
| Verify #114/#115 bằng `harness-gate` | **đã chạy 27/11** (gộp #114+#115, base `1a00044^`, HEAD `8725b10`): verifier-a `changes` (1 blocker về chữ trong TASKS, nay đã cũ, + 4 concern), verifier-b `changes` (1 concern). **Không có approve**; concern ghi ở `TASKS.md` T09-B13, chủ dự án giao tự quyết = chấp nhận làm hardening, không chặn deploy | mục B |

## B. Cổng chất lượng trước cửa sổ deploy

- [ ] `git rev-parse HEAD` = `git rev-parse origin/main`, cây tracked sạch (`prod-candidate-5.sh` bước 1 chặn nếu không).
- [ ] Chạy test trên `main` sạch ĐẶT CẠNH `../server clone/server1` (nếu worktree ở nơi khác thì 36 test bị bỏ qua và `MIN_PASS` không đạt): `node tools/chay-tat-ca-test.mjs </dev/null`. Kỳ vọng sau #122: 332 đạt, 0 trượt, 2 bỏ qua. Ghi số đạt/trượt/bỏ qua và SHA vào `claude/prod-deploy-<ngày>.md`.
- [ ] `harness-gate verify` cho #114 và #115 khi verifier hết hạn mức: `node tools/harness-gate.mjs verify <base> </dev/null` (#114: base `1a00044^`, HEAD `1a00044`; #115: base `1a00044`, HEAD `8725b10`; cả hai cần `harness/*.json` có trong worktree). Nếu chưa chạy được thì ghi rõ "chưa verify theo gate" và chủ dự án duyệt thay (T09-B12).
- [ ] Review tĩnh thay thế 27/11 (KHÔNG thay thế gate, vì reviewer cùng họ Claude với executor): #114 approve, #115 approve; nit còn mở ở mục F.
- [ ] Tạo bằng chứng release gate: `node tools/deploy/ghi-bang-chung-release.mjs --out "$HOME/vltk-release-gate.json"`. **Chặn hiện tại:** thiếu `$HOME/.vltk-release-gate.key` (regular file, mode 600, thuộc user, không symlink) và thiếu `$HOME/vltk-release-gate.json`. Không tự viết manifest.

## C. Điều kiện môi trường (máy chạy deploy)

- [ ] `HOME` đặt đúng khi chạy `prod-candidate-5.sh` trong shell này.
- [ ] Node >= 22; `npx --yes wrangler@4.162.0 whoami` đúng account sở hữu `vltk-web` (`vltk-web.khoa-vnd92.workers.dev`); 2FA sẵn.
- [ ] `BAO_CAO` trỏ tới thư mục có `tai-san-lon/payload-static-20461b7/assets` (>= 22993 file) và `overlay-media-80-100-162/assets`. Script mặc định `/Volumes/JXSERVER FULL/ALL JX/BAO CAO` (không đúng Windows): đặt `BAO_CAO="E:/ALL JX/NEWEST/BAO CAO"` (đã kiểm 27/11: payload 22993 file, overlay 2503 file).
- [ ] Trống đĩa >= 6 GB trong `$HOME`; đã dọn `~/vltk-deploy-prod-*` cũ (giữ 2 bản gần nhất).
- [ ] `SESSION_KEY` có trên production (bước 6 chặn nếu không); admin production có.
- [ ] `TMPDIR` hợp lệ trên Git Bash (script tự đặt `TMPDIR=${TEMP}`).
- [ ] Bảng công tắc `tools/deploy/cong-tac-prod.json` đã được chủ dự án ký (27 công tắc).

## D. Cửa sổ và quyền

- [ ] Chủ dự án chốt ngày/giờ cửa sổ (bản runbook cũ ghi 21/11 02:00–05:00 giờ VN, đã qua; cần ngày mới).
- [ ] Lệnh deploy rõ ràng của chủ dự án (không tự suy ra từ "chuẩn bị").
- [ ] Đóng băng thao tác công tắc từ lúc preset tới khi verify xong (không bật/tắt qua tab Công tắc).
- [ ] Hai người duyệt độc lập đã có tên nếu cần `--apply` công cụ đối soát (T09-ROLLBACK-GATE mục 4); không áp dụng cho deploy thường.

## E. Trình tự deploy

1. **Đọc lại migration production** (chỉ đọc): `npx --yes wrangler@4.162.0 d1 migrations list vltk-web --remote --config backend/wrangler.toml`. Bản kế hoạch cũ (`claude/PROD-MIGRATION-PLAN-20261118.md`, ledger 18/11) ghi production thiếu `0007, 0009–0019, 0028` và có `0014_cms_revisions.sql` lạ. Không giả định còn đúng: đối chiếu với danh sách thật trước khi tiếp. `prod-candidate-5.sh` bước 3c **từ chối deploy** khi còn bất kỳ migration chưa áp và không tự áp.
2. **Backup D1 độc lập** (script cũng làm ở bước 4, nhưng nên có bản trước khi áp migration): `d1 export vltk-web --remote --config backend/wrangler.toml --output <OUT>/d1-pre-0029.sql`, ghi `sha256`.
3. **Áp migration cần thiết có kiểm soát** (chủ dự án chạy, KHÔNG `d1 migrations apply` mù): với `0029` là một câu `CREATE TABLE IF NOT EXISTS room_reward_conflicts(...)`, idempotent, không DROP/ALTER, publisher cũ bỏ qua bảng này. Nếu danh sách ở bước 1 còn tệp khác, làm theo `PROD-MIGRATION-PLAN-20261118.md`: mỗi tệp đối chiếu `sqlite_master`, đã có thì chỉ stamp `d1_migrations`, chưa có thì `execute --file`, kiểm rồi stamp.
4. **Dry-run:** `DRY=1 RELEASE_GATE_SHA="$SHA" P0_SHA="$SHA" bash tools/deploy/prod-candidate-5.sh`. Kiểm log: source SHA, release gate, asset >= 22993, 5 icon mẫu, `SESSION_KEY`, `d1-pending.txt` rỗng, dry-run sạch, `rollback-target.txt` hợp lệ.
5. **Thu bằng chứng T09 trước deploy** (chỉ đọc, KHÔNG mở khóa rollback): Q1–Q5 của `T09-ROLLBACK-GATE-20261126.md` mục 1; lưu `logs/t09-rollback/<UTC>/` (đã gitignore), ghi `sha256` vào `GATE.md`. Bảng `room_reward_conflicts` chưa có thì ghi "không có bảng".
6. **Review** `deployments-before.json` và `rollback-target.txt` (chỉ làm tham chiếu; xem chính sách ở đầu).
7. **Deploy thật:** `RELEASE_GATE_SHA="$SHA" P0_SHA="$SHA" bash tools/deploy/prod-candidate-5.sh`, nhập `y` rồi `DEPLOY`. Script preset công tắc trước deploy, ghi `cong-tac-before.json`, deploy, edge check (assert), `--verify-only`.
8. **Nếu deploy lỗi:** công tắc giữ OFF; xem `deployments-after-failed.txt`, chủ dự án quyết định. Không rollback nếu bản T09 đã phục vụ dù một phút.
9. **Ghi** `claude/prod-deploy-<ngày>.md`: version id, SHA, giờ UTC, người chạy, kết quả từng check, số test đã chạy.
10. **Quan sát 24h** (`wrangler tail` 2h đầu; kiểm mốc 6h và 24h).

## F. Edge check, xác minh sau deploy, nit còn mở

Edge check tự động của script (sai là exit khác 0): `GET /play/` 200; `POST /api/nv/0` anon 401; `GET /ws` 426; `/ws` upgrade anon 401; `/claude/ma-hoa-main-20261117.txt` không phải 200; 5 icon 200; với `QA_TEN/QA_MK`: login QA 200, `GET /api/toi` 200, `POST /api/nhip` 200/400/409.

- [ ] Xác nhận từ `wrangler deployments list` rằng 100% traffic ở một version chứa claim CAS (điều kiện tiên quyết trước mọi `--apply` đối soát). Chờ quá thời gian tối đa của request/DO.
- [ ] Dump Q1–Q5 lần hai (`after-*.json`) và so với bản trước. Hàng mới phải dump bổ sung.
- [ ] users/characters **không giảm**; không có hàng `room_reward_conflicts` bất thường tăng nhanh.
- [ ] Chưa kiểm được trước deploy: nhánh race thật và rollback `changes()` của claim CAS trên D1 (mới có test SQLite); phần DO/workerd của #114 (`room-reward-conflict-ledger-runtime.mjs`) cần `AUDIT_TOOL_MODULES` (miniflare + esbuild).
- [ ] Nit của review 27/11 chưa xử lý: (1) `tools/deploy/tat-nhanh.sh` ~dòng 53: một cảnh báo viết tiếng Việt không dấu; (2) `room-reward-reconcile.mjs:574` tìm đầu JSON bằng dòng bắt đầu `[`, có thể hỏng nếu wrangler in log `[wrangler:info]` trước JSON (chỉ làm dừng, không ghi sai); (3) `SAFE_ARG` từ chối đường dẫn config có ký tự ngoài tập cho phép (ví dụ tên thư mục có dấu); (4) `backend/test/test-registry.mjs` khẳng định `runtime.length == 43` sau khi #114 thêm một mục: xác nhận trong suite đầy đủ.

## G. Sau deploy (theo `PROD-DEPLOY-RUNBOOK.md`)

- 24h ổn: chủ dự án bật `uy-thac` qua tab Công tắc; reviewer-strong duyệt.
- Bật 16 khóa kinh tế từng khóa một, cách >= 30 phút, ghi log.
- QA A–G đầy đủ; T010 UI máy thật; gỡ `audit_ui_161111` sau QA.
- Weekly trên production: `REALM_ID` production không đặt, nên không bật weekly nếu chưa có quyết định realm của chủ dự án (T09-B14 chỉ áp cho staging).

## H. Contain và roll-forward (thay cho rollback)

- Trong 30 phút đầu: sai edge check hoặc dấu hiệu mất dữ liệu → `bash tools/deploy/prod-contain.sh` (gõ `CONTAIN`; tắt 16 khóa gồm `uy-thac`, không deploy, không đụng D1 khác), rồi hotfix từ `origin/main`.
- Chỉ đóng game khi có dấu hiệu mất dữ liệu.
- Công cụ đối soát `tools/ops/room-reward-reconcile.mjs`: mặc định dry-run; `--apply` cần đủ `--confirm-outbox-checked --confirm-claim-cas-deployed --grant-hash --receipt-hash --quarantine-hash --target <remote:uuid> --audit`, hai người duyệt độc lập và bằng chứng độc lập về outbox DO.
- `wrangler rollback` chỉ cho phép khi lịch sử deployments xác nhận CHƯA TỪNG có bản T09 phục vụ production; vẫn không hoàn tác D1/DO writes.

## I. Việc chặn deploy tính tới 27/11/2026

| # | Chặn | Người quyết định |
|---|---|---|
| 1 | Thiếu khóa HMAC `$HOME/.vltk-release-gate.key` và `vltk-release-gate.json` | Chủ dự án |
| 2 | Chưa có cửa sổ deploy và lệnh deploy | Chủ dự án |
| 3 | Migration production (`0029` và các tệp thiếu theo ledger) chưa áp | Chủ dự án (áp có kiểm soát) |
| 4 | `harness-gate verify` #114/#115 đã chạy 27/11 nhưng KHÔNG approve (verifier-a/b `changes`, xem `TASKS.md` T09-B13) | Đã tự quyết: concern là hardening công cụ đối soát/ghi sổ, fail-safe; không chặn deploy. Muốn approve sạch: sửa 5 concern rồi chạy lại verify |
| 5 | Production `REALM_ID` chưa quyết định cho weekly | Chủ dự án |
| 6 | GO-C3 / `3360`, A-F10, A-F11, A-F18, T09 Mức 3 | Chủ dự án (không chặn deploy T09 nhưng còn mở) |
| 7 | `BAO_CAO` payload/overlay | Đã xác minh 27/11: có trên máy này (mục J); chỉ cần đặt `BAO_CAO` khi chạy script |

### I.0 Đã xử lý: test đỏ `wrangler-config` từ #118 (merge #122, 27/11/2026)

`backend/test/wrangler-config.mjs:36` yêu cầu Worker game có đúng một trong `REALM_ID` (`ctc`|`phlt`) hoặc `REALM_COMPAT="1"`. #118 (`59b41d2`) thêm `REALM_ID = "ctc"` vào `backend/wrangler.staging.toml` mà giữ `REALM_COMPAT = "1"`, nên test trượt. Chủ dự án chọn hướng (a); #122 (`5d74288`) xóa đúng một dòng `REALM_COMPAT = "1"` khỏi staging. Runtime không đổi: khi có `REALM_ID` thì `REALM_COMPAT` bị bỏ qua (`backend/src/index.js:376`, `backend/src/phong/index.js:38`). Production `backend/wrangler.toml` không đổi (chỉ có `REALM_COMPAT = "1"`).

Còn lại: staging đang chạy bản từ #118 (có cả hai biến); #122 chỉ có hiệu lực ở lần deploy staging kế tiếp. Deploy staging lại nếu cần cấu hình khớp `main`.

## J. Kết quả kiểm tra chuẩn bị 27/11/2026 (chỉ đọc, không ghi production)

| Kiểm tra | Kết quả |
|---|---|
| `git rev-parse HEAD` = `origin/main` | `59bb756`, cây tracked sạch |
| `kiem-config-prod.mjs backend/wrangler.toml` | OK |
| Node | v25.9.0 (>= 22) |
| Công cụ: `rsync`, `shasum`, `tar`, `curl`, `mktemp` | đều có |
| Dung lượng trống ổ `C:` (`HOME` = `C:\Users\Admin`) | ~9,1 GB trống (ổ 97% đầy); đạt ngưỡng 6 GB nhưng sát: deploy-src + backup D1 + payload ~22993 + 2503 file; dọn trước khi chạy |
| `vltk-deploy-prod-*` cũ trong `HOME` | không có |
| `wrangler whoami` | đăng nhập OAuth `khoa.vnd92@gmail.com`, account `4717cdb4…`, khớp host `vltk-web.khoa-vnd92.workers.dev` |
| Payload `BAO CAO/tai-san-lon/payload-static-20461b7/assets` | 22993 file (đúng pin) |
| Overlay `overlay-media-80-100-162/assets` | 2503 file |
| Migration production (`d1 migrations list vltk-web --remote`) | **chỉ còn `0029_room_reward_conflicts.sql` chưa áp.** Kế hoạch cũ `PROD-MIGRATION-PLAN-20261118.md` (thiếu `0007, 0009–0019, 0028`) đã lỗi thời |
| Lịch sử deployments production | `c6b7ee4e … 56199fdc (22/11 09:20Z), fef29f30 (22/11 16:02Z)`; không có version chứa T09 |
| `$HOME/.vltk-release-gate.key`, `$HOME/vltk-release-gate.json` | **không có** (chặn: `prod-candidate-5.sh` sẽ dừng ở `kiemReleaseGate`) |

Hệ quả:
- `rollback-target.txt` mà script sinh ở bước 5 sẽ là **`fef29f30`**, không phải `56199fdc`. Các tài liệu ghi `56199fdc` là mốc hiện hành đã sai.
- Điều kiện "chưa từng có bản T09 phục vụ production" hiện đúng theo lịch sử deployments. Ngay khi bản T09 đầu tiên phục vụ (dù một phút), chính sách roll-forward-only có hiệu lực.
- Lần deploy 22/11 23:02 (UTC+7) chạy `npx wrangler deploy` trực tiếp từ cây `main` `c8e63da`, không qua `prod-candidate-5.sh` (không release gate, không backup D1 theo script, không preset công tắc). Nên chạy lần này đúng qua script.
- Chưa chạy `DRY=1 prod-candidate-5.sh`: nó dừng ở release gate khi chưa có khóa HMAC, và bước dựng `deploy-src` copy ~25 000 file (~6 GB) vào `HOME` trên ổ sắp đầy.
