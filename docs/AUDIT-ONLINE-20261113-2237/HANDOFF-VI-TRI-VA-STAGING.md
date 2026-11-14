# Bàn giao phase lưu vị trí và triển khai staging

Nhánh `audit/sn-mcv-combat-budget`. Commit `bfd663a` giữ tọa độ và bãi đã lưu khi người chơi gọi PUT nhân vật. Ca hồi quy trước sửa nằm ở `79961ed`. `viTri.c` vẫn lưu được khi client gửi cùng bãi đã lưu. PUT quản trị giữ đường sửa riêng hiện có. Khi thoát giữa hai nhịp, lần vào sau bắt đầu từ vị trí ở nhịp cuối đã được chấp nhận. Luồng thoát hiện gửi `s:null`.

## Kiểm lại phase

Chạy trong `backend/test` với Node 25 và `node --import ./register.mjs <tên>.mjs`. Trên bản xuất từ index Git, `put-position` đạt 5 nhóm, `zone-authority` đạt 8 và `qc-removal` đạt 5. Hai reviewer đã kiểm. Bản Git loại các sửa song song chưa commit ở `backend/src/api/nhip.js`, `backend/src/npc-luck.js` và `src/game/main.js`.

## Trạng thái Cloudflare

Staging `vltk-web-staging` đã triển khai thành công qua `backend/wrangler.staging.toml`, version `97e5d722-c380-43e2-a141-d76f46e497b4`. URL là https://vltk-web-staging.khoa-vnd92.workers.dev. Version trước là `7ceed6cc-5fbf-43b3-b7b1-6b08ff8e581f`.

Đã xuất D1 vào `C:/Users/Admin/AppData/Local/Temp/vltk-staging-before-bfd663a.sql` và khôi phục thử SQLite thành công, đếm một nhân vật. Backup chứa dữ liệu tài khoản và được giữ ngoài Git. Đã áp năm migration staging 0007–0011, rồi thực thi các file portal 0009_tong_kim, 0010_room_reward_positions, 0011_room_reward_checkpoints, 0012_room_reward_retention, 0013_room_reward_retention_job. Mỗi lệnh exit 0. Các file portal thực thi trực tiếp chưa được ghi vào lịch sử migration staging. Khi chạy lại phải đối chiếu theo nội dung vì số thứ tự trùng nhau.

Dry-run ban đầu exit 0, đếm 40.688 tệp ở workspace. Gói deploy thực tế dựng tại `C:/Users/Admin/AppData/Local/Temp/vltk-budget-stage-0000290a47c5473d9f790222b251937d` bằng checkout-index, bổ sung assets đầy đủ cùng index.html/game.html và cấu hình staging. Wrangler đếm 24.358 tệp, upload 9 asset thay đổi và dùng lại 23.082 asset. Worker 2985,79 KiB, gzip 450,61 KiB, startup 9 ms. Deploy exit 0. Ba file sửa song song được loại khỏi gói bằng checkout-index.

HTTP sau deploy đạt sáu probe. `/` và `/play` trả 200, `/api/toi` trả 401, `/api/ws?zone=319` thiếu Upgrade trả 426, JS quái chung và full map index trả 200 và khớp byte với gói. Cả sáu có CSP. Kiểm combat có đăng nhập, restart DO và EXP trên edge vẫn cần chạy tiếp. Cấu hình staging không khai cron retention và công tắc retention chưa bật.

## Tiếp tục staging

1. Dựng gói phát hành từ commit, bổ sung bộ Assets đầy đủ theo danh mục được duyệt. So lại danh mục Assets, tệp vượt giới hạn, dữ liệu nội bộ và hash. Xác nhận gói Workers của staging hỗ trợ số tệp thực tế.
2. Xuất bản sao staging D1 ra ngoài repo và thử khôi phục. Đối chiếu schema remote với code và thử thứ tự migration trên bản sao. Giữ dữ liệu receipt cũ, kiểm các bảng và chỉ mục mới trước khi chuyển lưu lượng.
3. Chạy `wrangler deploy --dry-run --config backend/wrangler.staging.toml` từ gói đã kiểm, rồi dùng cùng cấu hình để deploy staging. Ghi version ID và kiểm HTTP, Assets, D1, WebSocket, đăng xuất/nối lại, lưu vị trí, sinh quái, hạ quái và nhận EXP một lần. Giữ lịch retention tắt cho đến khi kiểm tải và chuyển đổi dữ liệu xong.
4. Nếu phải lùi, kiểm khả năng đọc dữ liệu Durable Object trước khi đổi Worker. Receipt control phiên bản 2 có thể khiến bản cũ từ chối đọc. Bảo toàn dữ liệu và dùng bản sửa tiến khi phiên bản lùi không tương thích. Version staging cũ là mốc đối chiếu, chưa được xác nhận là bản rollback an toàn.

Goal vẫn mở ở quyền vị trí qua nhịp, cổng bản đồ, mô phỏng quái, tầm đánh, kỹ năng, tải dài, retention và kiểm phát hành online. Thứ tự triển khai ở `docs/DEPLOY-KIEM-PHAT-HANH.md`.
