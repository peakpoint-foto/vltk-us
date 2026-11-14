# Cột Cờ — giao dịch theo từng bước nghi thức

Goal hiện hữu đã cho phép sửa lỗi được xác nhận, tiếp tục audit và commit cục bộ; chưa deploy production. Phase trước a2f8b28 là tiến triển: đã đóng replay Tín Sứ với runtime/browser thực tế. Không đổi hướng sang các chỉ đạo nhầm session đã hủy.

## Căn cứ và thiết kế

Đọc server1/script/global/chaoco.lua, SHA256736dbec2570907151170bc45e745aadb5fe4121a5d0ad8b47efa15ba7902b4d9. cc_bat_dau/cc_hoi/cc_tra_loi/cc_hoan_thanh yêu cầu đúng5 câu, đúng giờ và chưa nhận nghi thức; phần thưởng/ngày được giữ nguyên trong web. Khác biệt mạng HTTP là retry có thể chạy vào bước tiếp theo hoặc ngày khác. Không sao chép lỗi retry từ callback native sang HTTP.

Family cong-trang:cot-co dùng receipt hiện hữu, scope YYYYMMDD giờVN. Fingerprint bổ sung raw cotCo để một quote chỉ cho phép bước đã hiển thị, kể cả writer ngoài route thay đổi tiến độ. Kiểm receipt trước scope/reset ngày; exact replay trả canonical hero và ACK, không chạy lại nghi thức/claim. Tất cả bat-dau/tra-loi/bo-do/nhan-moc commit receipt với state/assets trong cùng CAS. Không tạo token trong receipt (tránh chuỗi token/receipt lồng nhau).

Menu ds phát quote trên raw state, trả trạng thái ngày hiện tại và toàn bộ câu hỏi đang chờ khi hợp lệ. Lưu thứ tự4 lựa chọn khi phát câu hỏi; tải lại không xáo lại. Quiz legacy thiếu order chỉ cho bắt đầu lại, không được tiến thẳng nhận thưởng. Chuẩn hóa ngày trên bản sao để GET menu không giả vờ đã lưu; mutation reset sau khi check quote. Giờ/ngày lấy từ một Date.now. Parse loai/k/moc bằng integer raw trong tập cho phép, không ép bit hoặc nhận giá trị thiếu thành0.

Client outbox thêm4 mutation Cột Cờ cùng endpoint với Tín Sứ. Sau mỗi mutation thành công, mở ds mới để lấy quote và đúng câu hiện tại; ds tự đối soát pending trước. Không dùng cached response câu cũ làm menu mới. Owner/world/slot guards cho mọi callback và response. Native gateway giữ packet cũ và dùng câu hỏi từ response trực tiếp.

## Thứ tự thực hiện và chứng minh

1. Viết strict DB test tái hiện duplicate answer/start/wrong answer, numeric coercion, daily pending/committed replay, concurrent claim, save failure. Chạy RED và commit riêng.
2. Sửa helper/handler, thêm tests outbox và controller RED trước sửa client. Giữ Tín Sứ và native gateway hồi quy.
3. Thêm runtime Worker/auth/D1 restart và ngày đổi; browser positive5 câu + lostACK/reload. Không bật TEST_MODE trên production.
4. Review JS và Python độc lập theo requesting-code-review, xử lý findings, chạy hồi quy phù hợp. Ghi log/handoff và commit GREEN. Không deploy; E09 vẫn phải tiếp tục theo kế hoạch authority riêng.
