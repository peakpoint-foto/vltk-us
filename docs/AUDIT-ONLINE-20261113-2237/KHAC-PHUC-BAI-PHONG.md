# Ràng buộc nhân vật, bãi và phòng

Tiếp nối KHAC-PHUC-QUAI-THUONG.md. Goal active; chưa deploy production.

## F09 — Client tự chọn bãi/phòng

RED đã tái hiện: `vaoWS` nhận zone380 dù nhân vật ở319; `/api/nhip` trả200 khi tự khai bãi riêng; nhịp thiếu bãi lấy853 từ kill đầu tiên; nhân vật không tồn tại vẫn chuyển nhịp tới phòng. `PUT viTri:null` cũng xóa mốc vị trí được lưu.

Đã sửa đồng bộ:

- Socket giữ `roomZone` từ URL đã được Worker dùng để chọn DO. `vao` phải khớp bãi này và `hero.viTri.z` trong D1, đọc nhân vật đúng tài khoản/slot. Không thay danh tính trước khi kiểm xong. Đổi slot trên cùng socket bị từ chối và đóng kết nối; client nối lại để đổi nhân vật.
- Mỗi message sau `vao` kiểm lại tên/slot/bãi trong D1 trước khi dispatch. Nhân vật đã rời bãi không đánh/sinh quái qua socket cũ. Timer30giây cũng kiểm bãi cho socket đang im lặng. Các message VD/TK/PH chỉ dispatch ở bãi tương ứng.
- Nhịp luôn yêu cầu nhân vật tồn tại, kiểm slot và bãi trước khi ghi online, sửa nhân vật hoặc chuyển tới DO. Tất cả alias `s.z`, `s.zone`, `zone` đi qua cùng kiểm bãi riêng. Thiếu bãi lấy mốc nhân vật, không lấy kill đầu tiên. Kill phải đúng bãi nhịp; bỏ ngoại lệ nhận thêm kill ở bãi lưu cũ.
- Nhịp đổi bãi công cộng cập nhật `hero.viTri` để lần WS sau đọc được mốc đã được server chấp nhận; tọa độ lấy mốc sau kiểm tốc độ hiện có. PUT không xóa vị trí bằng null/thiếu trường/sai dạng. Danh sách bãi riêng dùng chung trong zone.js.
- Đường dự phòng nhịp chỉ chuyển sát thương Phong Hỏa khi nhịp đang ở580.

Phạm vi bảo đảm: quyền vào bãi riêng và ràng buộc socket/phòng. Client vẫn đề xuất đổi bãi công cộng qua nhịp/PUT. Chưa xác nhận cổng bản đồ, điều kiện di chuyển, khoảng cách combat hoặc nhịp đánh. Socket im lặng có thể còn nhận broadcast tới lần kiểm timer; không tuyên bố thu hồi mọi dữ liệu tức thời.

## Luồng vào hợp lệ

Tống Kim `viec=vao` trước đây chỉ trả đích mà không lưu nhân vật; nay ghi `viTri=380` rồi mới trả. Review phát hiện `xemTran/moTran` cũng trả `vao`, khiến client tự vào chiến trường khi DB chưa cấp bãi. Đã bỏ đích di chuyển khỏi hai response xem/mở trận; người chơi chọn hành động vào riêng.

Viêm Đế đã mở WS ở `zone-853` nhưng HTTP nhận thưởng vẫn hỏi `zone-0`. Test cũ dựng phòng ở0 nên che lỗi. Đã chuyển test sang phòng853 như client thật: ca thưởng nửa trận RED (thiếu vdKq), sửa HTTP hỏi `zone-VD_DATA.bai`, GREEN trở lại. Không thay công thức thưởng.

## Kiểm chứng

