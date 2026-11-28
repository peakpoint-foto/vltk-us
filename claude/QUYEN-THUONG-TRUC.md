# QUYỀN THƯỜNG TRỰC CHO PHIÊN CLAUDE — vltk-us

Có hiệu lực **từ commit merge vào `main`**. Chủ dự án đã giao quyền merge cho phiên agent ngày 28/11/2026 ("tự điều phối để hoàn thiện cho repo, agent có thể merge, update cho tài liệu"); phiên agent được tự merge chính file này. Mục đích: chạy một mạch, không hỏi lại những việc đã chốt.

## Được tự làm (không cần hỏi)
- Làm việc trên nhánh MỚI `fix|feat|docs|test|chore|refactor/<slug>` từ `origin/main` mới (`git fetch origin main` rõ ràng); một commit mỗi việc; mở PR.
- Squash merge PR khi: CI `test` và `gate` xanh, VÀ PR thuộc một trong: chỉ docs/md (T0); T1/T2 không chạm `sensitivePaths`, không đụng `backend/wrangler*.toml`, `_headers`, migration, public API/route.
- T1/T2 mà `harness-gate verify` không chạy được trong container: vẫn merge khi CI xanh, ghi "chưa verify" trong TASKS và handoff; chủ dự án chạy verify bù trên máy có verifier. **T3 vẫn bắt buộc cả hai verifier approve.**
- **Ngoại lệ bắt buộc verify (không dùng luật trên):** thay đổi chạm `tools/ops/`, `tools/deploy/`, `backend/migrations/`, `portal/migrations/`, `backend/schema.sql`, `backend/src/` (T3 theo `harness/policy.json`) phải có **hai verifier độc lập approve**; verify không chạy được thì dừng, ghi handoff, không merge.
- Sửa cấu hình repo tối thiểu để CI/merge đúng (ví dụ nhánh mặc định GitHub), ghi lại trong handoff.
- Đóng PR đã bị PR khác thay thế hoặc có bản tương đương trên `main` (bằng chứng ghi trong bảng dọn).
- Thay rebase bằng nhánh mới `<tên>-r2` + cherry-pick; không force-push.
- Ghi kết quả vào TASKS/`claude/`; cuối phiên mở một PR `HANDOFF-<ngày>.md` và merge theo luật trên.

## Gặp chỗ bị chặn
Ghi vào mục "Việc của chủ dự án" trong handoff rồi làm việc kế tiếp. Không dừng hỏi, không lách chặn (proxy, quyền).

## Cấm cứng (không có ngoại lệ)
Deploy production; gõ `DEPLOY`/`CONTAIN`; sửa dữ liệu staging/prod; chạy migration lên production; force-push; sửa `backend/wrangler.toml`, `_headers`; thêm dependency; merge PR A-F18 trước deploy T09; xóa nhánh/PR ngoài danh sách đã duyệt.

## Dọn nhánh
Proxy cloud chặn xóa nhánh; đã chạy trên máy chủ dự án. Dùng `tools/ops/xoa-nhanh.sh` (dry-run mặc định, `APPLY=1` để xóa; chỉ xóa khi tip còn đúng SHA đã lưu; lệnh khôi phục ghi trong file). **Trước khi xóa, nhánh mặc định GitHub phải là `main`** (đã đổi 28/11/2026); danh sách 84 nhánh đã kiểm: 24 tip là ancestor của `main`, 60 tip khớp head OID của PR đã squash-merge, 0 rủi ro.

## Bước deploy chỉ chủ dự án làm
Khóa release gate, cửa sổ, quyết `REALM_ID` production, gõ `DEPLOY`. Lệnh: `claude/PROD-DEPLOY-LENH-20261128.md`. SHA lấy lúc chạy: `SHA=$(git rev-parse origin/main)`.

## Cập nhật 28/11/2026
- Audit toàn diện: `claude/AUDIT-GIT-20261128.md`. Đã sửa: nhánh mặc định GitHub → `main`; lệnh verify đúng base (`1aa04f4^`); guard `realpathSync`; CI chạy test trên `push main`; `tools/ops/` + `tools/deploy/` là T3.
- Còn chờ chủ dự án: cấp credential cho `omp` để chạy `harness-gate verify`; deploy production; quyết `REALM_ID`; cấp quyền xóa nhánh nếu chưa chạy `APPLY=1`.
