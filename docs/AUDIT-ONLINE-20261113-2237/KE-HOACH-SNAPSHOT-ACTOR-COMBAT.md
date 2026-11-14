# Snapshot actor bền trong hàng đợi combat

Spec: bước 2 THIET-KE-QUYEN-VI-TRI-VA-TAM-DANH.md. D1 vẫn là nguồn nhân vật/vị trí; không dùng projection presence. Phase này là hàng rào đọc/phiên bản cho QC/SN/MCV, chưa đóng toàn bước chuyển bãi, hình học hay tầm đánh.

## Hợp đồng

- Kiểm HMAC/expiry trong hàng đợi và JOIN user/version/khóa/lease/character trong một SELECT ngay trong qcEvent, không đọc sớm rồi chờ phía sau action khác. Core WS thay hai đọc cũ bằng một snapshot auth+actor; message khác giữ validator cũ. HTTP MCV chuyển cookie qua header nội bộ như WS, không tin chỉ uid/chiso trong body. Kiểm incarnation/tên/bãi/closed sau await; tính chỉ số từ JSON server. Snapshot bất biến chứa id/ver, vị trí lưu (hoặc null nếu chưa có), trạng thái sức khỏe đã biết, stats/skills và hash SHA256 chuỗi data.
- Trong DO lưu qcActorViews theo UID:slot: incarnation/version/digest và phần vị trí/health tối thiểu. Không lưu bag/JSON nhân vật hoặc tin quyền từ client. Cùng version mà digest/nội dung khác thì từ chối; thấp hơn mốc đang biết thì từ chối. Incarnation mới phải có id AUTOINCREMENT lớn hơn.
- Snapshot đọc quá 5 giây không dùng để bắt đầu/tiếp tục damage. Tối đa 256 actor/room; giữ mốc hoạt động 60 giây, chỉ thu hồi mốc hết hạn khi cần slot mới. Không đẩy actor đang sống để cho actor mới vào. Đây không phải bảo đảm chống rollback D1 backup sau khi đã thu hồi mốc; gate restore/cutover vẫn cần epoch/hợp đồng vận hành.
- Hàng bền mới v2/type actorView; reader cũ phải từ chối thay vì bỏ metadata. Giữ đọc các hàng v1 cũ và receiptState v2. Load kiểm chặt key/identity/version/digest/position/health. Lỗi/ack mơ hồ giữ quy tắc reload qcEvent hiện có.
- Admission có thể await đọc D1; qcEvent phải await admit cả nhánh storage thật và fixture memory. Với SN, actor và credit được lưu trước query quota; lỗi hoặc hủy không hoàn credit. QC/MCV không có quota await sau authorization nên lưu actor cùng budget/HP/receipt trong một transaction. Không reset combat budget vì nối lại hoặc đổi snapshot.

## Công việc

- [x] RED qcEvent với admit async trả false không được chạy action. Test actor reader/ledger mới: dữ liệu D1, frozen snapshot, closed/read delay, phiên bản/digest/incarnation/slot, stale age/limit/expiry và codec restart/corruption.
- [x] actor-state.js quản lý read/bind/remember/validate; actor-event.js nối qcEvent. qc-storage.js capture/serialize/load map actorView và await admit. Test ngay sau từng phần.
- [x] QC WS chuyển validation hiện có vào qcActorEvent (không cộng thêm D1 read). QC bãi chưa bật không ghi ledger actor. MCV WS/HTTP đọc lại actor trong hàng đợi, không dùng chiso/vị trí do payload khai. SN beforeAdmit đọc actor trong hàng đợi trước credit/quota; không lồng qcEvent gây deadlock. Hết tuổi snapshot sau quota thì không damage.
- [x] Giữ validator hiện có cho message ngoài QC/SN/MCV và timer idle, không tự nhận đã chuyển cả ma trận. Native kiểm thay dữ liệu khi action chờ hàng đợi, khởi động lại với mốc mới, từ chối phiên bản lùi, và SN/MCV nhận thưởng một lần. Chạy QC/storage/actor/WS/SN/MCV hồi quy. Review code/JS/DB và ghi cutover/bàn giao trước GREEN.

Kết quả/giới hạn/cutover ở KHAC-PHUC-SNAPSHOT-ACTOR-COMBAT.md. Native WS cuối 16 nhóm đạt. Profile 100 cuối failed 10 vòng; không thuộc tiêu chí đã hoàn tất về capacity.

## Giới hạn cần giữ rõ

Snapshot được đọc lúc action bắt đầu, chưa có transaction D1/DO xuyên hệ và chưa ngăn mọi thay đổi sau lần đọc. Vị trí là dữ liệu đã được D1 chấp nhận, chưa chứng minh đường đi/cổng/skill/tầm đánh. Health chưa có dữ liệu phải biểu diễn unknown, không tự gọi đó là đã sống/chết hợp lệ. Các bước hình học/AI/ý định và tải vẫn cần hoàn tất theo thiết kế. Không deploy staging; luồng kia sở hữu. Không sửa/stage hunk NPC/revive/UI của luồng khác.
