# HANDOFF MỚI NHẤT — vltk-us (cập nhật 28/11/2026)

Từ 28/11/2026, file này là bàn giao hiện hành (theo `AGENTS.md`); các `HANDOFF-<ngày>.md` cũ chỉ để tra cứu lịch sử.

## Trạng thái

- `main` = `5a90487` (#142). Trong ngày đã merge: #135 `608a643`, #136 `1aa04f4`, #141 `088222e`, #142 `5a90487`.
- Nhánh mặc định GitHub = `main` (trước là `codex/candidate-0-20261115`).
- Đã xoá 85 nhánh: 84 theo danh sách #138 (24 ancestor + 60 khớp head OID PR đã squash, 0 rủi ro) + `codex/candidate-0`; bật `delete_branch_on_merge`; còn **51 nhánh** (52 tính cả nhánh docs #143 đang mở).
- Production vẫn chạy bản không có T09 (`fef29f30`); **chưa deploy** bản hiện tại.
- PR **#143** (docs: README + handoff cuối) đang mở, **chưa merge** — xem mục Chặn.

## Đã làm (28/11/2026)

1. **Audit git toàn diện** → `claude/AUDIT-GIT-20261128.md` (báo cáo + phụ lục việc đã sửa).
2. **Sửa nền (#142):**
   - 6 guard entrypoint dùng `realpathSync` (macOS `/var` → `/private/var` làm script silent no-op; `test-registry` từng đỏ 297/298).
   - CI `test.yml` chạy thêm trên `push: main`.
   - `tools/ops/`, `tools/deploy/` vào `sensitivePaths` (T3).
   - 5 điểm hardening #136 (T09-B17): evidence `quarantine`; mã thoát **3** khi đã gửi lệnh ghi D1 mà audit lỗi (mọi nhánh, kể cả throw); non-Error fallback; header `--target <token>`; test persistTo/exit-code.
3. **Quyền thường trực (#141):** `claude/QUYEN-THUONG-TRUC.md` — T3 (ops/deploy/migration/backend) bắt buộc 2 verifier, không dùng luật merge-khi-verify-không-chạy.
4. **Tài liệu:** TASKS T09-B16/T09-B17/AUDIT-GIT; `claude/PROD-DEPLOY-LENH-20261128.md` cập nhật trạng thái; README (trong #143).
5. **Dọn máy cục bộ:** xoá `.git/refs/.DS_Store` (fsck sạch), `git worktree prune`, cập nhật worktree `vltk-us-c4` lên `main` `5a90487`, chuyển `claude/` untracked sang `review-scratch/claude-local-backup/`, ignore `audit-scratch/`, `review-scratch/`, `*.pen`.

## Bằng chứng

- `npm test` (macOS, worktree sạch `5a90487`): **298 đạt / 0 trượt / 37 bỏ qua**.
- `node --import ./backend/test/register.mjs backend/test/room-reward-reconcile.mjs`: **55 đạt / 0 trượt**.
- PR #141, #142: `gate` + `test` xanh trước khi billing chặn.
- `node tools/harness-gate.mjs check origin/main` trên #142: `tier=T3 files=12`, không file cấm.

## Chặn (chủ dự án phải xử lý)

1. **GitHub Actions billing** — từ 11:06 UTC 28/11, mọi run mới (push và PR) không khởi động; annotation GitHub:
   > "The job was not started because recent account payments have failed or your spending limit needs to be increased. Please check the 'Billing & plans' section in your settings."
   Vì vậy CI của PR #143 đỏ dù chỉ đổi docs. **Cần xử lý Billing & plans rồi re-run CI #143**; sau đó CI `push main` sẽ tự chạy.
2. **`harness-gate verify`** — `omp models` trả "No models available"; verifier-a gpt-6.2-sol và fallback gpt-6.1-sol đều `code=1`. Cần cấp credential cho `omp`, rồi chạy:
   ```bash
   git switch -c fix/verify-t09-b13 origin/main
   node tools/harness-gate.mjs verify '1aa04f4^' </dev/null
   ```
   (Base đúng là `1aa04f4^`; `1a00044^` là commit #114, diff 565.246 ký tự → gate thoát 2.)
3. **Deploy production** — khóa release gate, cửa sổ deploy, quyết `REALM_ID`, áp migration `0029`, gõ `DEPLOY` theo `claude/PROD-DEPLOY-LENH-20261128.md`. Lấy `SHA=$(git rev-parse origin/main)` tại lúc chạy.
4. **51 nhánh còn lại** — cần quyết từng nhóm: 4 `claude/*` (một nhánh 106 patch mới), `hotfix/prod-do-shim-20261118` (61), `feat/ui-v5` (104), `chore/g0-harness` (94), `archive/*` (8, giữ), các nhánh docs đã merge.

## Việc kế tiếp (thứ tự)

1. Billing & plans → re-run CI PR #143 → merge (docs T0).
2. Cấp credential `omp` → chạy verify bù `1aa04f4^`.
3. Deploy theo runbook (sau khi có release gate + cửa sổ).
4. Duyệt/đóng 51 nhánh còn lại; xoá các nhánh docs đã merge.
