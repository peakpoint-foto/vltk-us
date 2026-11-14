# F23 — gom đọc snapshot vật phẩm đang chờ

**F23 đã chốt sửa và hồi quy local; gate tải100 vẫn FAILED.** Bản poll của từng caller đã được thay bằng Promise giới hạn theo owner. Full profile cuối hoàn tất900pulse/900WS,9vòng/63,67s, không còn timeout10s của bản thử; chưa đạt60vòng/1Hz. Không deploy remote. RED120b9d0 chỉ chứa test/kế hoạch;7238c9d lưu bản thử và bằng chứng điều tra, không phải sản phẩm cuối.

Ngày 14/11/2026, nhánh `audit/sn-mcv-combat-budget`, tiếp nối F22 `4f7a1f6`. RED `120b9d0`. Staging do luồng kia phụ trách; phase này không deploy remote. Goal tổng và gate100/edge vẫn mở.

## Vấn đề và hợp đồng

F22 profile100 ghi nhận1.000SELECT ground_items, nhóm room SQL có tổng thời gian cao nhất. Strict RED40pulse cùng bãi thực hiện40SELECT thay vì1. Không kết luận đây là nguyên nhân duy nhất khiến tải thất bại.

`ground-read-cohort.js` gom tối đa128caller cùng binding DB và bãi đang chờ trước dispatch. Timer của caller đầu gọi query sau5ms; đủ128thì dispatch ngay. Queue bị tách khỏi Map trước query, nên caller tới sau dispatch không nhập vào snapshot đang đọc. Không giữ cache kết quả hoàn tất hoặc dùng kết quả in-flight cho caller mới. Một caller tới sau commit drop/pickup có query mới bình thường.

Bản thử đầu dùng shared job ready/reading/done/failed và poll5ms của từng caller để tránh chia sẻ callback giữa Worker request. Bản này gây timeout ở full flow và đã được thay, không phải thiết kế bàn giao cuối.

