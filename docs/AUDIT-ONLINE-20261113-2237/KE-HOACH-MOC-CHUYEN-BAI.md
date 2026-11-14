# Đồng bộ mốc di chuyển sau chuyển bãi do server cấp

Spec: THIET-KE-QUYEN-VI-TRI-VA-TAM-DANH.md bước 2. Phạm vi F16 chỉ là nguồn tọa độ của các API chuyển bãi hiện có; public map transition, cổng, đường đi và transaction D1/DO còn mở.

Nguyên nhân: taytuy/tongkim/viemde/phonghoa/vuotai chỉ ghi hero.viTri, trong khi nhip lấy srv.vt cũ để tính budget. Khác bãi thì movementBudget chấp nhận tọa độ đầu tiên; cùng bãi thì kiểm khoảng cách từ điểm cũ, kéo người về sai chỗ. Chọn một helper gán cả viTri và srv.vt tại thời gian server, bắt đầu budget từ điểm đích được API cấp. Giữ CAS/transaction và kiểm điều kiện vào hiện có.

- [x] RED bằng handler thật + SQLite strict: lưu tọa độ/counter cũ, gọi entry/exit cả năm API; kiểm hai mốc cùng đích. Kiểm pulse đầu gửi xa bị giữ tại đích, pulse đúng điểm sau transfer cùng bãi được chấp nhận. Entry bị từ chối không đổi vị trí.
- [x] Commit RED trước sản phẩm. Thêm backend/src/server-transfer.js, chỉ nhận đích từ code server, kiểm shape và cập nhật cùng object JSON. Thay chín điểm ghi của năm endpoint; không thay source thưởng hoặc schema.
- [x] GREEN unit mới + zone/position/movement và activity hồi quy; native TK/WS phù hợp. Review code/JS. Viết hand-off/cutover/giới hạn và commit riêng, staging do luồng kia triển khai.

12 nhóm mới, zone 9, PUT 8, movement, VD 13, VA 5 và native TK 6 đã đạt. Review code/JS không có finding. Phát hiện bảng phong_hoa/vuot_ai chưa khai báo: fixture DDL minh bạch chỉ kiểm handler, không chứng minh triển khai mới. Chi tiết ở KHAC-PHUC-MOC-CHUYEN-BAI.md.

Helper không cấp phép vào bãi; endpoint vẫn chịu trách nhiệm authorize. Không tuyên bố đã đóng chuyển bãi công khai, incarnation/CAS mọi activity, portal, speed hình học hay tầm đánh. Không sửa hunk NPC/revive/UI của chat khác.
