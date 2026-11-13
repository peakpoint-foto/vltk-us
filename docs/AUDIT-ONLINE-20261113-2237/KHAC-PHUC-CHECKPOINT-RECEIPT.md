# Checkpoint sau khi nguồn đã bỏ pending

Ngày 14/11/2026. Phase B của KE-HOACH-RETENTION-RECEIPT.md. Không deploy hoặc chạy dọn dữ liệu online. Goal vẫn active.

## Ranh giới commit và replay

`committedReceiptCheckpoint` đọc các row trong `qcStored` đã được transaction DO xác nhận. Watermark bằng counter khi không còn pending, hoặc dừng ngay trước sequence pending nhỏ nhất của cả QC/SN/MCV. Cleanup chỉ trong heap hoặc publish riêng tài khoản phía sau không thể đẩy checkpoint vượt lỗ pending.

Sau commit cleanup, D1 upsert `room_reward_checkpoints` theo producer và chỉ tăng sequence. Timestamp chỉ đổi khi checkpoint tiến lên. Xác nhận này được lưu lại vào control DO, rồi mới bỏ alarm khi hết việc. D1 lỗi, mất acknowledgement hoặc lỗi lưu cache vẫn giữ alarm bền để thử lại ngay cả khi không còn grant pending. Lượt hit/no-op sau khi đã xác nhận không viết lại checkpoint.

Publisher bỏ grant có vị trí không lớn hơn checkpoint, kể cả receipt đã được thu gọn. Kiểm tra được lặp trong cả hai INSERT receipt/vị trí trong cùng batch D1, để checkpoint tiến lên giữa lúc đọc và ghi cũng không mở lại receipt. Legacy không có vị trí vẫn dùng UUID và không được giả định đã nghỉ hưu.

## Nguồn phục hồi không nhất quán

Mỗi lần nạp nguồn từ storage có một preflight checkpoint D1, kể cả source rỗng có counter 0, trước hành động. Publisher cũng kiểm D1 trước khi bỏ pending. Sau khi phát hiện D1 đi trước counter DO, các hành động kế tiếp bị chặn; khoản đã kiếm/chờ trong lượt phát hiện được giữ lại. Không tăng counter để đuổi theo D1. Dấu `blockedCheckpoint` được lưu cùng việc hủy alarm, kể cả alarm lạc không có retry row, giữ pending và counter. Dấu chặn trong RAM nằm ngoài rollback để mất xác nhận ghi hoặc ghi lỗi không mở lại instance; instance mới kiểm preflight trước hành động.

Nguồn đã chặn cần đối soát/sửa nhất quán có kiểm soát. Chỉ đổi giá trị D1 về cũ không tự mở lại source. Alarm ngừng thử sau khi dấu chặn đã được lưu bền; lỗi ghi dấu chặn còn dùng retry lưu trữ. Đây là xử lý sự cố nguồn, không phải tự sửa backup lệch hoặc bằng chứng cutover online.

## Phiên bản và schema

- Row control receiptState được ghi v2; loader mới nhận control v1 để nâng cấp, các row khác vẫn chỉ v1. Worker Phase A chỉ đọc v1 sẽ từ chối nguồn đã nâng cấp. Đây là guard cho rollback, không thay thế kiểm cutover/old writer online.
- Migration portal/migrations/0011_room_reward_checkpoints.sql additive, chạy lại giữ watermark. Baseline được nối thêm SQL, giữ nguyên byte prefix trước phase. Runtime bootstrap cùng contract.
- Không xóa hoặc reset checkpoint độc lập với source. Backup/restore DO và D1 lệch nhau cần đối soát; không tự hạ checkpoint hoặc đoán lại counter. Preflight chỉ chạy khi nạp nguồn, không thêm truy vấn cho từng hit/no-op đã nạp sẵn; chi phí khi cold load/lỗi vẫn phải đo.

## Kiểm chứng

`room-reward-checkpoint.mjs`: 16 nhóm, gồm ba source; cleanup lỗi; chỉ đổi heap chưa commit; nâng v1/v2; lỗ pending và publish theo tài khoản; idle retry; mất acknowledgement D1/lỗi cache; replay sau dọn local; race đọc/ghi; producer độc lập/legacy; no-op/không thêm read khi đã nạp; quarantine khi owner xuất hiện lại; D1 đi trước source/lặp hành động/cold load; lỗi hoặc mất xác nhận dấu chặn; checkpoint hỏng; migration chạy lại. Phép thử replay chủ động xóa receipt/vị trí đã claim trong DB local để kiểm guard, chưa phải thuật toán retention sản phẩm.

Review mã/JS/database độc lập đã rà. Review bổ sung phát hiện lỗi HIGH: chỉ báo D1 đi trước ở cuối upsert vẫn có thể bỏ pending rồi cho counter đuổi theo. Đã sửa bằng preflight/dấu chặn bền và kiểm trước cleanup, thêm hồi quy lỗi ghi/mất xác nhận/reload; reviewer chạy 16 nhóm đạt và xác nhận finding đã giải quyết. Budget timeout của harness được nâng riêng pha publication để bao phủ cả hai cửa sổ chờ phục hồi.

Đã xuất riêng Git index, loại ba file chat khác đang sửa, chạy đủ 14 bộ exit 0 (`checkpoint-regression.log`). Tám bộ đo độ phủ cho ba module sửa đạt tổng 97,51% line, 91,45% branch và 96,77% function (`checkpoint-coverage.log`); không phải độ phủ toàn dự án.

Runtime snapshot cuối chạy `node backend/test/sn-crash-runtime.mjs --kind=<qc|mcv|sn> --probe-conflict`: mỗi loại sáu dòng PASS/exit 0. Ba cây bị dừng cưỡng bức và ba tiến trình kiểm/probe đóng có trật tự cho mỗi loại. Sau receipt được phát, trigger thử nghiệm chặn checkpoint; đã quan sát lỗi idle trước khi bỏ trigger, rồi alarm tự ghi checkpoint mà không có HTTP/WS. Sau các lần dừng tiếp theo, receipt/EXP/checkpoint/timestamp không đổi. Probe riêng làm D1 đi trước, khởi động mới nhận lỗi 500; sau khi trả D1 về giá trị cũ chỉ trong DB thử nghiệm, một cold restart nữa vẫn bị chặn và không thêm receipt/EXP. Các dòng lỗi/retry trong log là lỗi chủ động của phép thử.

Log snapshot: checkpoint-qc-runtime.log, checkpoint-mcv-runtime.log, checkpoint-sn-runtime.log. Bundle local 2.609.497 byte, SHA256 `68b650fa16f105092a481bb6435c10cbbee579e82bcf1b256f84887ddc0e786f`. Đây là artifact kiểm chứng, chưa phải build phát hành. Runtime và các child đều đã kết thúc, thư mục lưu bền tạm của từng lượt đã dọn.

## Phần còn mở

Chưa có batch/thời hạn dọn, bảo vệ SN ngày hiện tại khi dọn, lịch dọn, đo tăng trưởng/chi phí hoặc cutover legacy. Checkpoint và receipt hiện vẫn được giữ; gate retention chưa đóng. Dừng giữa giao dịch đang chạy, nhiều contributor/CCU, outage dài và các gate quyền combat/asset/secrets/release vẫn cần tiếp tục.