- `zone-authority.mjs`:8 nhóm đạt; gồm9 probe bãi riêng/alias, không đổi dữ liệu khi từ chối; thiếu bãi/nhân vật; WS sai bãi/transport; đổi slot; rời bãi; public move và bãi riêng đã được cấp; PUT; Tống Kim vào/xem.
-13 bộ local exit0: zone-authority, viemde, tongkim, qc-authority, qc-permission, quaicung, session-security, ws-security, vong5, boss, phonghoa, durable-ground, permission-matrix. Log `zone-*.log`. Viêm Đế13ca; ws-security6ca; permission-matrix vẫn chỉ là cổng router.
- `ws-runtime.mjs`: workerd/DO/D1 local,12nhóm; thêm nhịp giả bãi riêng403, vao giả bãi riêng đóng1008, vao khác bãi transport đóng1008, nhân vật rời bãi thì socket cũ đóng1008 và không sinh thêm quái. Giữ kiểm lease3/6, non-owner, thu hồi phiên và DB failure.
- Code-reviewer và typescript-reviewer đã rà; finding Tống Kim ở trên đã sửa và rà lại, không còn finding trong phạm vi này.
- Bundle esbuild local sau sửa exit0; hash/byte count ở `zone-bundle.json`. Đây là hash của bundle trong bộ nhớ để đối chiếu vòng F09, chưa phải artifact phát hành hoặc xác minh Assets/dry-run cuối toàn audit.

`zone-authority` dùng SQLite nghiêm ngặt, schema.sql + schema.js. Riêng test entry Tống Kim khai rõ fixture `tong_kim/tk_tran`: hiện không tìm được DDL tạo hai bảng trong schema/migration checked-in. Fixture chỉ chứng minh handler; không chứng minh dựng DB mới hoặc triển khai Tống Kim. Các bộ legacy vẫn có adapter tự thêm schema, nên exit0 không thay kiểm migration thật.

## Phần tiếp theo

1. Khoảng cách/nhịp combat, quyền target/chiêu, dữ liệu vị trí quái; ma trận sâu từng message. F09 thêm một lần đọc nhân vật D1 mỗi message đã vào phòng, cần đo chi phí/tải cùng nhịp và lease dài hạn.
2. `qcCho` và vòng đời room/timer, định danh tài khoản so với slot khi nhận thưởng, budget bộ nhớ.
3. Hoàn thiện DDL/migration cho các bảng legacy, gồm `tong_kim/tk_tran`, kiểm trên DB nghiêm ngặt và runtime local, không dùng schema-healing làm bằng chứng.
4. Assets/header/cache, secrets scan có che dữ liệu, build/hashes cuối mọi sửa và các gate online còn thiếu theo chuỗi tài liệu. Chưa có staging được chỉ định; không deploy production.

Không dùng snapshot/bundle cũ làm bản phát hành. Toàn bộ goal chưa hoàn tất.

Đã tiếp tục ngân sách đòn quái chung tại KHAC-PHUC-NHIP-DANH.md. Các việc khác trong danh sách trên còn mở.

DDL Tống Kim đã được bổ sung và bỏ fixture tại KHAC-PHUC-SCHEMA-TONG-KIM.md; ghi nhận thiếu DDL phía trên là snapshot trước sửa. Chưa xác minh cấu trúc DB online hoặc payout đồng thời.

## Bãi ngoài danh sách qua nhịp

RED `07ff32e` xác nhận nhịp nhận mã bãi 99999 và gọi phòng, dù WebSocket đã có danh sách 986 bãi hợp lệ. Đã bổ sung hopLeZone sau kiểm số nguyên/biên trên cùng đường nhịp. Mã bãi từ zone, s.z và s.zone dùng chung kiểm này trước ghi online, cập nhật nhân vật hoặc chuyển tới DO. Bãi 0 của dữ liệu ban đầu vẫn nằm trong danh sách cấu hình.

zone-authority nay chín nhóm đạt, gồm ba probe mã lạ với dữ liệu/version nhân vật giữ nguyên và không có lần gọi phòng. put-position tám nhóm, movement-budget và quaicung sáu ca cũng đạt trên export index. Hai reviewer đã thông qua. Danh sách hợp lệ chỉ kiểm mã bãi, điều kiện cổng/di chuyển giữa các bãi công cộng còn mở.
