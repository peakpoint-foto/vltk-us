# F20 — giảm chờ ghi hiện diện D1

Tiếp nối F19 5cb98b2. Profile eecb2193 failed vòng đầu; INSERT online 100 lời gọi tổng472397ms/max4773ms, trong khi SELECT actor room98 lời gọi tổng346ms. Đọc source qc-storage xác nhận đã diff rows và chỉ put thay đổi, không có căn cứ sửa thành full/delta mới. Không quy mọi timeout cho online khi chưa kiểm lại.

Bảng online dùng admin/bạn bè/soi đồ và hỗ trợ route đóng phòng; quyền session/combat nằm ở validator/D1 actor, soi đồ còn kiểm srv.vt. Giữ chờ xác nhận như hợp đồng hiện tại, không đổi thành tác vụ nền không chờ. Gom online độc lập per DB, tối đa16 job/lô, trễ5ms; mỗi request có ack timer và waitUntil riêng theo mẫu character-write-batch đã kiểm. Không gom chung receipt/kho/nhân vật.

- [x] RED: burst40/100job giảm số D1call, fallback thiếucontext vẫn await, DBkhác không chia throttle, lỗi ghi cho phép retry, ghi cũ về chậm không ghi đè vị trí online mới.
- [x] Thêm online-write-batch.js; ghiOnline dùng throttle per DB, bỏ reservation khi lỗi đúng job; dùng timestamp server lúc nhận và UPDATE chỉ khi không cũ hơn luc hiện tại. Nhip truyền ctx thật. Không đổi schema, auth, CAS hay thưởng.
- [x] GREEN unit ghi/throttle/order/ack và hồi quy nhip/session/soi đồ/admin liên quan. Native HTTP/WS/100profile đúng bundle; giữ fail nếu chưa đạt. Đo storage fixture actor100 để xác nhận giả thuyết hàng dư thừa không phải lỗi sản phẩm cần sửa.
- [x] Review code/JS/SQL, hand-off rõ readers/định dạng timestamp, hạn chế/rollback và commit. Staging luồng kia phụ trách; toàn goal/gate tải/combat còn mở.

Native đã phát hiện callback Promise chia sẻ làm mất ACK của request khác; bản cuối chỉ chia sẻ trạng thái job và caller tự settle từ timer riêng, đã cold40/retry16 đạt. DeadlineNode30giây thực đạt. Profile100cuối vẫnfailed9vòng nhưng đủ100online row và chỉ7D1batch. Bằng chứng/giới hạn ở KHAC-PHUC-GOM-GHI-HIEN-DIEN.md; không đóng gate tải/combat.

Không tăng deadline profile để che lỗi hoặc bỏ quyền snapshot nhằm đạt số vòng. Timestamp online có phần milliseconds nhưng vẫn UTC dạng SQLite đọc được; readers hiện tại dùng datetime/Date.parse cần kiểm. Lỗi telemetry vẫn không làm mất EXP, nhưng không để cache thất bại chặn retry suốt phút.
