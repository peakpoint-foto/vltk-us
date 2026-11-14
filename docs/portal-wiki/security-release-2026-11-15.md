# Phase E2b — bảo mật request và đăng xuất

## Phạm vi chuẩn bị phát hành

Origin và Content-Type được kiểm chính xác cho thao tác ghi. API portal yêu cầu Origin cùng nguồn hoặc bằng chứng trình duyệt same-origin; không chấp nhận null, nguồn ngoài hoặc same-site. API đăng nhập/đăng ký game giữ tương thích JSON không Origin cho client cũ, giới hạn riêng16KiB. Nội dung portal giới hạn512KiB khi đọc luồng và130000 ký tự; bài100000 ký tự tiếng Việt vẫn hợp lệ. JSON phải là object, UTF-8 hợp lệ; lỗi dữ liệu trả400/413/415, lỗi hệ thống trả503 chung.

Sửa trường bài viết và type kế thừa để không lọt tới lỗi500. Không đưa chi tiết D1 hoặc nội dung request vào lỗi công khai/log bất ngờ. Quyền editor, publish, upload và audit được kiểm thêm.

Đăng xuất game trước đây không gửi JSON và nuốt lỗi nên có thể chỉ rời giao diện mà phiên trên máy chủ còn hiệu lực. Nay gửi JSON, chờ thu hồi phiên thật, giữ trạng thái đăng nhập khi lỗi và hiện thông báo thử lại. Cho phép POST đăng xuất khi bảo trì sau kiểm xác thực; các API gameplay khác vẫn chịu bảo trì. Staging cho đọc màn chọn nhân vật nhưng chặn mọi thao tác ghi gameplay và WebSocket.

## Cô lập và kiểm chứng trước deploy

Nhánh `codex/portal-security` bắt đầu từ game7b85c2b, đồng bộ đúng runtime portal production51249cd0 vào baseline360c7c0. Không lấy main.js đang sửa song song ở checkout gốc. Gói phát hành giữ Phong/PveWorld, migration tags và cấu hình hiện hành. Chỉ12 đường dẫn runtime/config được phép overlay từ Git đã commit; nguồn còn lại đối chiếu baseline. Metadata/SVG không có trong Git phải khớp byte với production hiện tại. Raster/font/sound/SPR không có trong Git được giữ nhưng gate này không rehash chúng.

82/82 test local đạt, dùng `node --import ./backend/test/register.mjs --test portal/test/*.test.mjs`. Chạy thiếu loader sẽ lỗi JSON import; đó không phải cách chạy bộ test này. Gate integrity riêng100% dòng,92,59% nhánh; không suy diễn tỷ lệ cho cả dự án. Evidence giữ RED và GREEN cho các lỗ hổng phát hiện trong review. Runtime đã review độc lập; công cụ phát hành được kiểm tiếp trước sử dụng.

## Nghiệm thu staging

Runtime commit581a7d9 đã deploy staging version4a5c9718-c619-4cd1-9599-d2fb7dde2c8a. Chính artifact phát hành đạt82/82 test. Gate đối chiếu414 tệp nguồn/metadata còn lại;12 đường dẫn overlay khớp blob Git. Không rehash toàn bộ media.

Trình duyệt thật đạt24 tình huống: Origin, MIME, body, type/URL/quyền, bài100000 ký tự tiếng Việt chỉ lưu nháp và guest404, ảnh giả, multipart quá lớn, lỗi mạng/bảo trì khi đăng xuất, đăng xuất thành công và cookie cũ401. Không pageerror.21 kiểm tra chỉ đọc đạt; hash main/net/helper/CMS khớp artifact.8 probe riêng gồm request lỗi và phiên của tài khoản vận hành cũng đạt. Mỗi lần sử dụng tài khoản đều có finally khóa, xóa editor và thu hồi phiên.

Đã rollback Worker staging về a66e0fb1 rồi phục hồi4a5c9718 ở100% traffic. Wiki trả200 trong rollback, toàn bộ revision head/token và tổng lịch sử D1 trước/sau không đổi. Không rollback schema; tài khoản kiểm thử khóa trước diễn tập. Đây là diễn tập Worker staging, không phải khôi phục DB production.

## Production đã triển khai

Production version `c72968c6-3f34-46cf-9f57-c8538baffdf0`, cùng artifact runtime581a7d9; commit kiểm staging/rollback b40ae5d.21 kiểm tra trang/API/hash và8 kiểm tra request/phiên trên production đều đạt. Cookie cũ sau đăng xuất trả401. main.js/net.js có thay đổi có chủ đích cho đăng xuất; không gọi chúng là không đổi so với phase trước.

Production vẫn8 tài khoản,4 nhân vật,24 bài và18 published;8 revision đầu cẩm nang vẫn draft. Staging thêm đúng1 bài fixture100000 ký tự, không thêm tài khoản/nhân vật, không thêm bài published. Tài khoản vận hành cả hai môi trường đã khóa, admin0/editor0, không nhân vật. Audit ghi từ17:00UTC ngày14/11 được quét với mật khẩu tài khoản vận hành và chuỗi cookie; không có kết quả. Kiểm local bổ sung xác nhận audit không chứa plaintext request; không suy diễn thành kiểm mọi log trên Cloudflare.

Có backup private mới với hash evidence, không có migration mới, không xuất bản tám draft. Mục tiêu tổng thể vẫn gồm cache/SEO, mở rộng wiki, adapter game, accessibility, hiệu năng và nghiệm thu vận hành tiếp. Phase này hoàn tất trong phạm vi request/CMS/upload/đăng xuất đã kiểm; không phải chứng nhận bảo mật toàn hệ thống game.
