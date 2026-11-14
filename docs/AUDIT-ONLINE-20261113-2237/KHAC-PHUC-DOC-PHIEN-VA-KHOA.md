# Đọc phiên và khóa tài khoản cùng snapshot

## Kết quả

`nguoiDung` trong backend/src/util.js hiện đọc users, version phiên và khóa tài khoản bằng một SELECT theo khóa chính. Không cache kết quả xác thực; lần request kế tiếp vẫn đọc lại DB. Không sửa cách ký/kiểm cookie, phát hành phiên, middleware portal hay kiểm quyền từng handler.

LEFT JOIN dùng k.user_id làm cờ tồn tại hàng khóa, k.den là hạn. Vì thế không có hàng khóa được phân biệt với khóa vĩnh viễn den=NULL/chuỗi rỗng. Quy tắc hạn dùng vẫn so sánh thời gian UTC theo định dạng cũ; thời điểm bằng hạn coi là đã hết khóa. Thiếu user, version không khớp hoặc khóa còn hiệu lực trả null; lỗi SQL truyền ra caller, không cấp quyền bằng fallback. Kết quả trả ra giữ đúng bốn trường id,ten,admin,phien_version; không lộ cột khóa.

Không đổi schema. users.id, portal_account_versions.user_id và khoa_tk.user_id đều là khóa chính nên JOIN không nhân hàng và không cần thêm index. Kênh WebSocket đã dùng mẫu snapshot tương tự; phase này áp dụng cho helper HTTP dùng chung.

## Bằng chứng kiểm an toàn

- Checkpoint RED `8bd8d13`: auth-snapshot chạy toàn bộ ca quyền, sau đó thất bại đúng assertion hai lượt đọc thay vì một. Bản sửa chỉ đổi helper sau checkpoint đó.
- auth-snapshot đạt: cookie hợp lệ, quyền admin đổi ở request sau, version mặc định và version bị thu hồi, khóa NULL/rỗng/tương lai/quá hạn/đúng biên, mở khóa không phục hồi phiên cũ, user không tồn tại, cookie sai/hết hạn không đọc DB, lỗi DB và hình dạng trả về.
- session-security: 6 ca đạt gồm logout, đổi mật khẩu, khóa và hai race phát hành phiên.
- ws-security: 6 ca đạt, gồm giới hạn socket, lỗi DB, lease và thu hồi/khóa/xóa user đang kết nối.
- permission-matrix: 90 route/472 probe, không lỗi. Đây là kiểm cổng router, không thay thế ma trận quyền sâu từng handler.
- ws-runtime: 15 nhóm workerd/D1/DO local đạt, exit 0 và dispose. Chạy từ export Git index trên ổ E, không đưa các sửa NPC unstaged của chat khác vào Worker.
- Review code/bảo mật, JavaScript và SQL không phát hiện blocker. Reviewer độc lập chạy auth-snapshot, và reviewer JavaScript chạy thêm session-security/ws-security.

Chạy từ WEB VERSION: `node --import ./backend/test/register.mjs backend/test/auth-snapshot.mjs`; các bộ unit còn lại dùng cùng cách gọi. Runtime cần AUDIT_TOOL_MODULES trỏ thư mục có miniflare/esbuild, chạy `node backend/test/ws-runtime.mjs`.

## Đo tải và bàn giao

Profile 100 chạy riêng sau khi ws-runtime kết thúc, dùng PROFILE_LOAD=100: report `presence-load-e25c38b0-18fe-4598-b725-a162c53c2992.json`, bundle SHA256 ghi trong report. Kết thúc failed/exit 1 và đã dispose: 38 vòng/60,336 giây, nhịp p95 1.727,81 ms, WS p95 165,67 ms. Có 3.800 SELECT xác thực kết hợp cho 3.800 nhịp; không còn câu SELECT den FROM khoa_tk trong đường xác thực HTTP, ngoài truy vấn biKhoa riêng đã có. Trước phase có hai SELECT xác thực mỗi nhịp. Giảm một SELECT đã được chứng minh; chưa chứng minh đạt 100 người hoặc cải thiện throughput.

Nhánh audit/sn-mcv-combat-budget. Chưa deploy phase này, luồng kia phụ trách staging theo lựa chọn của người dùng. Cần hợp nhất source, giữ reader/writer QC tương thích và kiểm đúng version trên staging; xem BAN-GIAO-XUNG-DOT-STAGING.md. Soak lease 3 giờ vẫn là bài riêng trên bundle cũ; không dùng để xác nhận helper này.

Goal và các gate tải, quyền combat/vị trí/tầm đánh/cổng bản đồ, retention/outage/cost, ma trận sâu và artifact cuối còn mở. Nếu cần hoàn tác, khôi phục hai SELECT trước phase trong nguoiDung; không bỏ kiểm khóa hoặc version và không hoàn tác toàn bộ nhánh.
