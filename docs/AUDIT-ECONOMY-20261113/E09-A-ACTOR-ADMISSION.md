# E09/A — nền đăng ký quái do server cấp, chưa sửa xong E09

Nhánh `audit/online-economy-replay`, baseline `9165468`, checkpoint test trước triển khai `6bdf3f7`. Không deploy hoặc chạy migration production.

## Thay đổi đã kiểm chứng

- Có tuyến xác thực `POST /api/pve-world`, mặc định trả404 khi không có binding `PVE_ACTOR_PREVIEW=1`. Chưa nối với World/client thường và chưa nhận attack/kill/reward.
- Server cấp tối đa16 quái thường, mã từng con bằng UUID epoch + sequence. Mẫu/cấp/hệ/HP và vị trí đến từ dữ liệu server; client chỉ gửi ô, CID và bãi đang đứng. Trường khai actor/kill bị từ chối.
- Danh sách được lưu trong `srv.pve`, thuộc dữ liệu server giữ. Vào lại cùng phiên không hồi HP hoặc đổi mã. Ghi bằng CID/version CAS và batch nguyên tử; yêu cầu cũ không áp sang nhân vật thay thế.
- `pve_visits` lưu số lần đổi bãi cho CID đã đăng ký. Trigger cập nhật cùng giao dịch với mọi writer thay bãi chuẩn dạng số; đi sang bãi khác rồi quay lại vẫn đổi epoch dù không gọi preview ở bãi giữa. Counter và snapshot actor được đăng ký/đối chiếu trong cùng batch; lỗi đăng ký/counter hoàn tác snapshot.
- Trạng thái cũ được kiểm cấu trúc trước mọi rotation; trạng thái của catalog hiện hành còn được đối chiếu mẫu/HP/vật cản của bãi cũ. Counter thiếu hoặc lùi bị từ chối; không tự tạo đàn khỏe để che dữ liệu hỏng.
- Sửa một dòng ở `hopNhat`: vị trí đã được chấp nhận nay lưu `z/x/y` đúng dạng số đã dùng khi kiểm tra, giữ các trường bổ sung. Trước sửa, PUT `"319" → "19" → 19` bỏ qua trigger và giữ epoch cũ; có RED strict/HTTP, rồi GREEN sau sửa.

## Nguồn dữ liệu và giới hạn native

`tools/build-pve-catalog.mjs --check` tái tạo chính xác catalog từ bốn file được ghi SHA256: map web, profile quái, cấp bãi và HP quái. Hash map hiện tại khớp nguồn profile `fb8aa283ee1bc16ed22fa7b9e437d4c7a4b169bafa26cb184e5000584a7b94ac`. Chỉ nhận vùng `chính`/`phụ` có đủ vật cản và pool HP hợp lệ; không dùng HP ước lượng hoặc coi bản đồ thiếu lưới là đi tự do.

Catalog nhận37/50 vùng của nguồn này; 13 vùng có lý do loại cụ thể. Không suy rộng thành toàn bộ bản đồ server1. Thôn/thành, thuyền, ải, Viêm Đế và vùng thiếu hình học chưa được bật trong preview.

Lưới khớp ba golden hash tính từ GameMap trước thay đổi (2,19,319), giữ quy tắc thành phần liên thông và cấm cắt chéo góc tường. Bitset thiếu byte/không hợp lệ hoặc kích thước vượt giới hạn bị từ chối. Ô an toàn không được chọn làm điểm sinh.

HP dùng bảng native hiện có theo mẫu/cấp/hệ. Mật độ16, vị trí ngẫu nhiên trên ô đi được, khoảng cách90 và đàn gắn với nhân vật là **bản thử cho chế độ private hiện có của web**, chưa phải chứng nhận cách đặt/vòng đời NPC hay phạm vi world chung của server1. Phải xác minh và chuyển đúng quyền sở hữu world/instance theo server1 trước activation. Không dùng preview này làm lý do giữ mô hình khác chuẩn native ở bản hoàn tất.

Counter bãi theo dõi thay đổi vị trí được lưu; nó chưa chứng minh quyền đi map, tốc độ hoặc portal hợp lệ. Kiểm dịch chuyển có thẩm quyền vẫn thuộc stage combat/di chuyển tiếp theo.

## Kiểm thử và rà soát

- `pve-actor-admission.mjs`:19/19. Có native HP, vị trí/collision, mã riêng, reconnect, concurrency, CID replacement, dữ liệu hỏng, đổi bãi không admission trung gian, alias vị trí, counter thiếu/lùi và schema đồng nhất.
- Kiểm đủ37 vùng ở hai biên RNG0 và0.999999: mỗi vùng đặt16 quái, HP đúng bảng, vị trí đi được và cách nhau tối thiểu90 đơn vị logic.
- `pve-admission-runtime.mjs`:12/12 qua production Worker/auth và workerd/D1 cục bộ. Có restart thực trên cùng đường lưu, bảo vệ PUT, default-off, lỗi character/visit insert/visit update và rollback, đổi bãi bằng HTTP nhip/PUT, FK cascade khi xóa CID.
- Rà soát độc lập ban đầu phát hiện hai lỗi rotation, sau đó phát hiện alias xuyên PUT. Đã lưu các RED tương ứng, sửa và reviewer chạy lại19/19 +12/12; không còn finding actionable trong scope admission.
- Hồi quy sau thay đổi vị trí/schema: inventory26, chuanhoa58, drink runtime5, inventory runtime12, NPC runtime13 đạt. Các bộ NPC35, drink replay12/queue13/conservation15, trade13, activity16, room14, durable-ground9, shared-combat-budget đã đạt ở vòng kiểm của phase.
- `backend/schema.sql` vốn chứa byte không UTF-8 trong nội dung cũ: giữ nguyên toàn bộ prefix byte của baseline, chỉ nối SQL ASCII của bảng/trigger mới. Có staging migration0012 idempotent; test so định nghĩa schema/runtime/migration bằng SQLite.

Các dòng lỗi `fixture ... aborted` trong log là lỗi lưu được tiêm chủ động. Không dùng TEST_MODE, không sửa server1 hoặc bảng thưởng.

## Điều kiện còn thiếu để đóng E09

E09 vẫn OPEN: probe cuối phase ở đường legacy còn nhận195EXP+118lượng từ map19/template11/cấp30, không actor và không hit. Ca319 không tái hiện; exit0 của probe OPEN không phải security PASS.

Tiếp theo: xác minh world/instance và tọa độ/vòng đời native; admit action có sequence/ACK bền, kỹ năng/nội lực/hồi chiêu/tầm/LOS/DoT/pet; HP/AI/death do server quyết; reward+death receipt+quest nguyên tử; nối client dự đoán/khôi phục; kiểm thử chơi hợp lệ; sau đó mới loại bỏ quyền phát thưởng của `body.k`. Các nhánh Sát Thủ, Phong Lăng Độ, Vượt Ải, elite/boss và writer thưởng còn dùng `themMon` vẫn phải audit. Mục tiêu tổng thể chưa hoàn tất.
