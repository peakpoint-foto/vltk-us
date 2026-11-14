# Phase E2b — bảo mật request và đăng xuất

## Phạm vi chuẩn bị phát hành

Origin và Content-Type được kiểm chính xác cho thao tác ghi. API portal yêu cầu Origin cùng nguồn hoặc bằng chứng trình duyệt same-origin; không chấp nhận null, nguồn ngoài hoặc same-site. API đăng nhập/đăng ký game giữ tương thích JSON không Origin cho client cũ, giới hạn riêng16KiB. Nội dung portal giới hạn512KiB khi đọc luồng và130000 ký tự; bài100000 ký tự tiếng Việt vẫn hợp lệ. JSON phải là object, UTF-8 hợp lệ; lỗi dữ liệu trả400/413/415, lỗi hệ thống trả503 chung.

Sửa trường bài viết và type kế thừa để không lọt tới lỗi500. Không đưa chi tiết D1 hoặc nội dung request vào lỗi công khai/log bất ngờ. Quyền editor, publish, upload và audit được kiểm thêm.

Đăng xuất game trước đây không gửi JSON và nuốt lỗi nên có thể chỉ rời giao diện mà phiên trên máy chủ còn hiệu lực. Nay gửi JSON, chờ thu hồi phiên thật, giữ trạng thái đăng nhập khi lỗi và hiện thông báo thử lại. Cho phép POST đăng xuất khi bảo trì sau kiểm xác thực; các API gameplay khác vẫn chịu bảo trì. Staging cho đọc màn chọn nhân vật nhưng chặn mọi thao tác ghi gameplay và WebSocket.

## Cô lập và kiểm chứng trước deploy

Nhánh `codex/portal-security` bắt đầu từ game7b85c2b, đồng bộ đúng runtime portal production51249cd0 vào baseline360c7c0. Không lấy main.js đang sửa song song ở checkout gốc. Gói phát hành giữ Phong/PveWorld, migration tags và cấu hình hiện hành. Chỉ12 đường dẫn runtime/config được phép overlay từ Git đã commit; nguồn còn lại đối chiếu baseline. Metadata/SVG không có trong Git phải khớp byte với production hiện tại. Raster/font/sound/SPR không có trong Git được giữ nhưng gate này không rehash chúng.

82/82 test local đạt, dùng `node --import ./backend/test/register.mjs --test portal/test/*.test.mjs`. Chạy thiếu loader sẽ lỗi JSON import; đó không phải cách chạy bộ test này. Gate integrity riêng100% dòng,92,59% nhánh; không suy diễn tỷ lệ cho cả dự án. Evidence giữ RED và GREEN cho các lỗ hổng phát hiện trong review. Runtime đã review độc lập; công cụ phát hành được kiểm tiếp trước sử dụng.

Chưa deploy tại checkpoint nguồn này. Cần nghiệm thu trình duyệt staging, commit/deploy phase, xác minh production và khóa tài khoản vận hành trong finally. Không có migration mới, không xuất bản tám draft. Mục tiêu tổng thể vẫn gồm cache/SEO, mở rộng wiki, adapter game, accessibility, hiệu năng và rollback.
