# Giữ quái có công hiến khi chủ bãi xin dọn

Goal active; không deploy production. Tiếp nối quyền QC tại KHAC-PHUC-QUAI-THUONG.md.

## F11 — Chủ bãi xóa được tiến độ combat

Trước sửa, `qcBo` kiểm chủ bãi rồi xóa mọi ID được ép qua `Number(u)|0`. Test RED xác nhận quái vừa nhận sát thương và bản đồ người góp công bị xóa; thủ lĩnh đã tiêu 250 credit cũng bị xóa mà không thể lấy lại credit. Client hợp lệ chỉ dùng lệnh dọn cho quái thường ở xa, nhưng thiếu ràng buộc server về trạng thái combat. Checkpoint RED server `7cf74e1`.

Server nay chỉ dọn ID nguyên an toàn, dương, không ép chuỗi/số lẻ hoặc quấn 32 bit. Quái phải là thường, không boss/tinh anh/Boss Sát thủ, có hpMax hữu hạn dương, HP đúng bằng hpMax, Map công hiến rỗng và metadata người góp công vắng hoặc là Map rỗng. Trạng thái không đủ xác định được giữ lại. Request trộn chỉ xóa quái đủ điều kiện; không xóa người góp công, hoàn credit hoặc tạo thưởng giả để xử lý yêu cầu dọn.

Phía game chỉ xin dọn khi HP hiển thị và HP server đã xác nhận đều đầy, không có sát thương đang chờ gửi/xác nhận. Tránh gửi lại yêu cầu bị từ chối mỗi hai giây. Kiểm RED client trước sửa gửi cả năm con thay vì chỉ một con đủ điều kiện; checkpoint `3a68ba4`.

## Kiểm chứng

- qc-removal: năm nhóm đạt. Người khác góp sát thương, chủ bãi không xóa được, hạ thật sau đó vẫn có phần thưởng cho cả hai tài khoản. Giữ thủ lĩnh và credit, request trộn, ID sai dạng và client cleanup được kiểm.
- qc-storage: 15 nhóm đạt, thêm sinh/đánh thật, khởi động lại, xin xóa, nạp lạnh lần nữa vẫn giữ HP/công hiến/owner/thủ lĩnh; hạ thường thật tạo đúng một receipt, thủ lĩnh vẫn còn.
- qc-authority 9 nhóm, qc-spawn-cells 4 nhóm với toàn bộ 2.459.648 ô, qc-permission và quaicung 6 ca đạt.
- Các bộ trên chạy exit 0 trên export index Git, không chứa sửa song song tại nhip.js/npc-luck.js/main.js.
- WebSocket/DO/D1 thật trên cùng export: 15 dòng PASS, exit 0, đã dispose; owner xin xóa sau đánh vẫn giữ nguyên mob/HP. Các ca biên ô sinh, quyền, ngân sách combat và thu hồi phiên vẫn đạt.
- Hai reviewer code/JavaScript không có phát hiện cần sửa. Client test dùng stub lifecycle/preferences tối thiểu, không thay bằng chứng UI/render thật.

## Chưa đóng

Không chứng minh khoảng cách xa hoặc lý do dọn do client khai. Chủ bãi vẫn đề xuất dọn quái thường chưa có tiến độ; chưa phải lifecycle/AI do server quyết định hoàn toàn. Quái có công hiến và thủ lĩnh được giữ cho lần đánh tiếp, không tự hết hạn/xóa để tránh mất tiến độ. Không tự phục hồi quái đã bị xóa ở phiên bản cũ. Tầm đánh, kỹ năng, vị trí người/quái, cổng bản đồ, retention/outage/tải dài và các gate phát hành vẫn mở.
