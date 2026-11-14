# Bàn giao map và NPC server1

Nhánh phase/server1-map-npc-drop. Hai thành Đại Lý 162 và Dương Châu 80 dùng bản đồ và NPC lấy từ dữ liệu gốc. Bãi luyện vẫn dùng bố cục gọn của web. Những map có cấp quái tự động cố định lấy cấp theo server1. Các profile chưa xác minh giữ cấu hình web. Chi tiết đối chiếu và danh sách kiểm tra từng phase nằm trong MAP-SERVER1-IMPLEMENTATION.md.

## Kiểm tra trong game

- Đại Lý. Kiểm tra Xa phu, Võ Lâm Truyền Nhân, Mạc Sầu nhận thư, thợ rèn, tạp hóa và dược điếm.
- Dương Châu. Kiểm tra Xa phu, Võ Lâm Truyền Nhân, thợ rèn, tạp hóa, dược điếm và lời thoại tiền trang. Script tiền trang có lời chào và mục kết thúc. Rương và đổi tiền chưa được gán cho NPC này.
- Dược điếm. Hai thành dùng Sale 99. Nhánh Xạ hương chỉ hiện tại Dương Châu khi task 10 là 10250 và chưa có vật phẩm 142. Mua tốn 500 lượng. Thuốc giải độc giảm lượng độc hiện tại.
- Cửa hàng. Kiểm tra Sale 4/5 ở Dương Châu và 16/17 ở Đại Lý. Món trùng tên có thể khác hệ theo mã hàng. Giá mua 1 và giá bán lại 3000 của thuốc đặc biệt đã được tái hiện trong engine server1.
- Bãi luyện. Đối chiếu cấp hiển thị, điều kiện vào bãi, hệ quái và bảng rơi với hồ sơ nguồn.

## Dựng lại và triển khai

README-CHECKPOINT.md ghi lệnh sinh bản đồ, công cụ công bố và kiểm tra. Chạy cả hai publisher với --kiem rồi kiểm catalog cửa hàng với --kiem. Chạy các test backend bằng node --import ./backend/test/register.mjs backend/test/<tên>.mjs. Dùng tools/kiem/cua-hang-thanh.mjs, tools/kiem/duoc-diem.mjs và hai công cụ kiểm map để kiểm trên Chromium.

Checkout cần tài nguyên nền từ bản web đầy đủ. Chép bổ sung các tệp còn thiếu trong assets và giữ các tệp đã có trên nhánh. Không dùng thư mục làm việc đang sửa dở để deploy trực tiếp. Cấu hình staging trỏ D1/R2/Worker riêng. Kiểm tên Worker, tài nguyên và binding trước khi chạy Wrangler. Tắt TEST_MODE và cổng QA trên bản phát hành. Không chạy migration từ cấu hình production khi kiểm staging.

Production đang chạy bản 064bfa17-0ffe-488f-8c7e-3d9a3d2b3f6e tại thời điểm bàn giao. Muốn đưa phase lên production cần đối chiếu và tích hợp các thay đổi chiến đấu của bản đang phục vụ trước khi thay Worker. Ghi phiên bản đang chạy bằng wrangler deployments status, chạy deploy --dry-run, sau đó mới deploy. Kiểm URL /play, catalog cửa hàng, dữ liệu NPC và ô bản đồ. Xác minh luồng đăng nhập và đổi map bằng tài khoản thử trên môi trường tương ứng. Nếu có lỗi phát hành, dùng wrangler rollback <version-id> trên đúng cấu hình Worker. Rollback Worker không hoàn tác dữ liệu D1.

## Các phần còn mở

Chu Tiên Trấn, Vân Nhi, các bước chiến đấu Mạc Sầu và Ninh Tướng Quân, thưởng tổ đội và kinh nghiệm chiêu 120, các NPC chưa nối, một số chức năng vật phẩm, thuế thành và nhánh rơi đặc biệt. Bản phase này chưa đạt toàn bộ mục tiêu.
