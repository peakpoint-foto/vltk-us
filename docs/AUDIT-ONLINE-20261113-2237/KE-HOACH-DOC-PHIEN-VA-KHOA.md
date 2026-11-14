# Kế hoạch đọc phiên và khóa tài khoản cùng snapshot

Mục tiêu: giảm một lượt đọc D1 trên mỗi request có phiên hợp lệ, giữ việc kiểm khóa và thu hồi phiên ở mỗi request. Spec: KHAC-PHUC-QUAI-THUONG.md và các report tải 100 người ở PROFILE-100-VA-KE-HOACH-DON-DO-DAT.md.

Hiện nguoiDung trong backend/src/util.js đọc users + portal_account_versions rồi đọc khoa_tk riêng. Profile 100 trước đó ghi 3.900 lần cho mỗi câu (trung bình chờ API 89,51 ms và 43,79 ms). Hai đọc này chỉ phục vụ quyết định xác thực; khóa và version có thể đọc trong một SELECT JOIN theo khóa chính. Không cache dữ liệu quyền hoặc bỏ kiểm phiên. Thời gian API là thời gian chờ chồng lấp, không cộng thành thời gian thực hoặc hứa mức tăng throughput.

- [x] Thêm backend/test/auth-snapshot.mjs dùng schema thật và cookie ký local: tài khoản thường/admin, version mặc định, thu hồi, khóa vĩnh viễn/có hạn/hết hạn, cập nhật khóa/version ngay lần gọi kế tiếp, lỗi DB, không lộ cột khóa, cookie không hợp lệ không đọc DB. Đếm một SELECT cho xác thực hợp lệ và chạy RED trên hai đọc hiện tại; commit checkpoint test trước sửa.
- [x] Sửa duy nhất nguoiDung trong util.js để LEFT JOIN khoa_tk cùng bảng version. Giữ phân biệt không có hàng khóa với den=NULL, kiểm so sánh hạn bằng UTC hiện có, trả đúng bốn trường cũ. Mỗi lần xác thực vẫn có truy vấn mới.
- [x] Chạy unit mới và session-security, ws-security, permission-matrix; export Git index riêng rồi chạy ws-runtime. Review code/JS và bảo mật/SQL trước commit.
- [x] Profile 100 cùng harness nếu các kiểm an toàn đạt. Ghi số SELECT/nhịp, đủ hoặc thiếu số vòng và hash. Không đổi tiêu chí đạt. Ghi bàn giao local; luồng kia giữ quyền deploy staging. Goal/các gate khác không được đóng bằng thay đổi này.

Không sửa phần portal kiểm khóa lần nữa, không sửa cách đăng nhập/phát hành cookie, không thay cấu hình schema, và không gom/cache các request xác thực. Các thay đổi NPC trong working tree do chat khác sở hữu.

Đã hoàn tất các bước: RED 8bd8d13, GREEN 67027d1; unit và runtime đạt, ba review thông qua. Profile 100 vẫn failed (38/60 vòng); không đóng gate tải. Bằng chứng và bàn giao ở KHAC-PHUC-DOC-PHIEN-VA-KHOA.md.
