# Hệ quái theo region_s và NpcSeriesAuto

Mục tiêu: sửa hệ quái ở các bãi thường đã có bằng đúng quy tắc nạp của server1, giữ bố cục gọn.

1. RED: Tuyết Báo145 mẫu3 hiện hệ3 nhưng map chỉ cho Mộc1/Thủy2; Linh Miêu Hoa Sơn có cặp cấp15/hệ2. Kiểm cả World và bãi chung, cùng biên chọn record/trọng số.
2. Trích record ghép cấp/hệ/số điểm theo đường map trong INI server1. Đối chiếu tiếp đã đọc đủ38map: map342 dùng đường 江南区\西山屿 trong server1, khác metadata client trước đó. Sáu boss thiếu record để riêng. Công bố cấu hình cho roster đang có, không thêm NPC/script.
3. World và bãi chung lấy cùng record ghép rồi áp autoLevel/autoSeries như engine. Bãi chung tự bốc, bỏ metadata client; dọn trạng thái cũ sai cặp cấp/hệ một lần, giữ pending grants.
4. Rà API nhịp: từ chối cặp cấp/hệ ngoài tập có nguồn cho quái thường/tinh anh, giữ encounter riêng. Chưa truyền hệ tự khai vào sinh thuộc tính đồ: việc kế thừa hệ đồ cần gắn danh tính quái do máy chủ cấp, không coi kiểm miền giá trị là chứng minh con quái thật.
5. Kiểm nguồn/parser, Node/D1 và Chromium; review, commit GREEN, deploy staging và ghi handoff. Phần kế thừa hệ đồ rơi và các producer chưa có nguồn tiếp tục goal.
