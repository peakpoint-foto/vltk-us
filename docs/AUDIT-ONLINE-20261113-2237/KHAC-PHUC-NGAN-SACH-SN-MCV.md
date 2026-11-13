# Ngân sách đòn chung QC, Săn Nhím và quái cảnh

Ngày 14/11/2026. Tiếp tục KHAC-PHUC-LUU-BEN-QUAI-CANH.md. Chưa deploy.

Trước sửa, ngân sách đòn chỉ áp dụng QC. Unit RED cho thấy 100 packet SN/MCV cùng thời điểm vẫn trừ nhiều lần; thêm socket không bị ràng buộc chung. Batch HTTP MCV cũng chưa dedupe ID khi quái chưa chết.

`combat-budget.js` nay quản lý chung ngân sách theo UID/slot trong từng room, dùng `qcDon` đã được lưu bền. Giữ chính sách QC: mỗi mục tiêu 8 đòn/giây, burst 2; tổng nhân vật 64 đòn/giây, burst 16. Reconnect/socket khác không cấp ngân sách mới. Đồng hồ client không refill; server time lùi không cấp thêm token.

QC giữ khóa mục tiêu số để đọc được budget cũ. SN/MCV có namespace và epoch do server giữ, tránh dùng nhầm bucket khi ID quái được tái sử dụng ở đợt mới. Chỉ bỏ bucket của mục tiêu không còn tồn tại; việc thêm mục tiêu QC không xóa bucket SN/MCV đang sống. Giới hạn mỗi actor: 60 mục tiêu QC, 6 SN, 4 MCV; tối đa 70 bucket trong cấu hình hiện tại. Giới hạn actor/expiry giữ như QC (256/60 giây); không đẩy actor sống khỏi cache để cấp burst mới.

SN không còn sát thương nền khi thiếu chỉ số server. Bỏ trace MCV mỗi-hit trước admission. HTTP MCV chuẩn hóa/dedupe ID trước áp dụng đòn: 40 entry cùng ID chỉ áp dụng một hit, kể cả hit không giết quái.

## Bằng chứng

- `shared-combat-budget.mjs`: tám nhóm RED trước sửa, GREEN sau sửa. Kiểm spam/socket/reconnect, refill/clock rollback, epoch thay quái, tổng token chung, giữ bucket SN khi QC thêm mục tiêu, thiếu danh tính/chỉ số và token đã tiêu qua lưu/nạp room.
- `qc-combat.mjs`: chín nhóm cũ vẫn đạt. 11 bộ đạt: shared-combat-budget, qc-combat, qc-authority, quaicung, sannhim, quaicanh, sn-storage, sn-quota, mcv-storage, room-reward-budget, room-reward-atomic. Log `shared-budget-<tên bộ>.log`.
- Fixture capacity SN được sửa để có admission quota hợp lệ; thêm assertion budget đã được tạo, tránh ca “không kill vì thiếu admission” giả vờ chứng minh queue đầy. Các assertion giữ HP/không tăng counter/không mất grant vẫn còn.
- Runtime MCV đạt năm nhóm: nhập legacy HP dở dang, 40 HTTP entry cùng ID chỉ trừ đúng 1 HP, restart/idle retry, WS+HTTP không nhân thưởng và nguồn legacy cũ không ghi đè. Log `shared-budget-runtime.log` ghi chính xác bundle thử. Fixture HP/chỉ số dành cho kiểm admission, không đại diện cân bằng gameplay.
- Coverage riêng `combat-budget.js`: 100% dòng, 91,89% nhánh, 100% hàm; `shared-budget-coverage.log`. Hai reviewer code/JS tự chạy tám nhóm chung và chín nhóm QC, không còn finding trong phạm vi đã rà.

## Git và phần còn mở

Theo yêu cầu người dùng, đã khởi tạo Git tại WEB VERSION, có baseline mã nguồn trước phase trên `main`, rồi làm phase trên `audit/sn-mcv-combat-budget`. Baseline là mã/JSON/config nguồn; kho media lớn và các file private/cache/backup nằm ngoài Git. `.gitattributes` giữ byte nguồn để không tự thay line ending làm hỏng hash audit. Chỉ file của phase và test/fixture cần để tái lập được stage; thay đổi đồng thời khác được giữ ở working tree.

Đã xuất đúng Git index thành cây tạm rồi kiểm riêng: 11 bộ và runtime năm nhóm đạt, không lấy mã unstaged của chat khác. Lượt đầu phát hiện thiếu `assets/web/map/map.json`; đã đưa đúng JSON nguồn này vào index và kiểm lại ca hash đạt. Log `shared-budget-staged-*.log`; runtime cây stage có hash bundle riêng, khác bundle working tree khi có thay đổi đồng thời. Bản quét che dữ liệu cho cây stage ở `shared-budget-staged-secrets.json`; các ứng viên fixture/UI vẫn là ứng viên cần phân loại, không phải chứng nhận sạch bí mật toàn workspace.

Đã đối chiếu tám ứng viên của bản quét này: năm credential tổng hợp của test local và ba chuỗi UI đã rà ở `portal/src/view.js`, `src/game/quantri.js`, `src/game/windows.js`. Không thử credential ngoài máy. Hai file có sửa đồng thời `backend/src/api/nhip.js` và `backend/src/npc-luck.js` không được stage vào commit phase.

Đây là ngân sách đòn trong một room, không phải mô hình skill/tốc đánh/tầm đánh/vị trí hoàn chỉnh, không phải budget xuyên mọi DO khi dịch chuyển. Quota SN vẫn được đọc trước khi domain áp dụng budget nên chi phí D1 dưới spam cần xử lý/đo tiếp. Retention/checkpoint, cutover legacy, mọi timer, kiểm tải, secrets triage và manifest/gate online cuối vẫn mở. Goal active.
