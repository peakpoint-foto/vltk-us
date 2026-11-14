# F23 — gom đọc snapshot vật phẩm đang chờ

**CHƯA CHỐT PHASE — KHÔNG TRIỂN KHAI BẢN THỬ NÀY.** Component đạt nhưng hai profile đầy đủ timeout sớm hơn đối chứng F22; cần điều tra hồi quy trước commit sản phẩm/bàn giao release. Source mới đang staged để export kiểm thử, chưa nằm commit sản phẩm. RED120b9d0 chỉ chứa test và kế hoạch.

Ngày 14/11/2026, nhánh `audit/sn-mcv-combat-budget`, tiếp nối F22 `4f7a1f6`. RED `120b9d0`. Staging do luồng kia phụ trách; phase này không deploy remote. Goal tổng và gate100/edge vẫn mở.

## Vấn đề và hợp đồng

F22 profile100 ghi nhận1.000SELECT ground_items, nhóm room SQL có tổng thời gian cao nhất. Strict RED40pulse cùng bãi thực hiện40SELECT thay vì1. Không kết luận đây là nguyên nhân duy nhất khiến tải thất bại.

`ground-read-cohort.js` gom tối đa128caller cùng binding DB và bãi đang chờ trước dispatch. Timer của caller đầu gọi query sau5ms; đủ128thì dispatch ngay. Queue bị tách khỏi Map trước query, nên caller tới sau dispatch không nhập vào snapshot đang đọc. Không giữ cache kết quả hoàn tất hoặc dùng kết quả in-flight cho caller mới. Một caller tới sau commit drop/pickup có query mới bình thường.

Shared job chỉ có trạng thái ready/reading/done/failed, rows và lỗi; không chia sẻ callback resolve/reject giữa request. Mỗi caller tự poll5ms và có deadline30s, tự dọn timer/settle ACK. Query thực tế và ACK đều được giữ bằng waitUntil. Không có context thì đọc riêng. Hết deadline báo lỗi; query đang chạy vẫn được giữ tới khi kết thúc, không đưa caller cũ vào lần retry.

SQL giữ WHERE zone=? AND expires>? theo thời gian dispatch; lấy thêm expires. Mỗi caller lọc expiry lần nữa tại lúc ACK, parse JSON riêng để không chia sẻ object mutable. success:false, thiếu results hoặc row sai kiểu không được coi là danh sách rỗng hợp lệ. Lỗi falsy cũng từ chối đúng cohort. JSON hỏng báo lỗi, không che mất dữ liệu.

`Phong.fetch /nhip` dùng helper cho snapshot `dc`, giữ full list và `v` như trước. Schema/index không đổi; (zone,expires) vẫn phục vụ predicate. Drop vẫn INSERT cùng transaction activityWrite; pickup vẫn đọc id/zone/expiry rồi DELETE id+item với chanNT cùng mutation hành trang/receipt. Snapshot không cấp quyền nhặt. Expiry và cleanup độc lập như trước.

Đây là snapshot tại query, không bảo đảm thấy commit xảy ra sau khi query bắt đầu. Thứ tự hoàn tất response của hai query đồng thời vẫn có thể khác thứ tự snapshot; phase không thêm giao thức version toàn cục hoặc thay client reconciliation.

## Kiểm chứng

- Strict integration:40pulse→1query; object của caller độc lập; caller mới trong lúc query cũ bị giữ chờ thấy item mới đã commit; query cũ chỉ thấy snapshot cũ; delete đã commit được thấy ngay lần sau; bãi khác không lẫn.
- Helper:128+1caller→2query; DB/bãi tách biệt; lỗi falsy fanout và retry; ACK/JSON hỏng; expiry trong lúc await; không context đọc riêng.
- Deadline Node thật30s: timeout vẫn giữ query cũ, retry độc lập hoàn tất, release query cũ thực sự kết thúc; không fake clock cho deadline.
- Native component trên real workerd/D1/DO:100pulse lạnh→1query, đủ100response đúng; insert/delete/expiry/bãi khác;16request lỗi SELECT và retry đạt. Lỗi được chèn riêng vào SQL SELECT bằng cột fixture không tồn tại; metrics.failedReads chứng minh đã vào helper, không phải lỗi cleanup. Fixture cũ DROP TABLE được thay vì không phân biệt được lỗi cleanup với lỗi query.
- Native TCP:40response body bị hủy khi query đang bị gate giữ, trước release completed0/failed0; sau release completed40/failed0. bodyCancels40, signalAborts0. Đây là body-cancellation proof, không phải inbound request.signal abort hoặc mô phỏng process chết.
- Hồi quy: native inventory12 và committed presence3 đạt; durable-ground10 đạt (adapter d1shim), strict cleanup đạt. Claim/drop/receipt không được chuyển vào cohort.
- Review code/JS/SQL không còn phát hiện cần sửa. Reviewers tự chạy helper+strict; native fixture được đọc tĩnh, các bài native do chat chính thực thi.

