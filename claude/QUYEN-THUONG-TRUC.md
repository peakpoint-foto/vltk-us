# QUYỀN THƯỜNG TRỰC CHO PHIÊN CLAUDE — vltk-us

Có hiệu lực **chỉ khi chủ dự án tự merge file này vào `main`**. Phiên Claude không tự merge file này. Mục đích: chạy một mạch, không hỏi lại những việc đã chốt.

## Được tự làm (không cần hỏi)
- Làm việc trên nhánh MỚI `fix|feat|docs|test|chore|refactor/<slug>` từ `origin/main` mới (`git fetch origin main` rõ ràng); một commit mỗi việc; mở PR.
- Squash merge PR khi: CI `test` và `gate` xanh, VÀ PR thuộc một trong: chỉ docs/md (T0); T1/T2 không chạm `sensitivePaths`, không đụng `backend/wrangler*.toml`, `_headers`, migration, public API/route.
- T1/T2 mà `harness-gate verify` không chạy được trong container: vẫn merge khi CI xanh, ghi "chưa verify" trong TASKS và handoff; chủ dự án chạy verify bù trên máy có verifier. **T3 vẫn bắt buộc cả hai verifier approve.**
- Đóng PR đã bị PR khác thay thế hoặc có bản tương đương trên `main` (bằng chứng ghi trong bảng dọn).
- Thay rebase bằng nhánh mới `<tên>-r2` + cherry-pick; không force-push.
- Ghi kết quả vào TASKS/`claude/`; cuối phiên mở một PR `HANDOFF-<ngày>.md` và merge theo luật trên.

## Gặp chỗ bị chặn
Ghi vào mục "Việc của chủ dự án" trong handoff rồi làm việc kế tiếp. Không dừng hỏi, không lách chặn (proxy, quyền).

## Cấm cứng (không có ngoại lệ)
Deploy production; gõ `DEPLOY`/`CONTAIN`; sửa dữ liệu staging/prod; chạy migration lên production; force-push; sửa `backend/wrangler.toml`, `_headers`; thêm dependency; merge PR A-F18 trước deploy T09; xóa nhánh/PR ngoài danh sách đã duyệt.

## Dọn nhánh
Proxy cloud chặn xóa nhánh. Dùng `tools/ops/xoa-nhanh.sh` (dry-run mặc định, `APPLY=1` để xóa; chỉ xóa khi tip còn đúng SHA đã lưu; lệnh khôi phục ghi trong file).

## Bước deploy chỉ chủ dự án làm
Khóa release gate, cửa sổ, quyết `REALM_ID` production, gõ `DEPLOY`. Lệnh: `claude/PROD-DEPLOY-LENH-20261128.md`. SHA lấy lúc chạy: `SHA=$(git rev-parse origin/main)`.
