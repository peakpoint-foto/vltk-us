# Số thứ tự nguồn cho receipt phòng

Ngày 14/11/2026. Phase A của KE-HOACH-RETENTION-RECEIPT.md. Goal còn active; chưa bật dọn lịch sử, không xóa receipt hoặc deploy.

## Ranh giới mới

DO thật lấy producer từ ID do nền tảng cấp, dùng chung một counter cho grant QC/SN/MCV. `qcEvent` cấp sequence trước save; row `qc:receiptState:source` và grant có producer/sequence cùng transaction với kill. Counter, pending và metadata nằm trong snapshot rollback; mất xác nhận bắt buộc nạp lại storage trước lượt sau. Counter không được giảm, dùng quá số nguyên an toàn hoặc mang sang ID DO khác.

`room_reward_positions` lưu receipt ID, producer/sequence và thời gian publish. Receipt ID bắt buộc NOT NULL, FK về receipt, unique producer/sequence. Receipt và vị trí được ghi cùng batch D1. Lỗi bảng vị trí rollback cả receipt; receipt khác dùng cùng vị trí không thể được cấp. Retry cùng ID phải khớp vị trí và giữ timestamp ban đầu.

Receipt cũ đã có trong D1 không được backfill vị trí bằng suy đoán. Grant pending cũ được cấp vị trí trong commit nâng cấp nguồn; nếu D1 đã có receipt legacy tương ứng thì giữ receipt cũ không có vị trí. Fixture không có ID DO tiếp tục legacy và không đủ điều kiện thu gọn. Thử nghiệm runtime kiểm riêng DO thật tạo đúng vị trí.

## Schema và vận hành

- Baseline backend/schema.sql chỉ được nối thêm bảng, giữ nguyên byte prefix của HEAD trước sửa, gồm cả comment mã hóa cũ. Runtime bootstrap và portal/migrations/0010_room_reward_positions.sql cùng contract.
- Migration additive, chạy lại được, không backfill/xóa dữ liệu. Không dùng các script remote cũ để áp dụng.
- Sau khi có row receiptState mới, Worker cũ chưa hiểu row này sẽ từ chối nạp. Rollback vận hành phải là bản roll-forward còn hiểu state mới; không quay trực tiếp về Worker trước phase này hoặc xóa row để ép counter về 0. Cần giữ ràng buộc này ở gate phát hành.
- Đường publish grant mới thêm ghi vị trí và đọc xác nhận D1. Đây là chi phí của bước chuẩn bị retention; chưa có bằng chứng giảm tổng lưu trữ/chi phí hoặc tải production.

## Kiểm chứng

`room-reward-sequence.mjs` có mười nhóm: cả ba source/reload; rollback và mất xác nhận DO; sai producer/vị trí; batch D1 rollback; unique sequence; D1 commit rồi mất xác nhận; replay giữ timestamp; legacy/migration tạo bảng rồi chạy lại; control hỏng/partial position/counter giảm; tràn số nguyên. Receipt-sequence.js đạt 100% line/function, 93,48% branch trong lượt đo local.

Mười ba bộ hồi quy sequence/admission/quota/storage/alarm/budget/claim/migration đạt; receipt-sequence-regression.log. Review mã/JS/database độc lập đã rà phần này. Reviewer DB yêu cầu NOT NULL receipt ID và phép thử mất acknowledgement batch; cả hai đã được bổ sung và chạy đạt.

Đã xuất riêng Git index và chạy đủ 13 bộ đạt trên snapshot đó. Lượt xuất đầu thiếu fixture fresh-migration 0002; đã thêm đúng file phụ thuộc có sẵn cùng bộ migration-security vào Git rồi chạy lại đủ 13 bộ. Ba file chat khác đang sửa không có trong snapshot.

QC/MCV/SN đều chạy harness dừng cưỡng bức trên snapshot: mỗi loại năm dòng PASS/exit 0 (sequence-qc-crash.log, sequence-mcv-crash.log, sequence-sn-crash.log). Trước publish chưa có vị trí D1; sau alarm, receipt có producer DO thật/sequence 1; vị trí và timestamp giữ nguyên qua hai lần dừng tiếp theo. Bundle local 2.602.229 byte, SHA256 `c83769655b41ed79e6570655201792f6baf83a4c2033630eb62b2a772d05b70c`. Đây là artifact kiểm chứng, chưa phải build phát hành.

## Việc phải tiếp tục

Phase B chưa có: watermark D1 chỉ được nâng sau commit DO bỏ pending, và replay guard theo checkpoint. Phase C/D chưa có: batch dọn có thời hạn, giữ SN ngày hiện tại/legacy/quarantine, lịch dọn và đo tải. Vì vậy gate retention vẫn mở; bảng vị trí hiện còn tăng cùng receipt. Các gate quyền combat, lifecycle khác, outage dài, secrets và artifact cuối cũng chưa hoàn tất.
