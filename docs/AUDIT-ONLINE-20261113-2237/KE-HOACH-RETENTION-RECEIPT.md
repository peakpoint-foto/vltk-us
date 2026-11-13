# Kế hoạch thu gọn lịch sử thưởng phòng

Goal: dọn được receipt đã hết thời hạn giữ mà không phát thưởng lại hoặc làm mới quota SN. Tiếp tục tự động theo goal đã được giao; không xóa dữ liệu online.

## Ràng buộc

- ID receipt hiện là UUID. Xóa receipt đã claim khi source DO còn bản pending có thể tạo lại thưởng; chỉ kiểm `claimed=1` hoặc tuổi dữ liệu là chưa đủ.
- Quota SN đọc cả receipt đã claim của ngày UTC+7 hiện tại; không dọn nhóm này trước khi hết ngày.
- Legacy không có nguồn/số thứ tự không được gán watermark giả rồi xóa. Giữ lại cho đối soát/cutover có bằng chứng.
- Chat kinh tế đang sửa ba file api/nhip.js, npc-luck.js, src/game/main.js. Các phase này không stage chúng.

## Thiết kế đích

1. DO cấp số thứ tự tăng đơn điệu cho grant từ cả QC/SN/MCV, gắn producer theo ID DO. Counter và grant cùng commit với kill. D1 ghi vị trí nguồn cùng receipt trong một batch; unique producer/sequence chặn receipt khác dùng lại vị trí.
2. Sau khi DO đã commit bỏ pending, tính watermark liên tục an toàn: nhỏ hơn sequence pending nhỏ nhất, hoặc bằng counter khi hết pending. Chỉ sau commit đó mới nâng checkpoint D1. Lỗi/mất xác nhận chỉ làm chậm việc thu gọn.
3. Publisher nhận lại sequence không lớn hơn checkpoint sẽ không tạo EXP mới, kể cả receipt đã được dọn. Counter nguồn không được reset khi nạp state; source/sequence hỏng phải dừng, không suy đoán lại.
4. Dọn theo batch giới hạn, chỉ receipt đã claim, có vị trí nguồn không vượt checkpoint, đã hết thời hạn giữ và SN hợp lệ đã qua ngày. Giữ pending, dữ liệu legacy/chưa xác định ngày, quarantine và ngày SN hiện tại. Receipt/vị trí nguồn được xóa cùng nhau; checkpoint giữ một hàng mỗi producer thay vì một tombstone mỗi receipt.
5. Lập lịch dọn và quan sát tiến độ/lỗi; đo chỉ mục, thời gian, tăng trưởng ledger và chi phí. Kiểm crash trước/sau ack, dọn/claim cạnh tranh, replay sau dọn, quota qua nửa đêm và cutover legacy. Chưa triển khai lịch/retention cho tới khi đủ các ranh giới này.

## Thứ tự thực hiện

- [x] Phase A: producer/counter bền, gắn vị trí D1 nguyên tử, migration additive; kiểm rollback, mất acknowledgement, reload, duplicate sequence/receipt và legacy. Bằng chứng tại KHAC-PHUC-SO-THU-TU-RECEIPT.md.
- [x] Phase B: checkpoint sau commit bỏ pending, replay guard; kiểm giữ watermark trước lỗ pending, publish theo tài khoản và crash. Bằng chứng cuối và guard nguồn không nhất quán tại KHAC-PHUC-CHECKPOINT-RECEIPT.md.
- [x] Phase C: retention có batch/thời hạn và chỉ mục, giữ quota/legacy; kiểm truy vấn trên lịch sử lớn và runtime. Helper bảy ngày/tối đa 100 vị trí mỗi trang có bằng chứng snapshot cuối tại KHAC-PHUC-DON-RECEIPT-THEO-LO.md.
- [ ] Phase D: lịch dọn, outage/tải, bằng chứng vận hành và cutover. Cron/cursor/lease ở KHAC-PHUC-LICH-DON-RECEIPT.md; áp lực local ở KIEM-CHUNG-AP-LUC-RETENTION.md xác nhận cấu hình không theo kịp profile vượt ngân sách. Hai điểm kill scheduler và chờ lease thật tại KIEM-CHUNG-DUNG-DOT-NGOT-SCHEDULER.md. Outage dài/CCU/cost/cutover còn mở. Chỉ đóng gate khi có kiểm chứng đủ phạm vi.

Phase A dùng bảng phụ `room_reward_positions` để không viết lại các cột baseline đang chia sẻ; receipt cũ không bị backfill hoặc xóa. Đổi lại thêm ghi/đọc D1 ở đường publish mới; chi phí phải đo ở phase kiểm tải. Bộ fixture không có ID DO tiếp tục đường legacy và không đủ điều kiện thu gọn; runtime DO thật luôn có ID do nền tảng cấp.