Bản sửa hiện key theo ACTUAL context/state owner → DB → bãi: cùng Durable Object dùng cùng state và I/O context, còn Worker có ExecutionContext riêng cho mỗi invocation nên không nhập nhóm. Một Promise kết quả chỉ được chia sẻ trong owner đó; một timer5ms dispatch cho mỗi cohort, mỗi caller chỉ còn deadline30s và parse/filter riêng, không poll lặp. Tách queue trước SQL, giữ query thực tế và ACK bằng waitUntil. Không context thì đọc riêng; timeout không hủy query đang chạy hoặc nhập retry vào cohort cũ. Đây là phân biệt ngữ cảnh có chủ đích, không áp dụng lại Promise dùng chung xuyên Worker request từng lỗi ở F20/F21. Cloudflare xác nhận same-DO requests dùng chung I/O context tại [changelog 28/08/2026](https://developers.cloudflare.com/changelog/post/2026-08-28-durable-objects-dynamic-workers-limit/).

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

Native component cuối SHA256 `5b125775f1260985d75d3146a49b7dbeda1bed34407fba45d316ff75dae8664d` kiểm100cold+40DOshared-owner bodycancel. Hash `65d204c612735cd028cc1727deb4fa0a1e215b4df0775a00a1d7266217be2fc0` cùng helper sửa nhưng fixture cancellation còn ở Worker từng request, cũng đạt40, chứng minh owner tách không gây mất ACK. Native presence production bundle cuối SHA256 `701fab3891615eebe49e0411d051cbe54c6306a8b2800deb45298b85309776e4`. Native cuối/inventory12/presence3/ground10/cleanup chạy từ checkout-index, tách chỉnh sửa nhip/npc-luck/main của luồng khác. Các hash cũ ca5a3567/587301d6 thuộc bản polling đã loại, không dùng deploy.

## Tải100 và giới hạn

Instrumentation bundle SHA256 `a26903dba4a0379e8cc8baa919ea72697c2d5f0cb120e648f8f7740de8f198ab`. Lượt đầu `presence-load-bbeef633-157f-48d1-a369-f2d0df25c9ff.json` FAILED HTTP10s ở vòng đầu,26pulse/26WS xong, rounds0. Room groundSELECT1lần; worker SELECT snapshot nhân vật100lần tổng114.854ms, không thể quy timeout riêng cho helper từ report này. Không nhận là đạt100người; không tăng deadline hoặc hạ target. Đã nâng native component lên100caller và chạy lại toàn profile riêng để kiểm kết quả.

Lượt lặp riêng `presence-load-3518e6d1-7ae2-4110-9196-4c67f8233372.json` cùng hash cũng FAILED HTTP10s, hoàn tất1vòng,158pulse/158WS tổng,100online. Room groundSELECT3lần/139ms tổng; worker có200snapshot/sourceIdentity nhưng chỉ166pending-reward SELECT và163trade snapshot. Điều này khoanh vùng yêu cầu bị giữ trước khi hoàn tất chuỗi claim/save/projection; chưa chứng minh timer/cohort, qc queue, D1 hoặc downstream nào là nguyên nhân.

Đối chứng đổi CHỈ backend/src/phong/index.js trong thư mục export về4f7a1f6, giữ workspace và index nguyên; instrumentation hash khớp F22 `3ea25399ec6b1f012bd947b795935bfbf7ef1f50c7c30d595a6bc138f15ce2df`. Report `presence-load-018585b6-5142-404d-a651-5dbc931a8136.json`:8vòng/60.200,78ms,800pulse/800WS, pulsep956.049,68ms/WSp956.584,20ms. Cuối bài lỗi harness `Body is unusable: Body has already been read` tại readProfile, nên report vẫnFAILED, không phải baseline xanh hoặc capacity proof. Tuy vậy bản cũ đã chạy đủ60s thay vì HTTPtimeout sớm. Sau khi process đối chứng terminal đã export lại index F23; không để source baseline trong bản export hiện tại.

Không bỏ qua chênh lệch này chỉ vì gate cũ cũng failed. F23 giữ thử nghiệm, chưa commit sản phẩm/deploy. Tiếp theo thêm đo queue/service của QC và các chặng pulse trong instrumentation test, xác định đường giữ request trước khi chọn sửa/chia cohort hoặc bỏ cách gom. Không giảm target, không tăng HTTPdeadline để che lỗi, không dùng snapshot cache hoàn tất để đạt chỉ số.

### Điều tra tiếp bằng hooks test

`pulse-trace*.mjs` chỉ được esbuild plugin của PROFILE_LOAD chèn vào API nhip, Phong.fetch và qcEvent. Exact marker có guard chống source drift; outer finally dọn pulse kết thúc sớm/lỗi; QC tickets theo queued/service/end. Chỉ xuất tổng hợp count/total/max và số pending/tuổi lâu nhất, không cookie/hero. readProfile tiêu thụ JSON Worker trước khi gọi DO để không giữ hai response proxy chưa đọc cùng lúc. Production entry không import hooks.

Report `presence-load-7bc1f647-a04c-4237-aebe-2de0c3d8a9d4.json`, hash `dbc578b348418a45306624d408aae9a4ea8285f1676872cd1540e6b87261cd85`:1vòng/195pulse, timeout10s; room max9552ms, claim max674ms, còn1pulse ở room~10.194ms. Sau bổ sung hooks bên trongDO, report `presence-load-4c03f01a-3f97-4e24-b796-1dcf9eb235f7.json`, hash `ef9ec8c2e526811464f6a7145c3f24b2cd72ff61dc7a56ab888474022256d761`:4vòng/495pulse; room499lần tổng1.992.267ms, gần toàn bộ là ground-read499lần tổng1.983.762ms/max9611ms; rewards max8ms/other-events max2ms; còn1ground-read~10.475ms. QCcompleted1493span waitmax138ms/service263ms. Không dùng các đồng hồ này để loại trừ CPU đồng bộ vì runtime có thể không tiến clock trong đoạn đó; nhưng chúng định vị thời gian chờ quan sát được vào helper thay vì đoán claim/save.

Đã đổi helper sang Promise giới hạn owner như trên; strict/helper/owner isolation, native100cold1query và deadline30s đạt. Cancellation cuối thực hiện bên trong TestPhong với this.state thật; Worker chỉ forward request. Cả40body bị hủy trước release, completed0; sau release completed40/failed0/bodyCancels40/signalAborts0. Review code/JS bản sửa và fixture cuối clear; SQL review không còn phát hiện. Không tuyên bố inbound abort/process death hoặc edge từ bài này.

### Profile bản sửa cuối

Report `presence-load-d37869c1-dfcd-465a-9046-502dcde9fe98.json`, instrumentation SHA256 `118c3e6bfaa93c8816451a64a88eb0a62ae59e9bd301d95049646198aae8b141`:9vòng/63.670,60ms,900pulse/900WS,100online. Pulsep955.639,34ms/WSp952.897,53ms. GroundSELECT15lần (900snapshot) tổng372ms/max114ms; full roommax1841ms, ground-readmax1712ms; claimmax2251ms; QC2700span waitmax5703ms/service271ms. Không có active trace cuối. Thất bại vì yêu cầu60vòng/1Hz, không phảiHTTPtimeout. Dispose đã kết thúc exit1; finalLeaseCount của nhánh thành công không được gán0.

So với bản poll trước, phép đo và thay đổi xác định được chi phí chờ lớn trong helper đã giảm, nhưng đây không phải benchmark đảm bảo cải thiện throughput/production: máy local, ít lần đo, có instrumentation và độ biến động. Giữ nguyên target và mọi gate còn thiếu. Điểm cần điều tra tiếp đã chuyển sang queue/QC, claim và tổng chuỗi đọc/ghi; chưa bỏ bất kỳ hàng rào quyền nào để đạt chỉ số.

Một lần xuất sai cwd mở thêm report không hooks `presence-load-f2bd645d-f29f-4dd1-806c-0ac20be65850.json`; process đã terminal trước lượt có hooks. Không dùng nó để kết luận trace. Các thao tác Git sau đó kiểm đúng root WEB VERSION, export lại index; workspace/foreign edits không bị ghi bởi lượt xuất sai. Không triển khai thư mục kiểm thử export này trực tiếp.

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
