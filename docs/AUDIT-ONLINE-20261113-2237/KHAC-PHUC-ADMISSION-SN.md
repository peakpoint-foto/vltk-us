# Chặn spam SN trước truy vấn quota

Ngày 14/11/2026. Tiếp nối KHAC-PHUC-TRUY-VAN-QUOTA-SN.md; goal còn active, không deploy production.

## Lỗi tái hiện

Đường `nst` đọc quota trước khi ngân sách combat từ chối đòn. PoC thời gian server cố định gửi 100 gói cùng mục tiêu: chỉ hai đòn gây sát thương nhưng vẫn có 100 truy vấn quota. Log RED: sn-admission-red.log.

## Thay đổi

`snAttack` dùng bước admission đồng bộ trong hàng đợi `qcEvent`: kiểm người chơi, chỉ số server, mục tiêu và ngân sách chung; commit credit đã tiêu vào DO storage trước khi đọc quota. Gói bị từ chối không đọc quota và không ghi lại bộ đếm refill. Không cache quota; mỗi đòn được nhận vẫn đọc ledger hiện tại.

Sau commit admission, snapshot trả lui được chuyển sang trạng thái đã trả credit. Lỗi truy vấn hoặc lỗi commit sát thương không hoàn credit; nếu không rõ giao dịch đã commit hay chưa thì lượt sau nạp lại storage. Đòn bị bỏ vì lỗi hạ tầng có thể mất một credit, được hồi theo thời gian server như bình thường. Không tiêu quota ngày hoặc cấp EXP khi kill chưa commit.

Permit chỉ nằm trong WeakMap nội bộ, dùng một lần, gắn phòng, UID/slot/ID nhân vật/tài khoản, đợt, mục tiêu và lượng khai đã chuẩn hóa. Sau truy vấn, handler kiểm lại trạng thái và permit; không trừ ngân sách lần hai. Người rời socket hoặc đợt hết hạn trong lúc chờ không đánh được quái đợt thay thế. Kill, receipt, retry và publish tiếp tục dùng ranh giới commit hiện có.

## Kiểm chứng

- sn-admission.mjs: chín nhóm; 100 gói cùng thời điểm chỉ hai lần đọc quota, credit đã lưu trước mỗi lần đọc. Có lỗi truy vấn/reload, commit lỗi, mất xác nhận, lỗi commit thứ hai, permit giả/tái dùng/sai chủ/sai phòng/sai damage/đợt, disconnect và mục tiêu không hợp lệ. Wrapper đạt 100% line/branch/function trong bộ này; đây không phải độ phủ toàn bộ combat.
- Mười một bộ admission/quota/storage/alarm/budget/thưởng đều exit 0; sn-admission-regression.log.
- workerd/D1/DO local: sn-quota-runtime bốn nhóm đạt, sn-restart-runtime hai nhóm đạt, gồm idle alarm sau D1 recovery và EXP chỉ nhận một lần. Log sn-admission-quota-runtime.log và sn-admission-restart-runtime.log. Thời gian phục hồi và bundle hash trong log chỉ mô tả lần chạy local có cả thay đổi chưa commit của chat khác, không phải artifact phát hành.
- code-reviewer và typescript-reviewer độc lập rà thay đổi, chạy chín nhóm admission và 14 nhóm QC storage, không có phát hiện cần sửa.
- Xuất riêng Git index để loại ba file chat khác đang sửa: 11 bộ hồi quy và bốn nhóm sn-quota-runtime đều đạt trên snapshot đó. Bổ sung hai bộ QC storage/alarm cũ vào Git vì lượt xuất đầu thiếu chúng; sau bổ sung đã chạy lại đủ 11 bộ. Bundle local của snapshot: SHA256 `3c2a21a33ff23e48acd2abc688d19b0ce242d5454b334c7843dbdf975dbef2cc`, 2.598.425 byte; chưa phải build phát hành.

## Giới hạn còn mở

Đây là chặn truy vấn quota theo ngân sách từng nhân vật/phòng. Xác thực phiên và nhân vật trước handler vẫn có thể đọc D1; nhịp HTTP cũng đọc quota. Không chứng minh giảm tổng hóa đơn, khả năng chịu spam thực tế hoặc tải CCU. Admission được nhận thêm một commit DO trước truy vấn; cần đo chi phí và độ trễ khi kiểm tải. Quyền skill, vị trí, tầm đánh, di chuyển/cổng, retention, cưỡng bức dừng tiến trình, outage dài và build/manifest cuối vẫn mở.
