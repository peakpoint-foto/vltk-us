# F16 — đồng bộ mốc sau chuyển bãi

Ngày 14/11/2026, nhánh `audit/sn-mcv-combat-budget`. Tiếp nối F15 GREEN b16ae0a và thiết kế quyền vị trí/tầm đánh đã chọn. Không deploy; luồng kia sở hữu staging.

## Nguyên nhân và thay đổi

Năm API Tẩy Tủy, Tống Kim, Viêm Đế, Phong Hỏa và Vượt Ải ghi điểm đích vào viTri nhưng giữ srv.vt trước chuyển bãi. Nhịp sau dùng mốc cũ: khác bãi thì nhận tọa độ đầu tiên không qua budget; cùng bãi thì có thể kéo nhân vật về chỗ cũ. RED 7cefcfd xác nhận chín đường vào/ra có hai mốc khác nhau, nhịp đầu nhận (100000,100000) thay (1600,1600), và transfer cùng bãi kéo về (10,20).

`backend/src/server-transfer.js` nhận điểm đích do code endpoint cung cấp, kiểm shape trước mutation, gán viTri và srv.vt trong cùng object nhân vật. Clock lấy từ máy chủ và credit ban đầu theo GH.diChuyen.dungSai. Cả transfer cùng bãi cũng bắt đầu từ điểm đích mới. Không dùng tọa độ body để dựng điểm đến; giữ những trường srv khác. Các endpoint vẫn lưu qua CAS/transaction hiện có; helper không tự ghi DB hoặc cấp phép vào phòng.

Thay chín điểm ghi trong năm endpoint trên, không sửa nhip.js hoặc phần NPC/revive của luồng khác. Helper này không thay kiểm điều kiện hoạt động, không sửa tính nguyên tử của các bảng hoạt động và không khóa xuyên D1/DO.

## Kiểm chứng và giới hạn

- server-transfer.mjs: 12 nhóm handler/SQLite strict đạt. Chín đường vào/ra lưu hai mốc cùng đích, pulse xa bị chặn, transfer cùng bãi không kéo về mốc cũ và entry từ chối không ghi nhân vật.
- zone-authority 9, put-position 8, movement-budget và hồi quy Viêm Đế 13/Vượt Ải 5 đạt. Hai bộ activity cũ dùng d1shim có khả năng tự dựng schema; không dùng chúng chứng minh schema triển khai.
- tongkim-runtime.mjs: 6 nhóm native workerd/D1/DO đạt, gồm pulse đầu sau transfer gửi xa, pulse đúng đích, WS join và kết thúc trận/thưởng. Bộ kiểm này dùng schema khai báo, không chữa bảng thiếu.
- Log native nằm tại `E:/ALL JX/NEWEST/.audit-release/tmp/f16-tk-native.log`, SHA256 `ee8342cc3811598e1697ced000d2cf2a92472166cb41df035a553499bd553e5d`. Đây là hash log, không phải hash bundle phát hành.

Phát hiện khi dựng kiểm strict: `phong_hoa` và `vuot_ai` chưa có trong schema/migration khai báo của repo. Bộ server-transfer dùng DDL fixture minh bạch cho hai bảng này để kiểm nhánh handler, không phải bằng chứng PH/VA chạy được trên DB mới. Cần bổ sung schema/migration và native kiểm riêng trước phát hành các hoạt động đó; không bật tự chữa schema trong sản phẩm để che lỗi.

Chưa đóng: chuyển bãi công khai hiện vẫn có đường do pulse chọn; kiểm cổng/đường đi và ngân sách hình học; quyền vào/ra đầy đủ của các API hoạt động; incarnation/CAS mọi writer; thu hồi/transfer nguyên tử với combat đang chạy; AI quái, tầm đánh/skill; tải/cost/cutover cuối. F16 chỉ sửa điểm neo sau các transfer endpoint hiện có.

## Hand-off

Luồng staging lấy helper cùng cả năm endpoint, không chỉ lấy một file API. Hợp nhất với F12–F15 và hunk NPC/revive/UI của luồng kia, dựng lại artifact từ snapshot xác định. Giữ quy tắc reader actorView v2 ở F15; phase này không đổi định dạng DO hay schema D1.

Kiểm edge trên đúng version: vào Tống Kim từ bãi khác, gửi nhịp xa trước nhịp đúng điểm, vào lại cùng bãi, rồi kiểm vào/ra VD/Tẩy Tủy và các hoạt động đủ schema. Kiểm dữ liệu nhân vật sau commit, không chỉ nhìn tọa độ client. Nếu hoàn tác riêng F16, khôi phục năm call-site/helper cùng nhau và chạy lại kiểm; việc đó sẽ mở lại lỗi mốc cũ. Không hoàn tác toàn nhánh audit.

Goal vẫn active, tải 100 vẫn failed theo F15. Tiếp tục schema hoạt động còn thiếu và hợp đồng chuyển bãi/cổng trước khi coi vị trí D1 là nguồn quyền đủ dùng cho tầm đánh.

F17 tại KHAC-PHUC-SCHEMA-PH-VA.md bổ sung bảng/index phong_hoa/vuot_ai còn thiếu và bỏ DDL fixture F16. Schema 4, transfer 12, zone 9 và native PH/VA 4 đạt trên DB khai báo mới. Migration 0017 chỉ thêm, phải kiểm shape/index/duplicate legacy trước cutover; không tự xóa lịch sử. Chưa deploy hoặc đóng quyền hoàn thành/thưởng/chuyển bãi. Goal và các gate cuối tiếp tục mở.