Native component SHA256 `ca5a3567fd248d576a21f749f2323222cc075f6f1a3bbef163834f8bf9bb3841`. Native presence production bundle SHA256 `587301d68232adeb83a597f91c684fb93f2fcf7af9059b90db211ace64ae2ccf`. Native cuối và hồi quy chạy từ checkout-index, tách chỉnh sửa nhip/npc-luck/main của luồng khác; bài nâng100caller sau đó chạy workspace với cùng component hash (entry chỉ import Phong/helper, không import API nhip).

## Tải100 và giới hạn

Instrumentation bundle SHA256 `a26903dba4a0379e8cc8baa919ea72697c2d5f0cb120e648f8f7740de8f198ab`. Lượt đầu `presence-load-bbeef633-157f-48d1-a369-f2d0df25c9ff.json` FAILED HTTP10s ở vòng đầu,26pulse/26WS xong, rounds0. Room groundSELECT1lần; worker SELECT snapshot nhân vật100lần tổng114.854ms, không thể quy timeout riêng cho helper từ report này. Không nhận là đạt100người; không tăng deadline hoặc hạ target. Đã nâng native component lên100caller và chạy lại toàn profile riêng để kiểm kết quả.

Lượt lặp riêng `presence-load-3518e6d1-7ae2-4110-9196-4c67f8233372.json` cùng hash cũng FAILED HTTP10s, hoàn tất1vòng,158pulse/158WS tổng,100online. Room groundSELECT3lần/139ms tổng; worker có200snapshot/sourceIdentity nhưng chỉ166pending-reward SELECT và163trade snapshot. Điều này khoanh vùng yêu cầu bị giữ trước khi hoàn tất chuỗi claim/save/projection; chưa chứng minh timer/cohort, qc queue, D1 hoặc downstream nào là nguyên nhân.

Đối chứng đổi CHỈ backend/src/phong/index.js trong thư mục export về4f7a1f6, giữ workspace và index nguyên; instrumentation hash khớp F22 `3ea25399ec6b1f012bd947b795935bfbf7ef1f50c7c30d595a6bc138f15ce2df`. Report `presence-load-018585b6-5142-404d-a651-5dbc931a8136.json`:8vòng/60.200,78ms,800pulse/800WS, pulsep956.049,68ms/WSp956.584,20ms. Cuối bài lỗi harness `Body is unusable: Body has already been read` tại readProfile, nên report vẫnFAILED, không phải baseline xanh hoặc capacity proof. Tuy vậy bản cũ đã chạy đủ60s thay vì HTTPtimeout sớm. Sau khi process đối chứng terminal đã export lại index F23; không để source baseline trong bản export hiện tại.

Không bỏ qua chênh lệch này chỉ vì gate cũ cũng failed. F23 giữ thử nghiệm, chưa commit sản phẩm/deploy. Tiếp theo thêm đo queue/service của QC và các chặng pulse trong instrumentation test, xác định đường giữ request trước khi chọn sửa/chia cohort hoặc bỏ cách gom. Không giảm target, không tăng HTTPdeadline để che lỗi, không dùng snapshot cache hoàn tất để đạt chỉ số.

## Chạy lại và triển khai

```powershell
$env:AUDIT_TOOL_MODULES='C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules'
$env:TEMP='E:/ALL JX/NEWEST/.audit-release/tmp'
$env:TMP=$env:TEMP
node --import ./backend/test/register.mjs backend/test/ground-read-cohort.mjs
node backend/test/ground-read-helper.mjs
node backend/test/ground-read-deadline.mjs
node backend/test/ground-read-runtime.mjs
node backend/test/inventory-runtime.mjs
node backend/test/presence-commit-runtime.mjs
node --import ./backend/test/register.mjs backend/test/durable-ground.mjs
node --import ./backend/test/register.mjs backend/test/ground-cleanup.mjs
$env:PROFILE_LOAD='100'
node --import ./backend/test/register.mjs backend/test/presence-load-runtime.mjs
Remove-Item Env:PROFILE_LOAD
```

Giữ các bài native tuần tự nếu cần so tải. Các report instrumentation/component không phải artifact deploy. Không deploy test entry có `/__reads`, `/__fail`, `/deferred`, `/events`, `/release`. Không cần migration/secret mới cho F23. Luồng staging phải kiểm full production bundle, burst100và lỗi/retry, expiry/drop/pickup giữa hai snapshot, ngắt kết nối, cạnh tranh nhặt và rollback hành trang trên artifact cuối. Điều kiện reader/writer receipt/actorView ở phase trước vẫn áp dụng.

Rollback riêng F23: đổi Phong về SELECT item trực tiếp và bỏ import helper; SQL dữ liệu không đổi, chi phí đọc lại tăng. Không xóa ground item, receipt hoặc fence để rollback. Rollback toàn bộ vẫn cần matched reader/writer đã bàn giao.

Goal tiếp tục: xử lý tải từ bằng chứng mới, quyền chuyển bãi/bootstrap/legacy/cổng, AI server, dự đoán rồi reconcile, tầm đánh/kỹ năng/alive, PH/VD/TK, retention/outage/capacity/edge theo tài liệu tổng. Không dùng component xanh để đóng gate toàn bộ.
