# Bàn giao phase lưu vị trí và triển khai staging

Nhánh `audit/sn-mcv-combat-budget`. Commit `bfd663a` giữ tọa độ và bãi đã lưu khi người chơi gọi PUT nhân vật. Ca hồi quy trước sửa nằm ở `79961ed`. `viTri.c` vẫn lưu được khi client gửi cùng bãi đã lưu. PUT quản trị giữ đường sửa riêng hiện có. Khi thoát giữa hai nhịp, lần vào sau bắt đầu từ vị trí ở nhịp cuối đã được chấp nhận. Luồng thoát hiện gửi `s:null`.

## Kiểm lại phase

Chạy trong `backend/test` với Node 25 và `node --import ./register.mjs <tên>.mjs`. Trên bản xuất từ index Git, `put-position` đạt 5 nhóm, `zone-authority` đạt 8 và `qc-removal` đạt 5. Hai reviewer đã kiểm. Bản Git loại các sửa song song chưa commit ở `backend/src/api/nhip.js`, `backend/src/npc-luck.js` và `src/game/main.js`.

## Trạng thái Cloudflare

Wrangler đã đọc được staging `vltk-web-staging` qua `backend/wrangler.staging.toml`. Phiên bản đang phục vụ là `7ceed6cc-5fbf-43b3-b7b1-6b08ff8e581f`. Danh sách migration remote còn `0007_nhat_ky.sql` tới `0011_activity_atomic.sql`. Dãy migration staging hiện kết thúc ở 0011. Các migration vị trí receipt, checkpoint, index retention và bảng lịch dọn nằm ở `portal/migrations/0010`–`0013` và cần đối chiếu theo nội dung, vì số thứ tự giữa hai thư mục trùng nhau.

Wrangler dry-run dùng thư mục làm việc hiện tại đã đếm 40.688 tệp. Cấu hình Assets lấy cả thư mục gốc, bao gồm đầu vào ngoài Git. Bản xuất Git đủ cho test server, còn bộ Assets đầy đủ cần đóng gói riêng. Chưa upload phiên bản mới và chưa áp migration lên D1 remote.

## Tiếp tục staging

1. Dựng gói phát hành từ commit, bổ sung bộ Assets đầy đủ theo danh mục được duyệt. So lại danh mục Assets, tệp vượt giới hạn, dữ liệu nội bộ và hash. Xác nhận gói Workers của staging hỗ trợ số tệp thực tế.
2. Xuất bản sao staging D1 ra ngoài repo và thử khôi phục. Đối chiếu schema remote với code và thử thứ tự migration trên bản sao. Giữ dữ liệu receipt cũ, kiểm các bảng và chỉ mục mới trước khi chuyển lưu lượng.
3. Chạy `wrangler deploy --dry-run --config backend/wrangler.staging.toml` từ gói đã kiểm, rồi dùng cùng cấu hình để deploy staging. Ghi version ID và kiểm HTTP, Assets, D1, WebSocket, đăng xuất/nối lại, lưu vị trí, sinh quái, hạ quái và nhận EXP một lần. Giữ lịch retention tắt cho đến khi kiểm tải và chuyển đổi dữ liệu xong.
4. Nếu phải lùi, kiểm khả năng đọc dữ liệu Durable Object trước khi đổi Worker. Receipt control phiên bản 2 có thể khiến bản cũ từ chối đọc. Bảo toàn dữ liệu và dùng bản sửa tiến khi phiên bản lùi không tương thích. Version staging cũ là mốc đối chiếu, chưa được xác nhận là bản rollback an toàn.

Goal vẫn mở ở quyền vị trí qua nhịp, cổng bản đồ, mô phỏng quái, tầm đánh, kỹ năng, tải dài, retention và kiểm phát hành online. Thứ tự triển khai ở `docs/DEPLOY-KIEM-PHAT-HANH.md`.
