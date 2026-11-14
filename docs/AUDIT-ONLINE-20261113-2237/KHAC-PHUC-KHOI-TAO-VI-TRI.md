# F25 — mốc vị trí server trước khi vào world

Ngày14/11/2026, nhánh audit/sn-mcv-combat-budget, tiếp nối9db3aa9. REDd5c0613: nhân vật không có vị trí lưu vẫn POST nhip bãi319/tọa độ tùy ý và nhận200; nhân vật mới cũng chưa được server cấp viTri. Không deploy remote; staging do luồng kia phụ trách. Goal tổng và quyền đổi bãi công khai vẫn mở.

## Luồng cuối

`tools/sinh-diem-khoi-tao.mjs` sinh movement-entry.json từ revive.json và map scale/region/obstacles bằng GameMap thật. START_ZONE và revivePoints của client được lấy làm contract có hash, không hash toàn main.js đang có chỉnh sửa luồng khác. Điểm đầu Ba Lăng53 là7548,3966, một cell center trong danh sách revivePoints thực của client. Generator/hash test phải chạy lại khi nguồn đổi; không dùng tọa độ do request cung cấp.

`taoHeroMoi` cấp cả viTri và srv.vt ngay trong JSON INSERT ban đầu. Credit khởi tạo0. Không nhận viTri/srv do packet tạo nhân vật đưa lên. `TEST_MODE` cũ vẫn là fixture-only branch không đi qua factory; đây không phải chứng minh quyền cho môi trường bật TEST_MODE.

Client Cloudflare hiện có đường `vaoGame`: await POST drink-stream → Object.assign(hero,opened.nv) → đọc v/cu/zone → await gotoZone. API drink-stream nay chuẩn hóa anchor trước cấp cursor, rồi ghi cả hai qua activityWrite/chayNT UID/slot/id/ver+chanNT hiện có. Không thêm request/API hoặc sửa main.js. Nếu commit lỗi không trả một vị trí/cursor chưa lưu cho client; nếu hai lần mở tranh CAS, loser đọc lại và giữ clock đã commit.

## Chính sách legacy và credit

- Vị trí hữu hạn hợp lệ theo shape được lấy từ viTri trước, rồi srv.vt nếu viTri thiếu/hỏng và không khai bãi khác với clock. Zone phải safe integer0<z<100000, không cho bitwise alias53+2^32. Đây là dữ liệu đã lưu trong D1, không phải s.x/y của request.
- Tại startup, public point được giữ nếu đi được; điểm gần ô chặn dùng movementLanding server giống correction12ô của client. Điểm public không thể phục hồi cục bộ hoặc thiếu hẳn vị trí về spawn53. Private theo ZONE_RIENG hiện tại (VD/TK/PH) phải có điểm đi được trong đúng bãi đã khai; không có anchor đúng bãi trả409 can-khoi-phuc-vi-tri, không tự chuyển bãi/xóa room state. Mirror private thiếu tọa độ chỉ có thể dùng clock hợp lệ cùng bãi, không fallback sang clock public cũ.
- Hai view vị trí và clock/credit hợp lệ khớp nhau thì giữ nguyên cả timestamp, credit và UI preference; đăng nhập/mở lại không reset tolerance hoặc làm mới clock. Anchor mới/sửa thiếu clock có credit0, không cấp400 qua mỗi lần gọi.
- previousMovementAnchor chỉ dùng clock khi z/x/y khớp saved point và t hợp lệ. Clock hỏng/lệch lấy lại điểm D1 với t hiện tại/credit0; không rơi vào nhánh movementBudget cấp đích mới tự do. Credit malformed về0, giá trị hữu hạn bị kẹp trong bound cũ.
- nhip không có saved point hữu hạn, zone hợp lệ và tọa độ không âm trả409 can-khoi-tao-vi-tri trước source combat/thưởng/ghi. Không thêm cheat strike. Tọa độ D1 hữu hạn nhưng blocked/out-of-bounds vẫn không được client chữa qua nhịp: route giữ unknown/anchor như trước, startup mới áp chính sách sửa phía trên.

Đây không phải ledger vị trí hoàn chỉnh: bãi công khai khác vẫn do client đề xuất và movementBudget còn nhánh cross-zone. Không bật chặn cross-zone khi Xa phu/phù chưa có adapter server tương ứng. Các cửa trong/ngoài thành tại jmo.cong là cùng bãi, không dùng giả làm graph chuyển map. Điều kiện Xa phu/phù/return point/cổng và AI/đánh vẫn phải nối tiếp theo thiết kế.

## Kiểm chứng và giới hạn

| Bài | Kết quả |
| --- | --- |
| movement-entry | Hash nguồn; chạy hàm revivePoints thật với GameMap; startup ordering thực trong main; clock/credit, legacy public/private đạt |
| movement-bootstrap strict | Raw first pulse bị từ chối, không forwarding/ghi; request tạo/open không chọn điểm; startup CAS; re-entry giữ clock; bad clock không nhảy tự do; lỗi SQL hoàn tác cả anchor/cursor; private invalid giữ nguyên |
| movement-startup-retry | Khởi tạo cursor thật rồi ép CAS conflict lúc claim: thuốc5→3mộtlần, EXP/receipt/cursor một lần; tách đúng source1/projection1 |
| movement-bootstrap-runtime | Full production Worker+nativeD1: tạo mới; raw firstpulse; hai mở đồng thời giữ hai cursor và một clock; pulse sau startup; forced failure/private invalid đạt |
| Native inventory/presence |12inventory và3projection/failedcommit/recovery đạt |
| Geometry |5nhóm strict đạt; native blocked/route/y/legacy và đủ55bãi đạt |
| Transfer/zone/budget |13server-transfer,9zone-authority và movement-budget đạt |
| Native drink replay cũ |5nhóm gồm restart workerd thực/persisted cursor, cross-route replay, retire nonce, rollback, replacementCID đạt |
| Review | Code/JS/SQL không còn phát hiện cần sửa; reviewers tự chạy strict/source-consumer, native fixture đọc tĩnh |

Các check native chạy từ checkout-index đã tách hai hunk NPC của nhip và thay đổi npc-luck/main thuộc luồng khác. Các mốc c84e72de trước bound zone, d47b1cfb sau bound và04aba67f sau guard startup-private là bản trung gian, không dùng deploy. Bản cuối còn chặn mismatch ngay trong savedMovementPosition dùng chung cho raw nhip, thay vì chỉ guard startup.

Bundle sản phẩm cuối SHA256 `3e6348178ab7ac32c519a599cf39fdae274974728ec1b0c35d79c1ced87bc0e1`, source4.420.987bytes/gzip665.162bytes. Native bootstrap/presence/geometry cùng hash; inventory12 và restart drink5 được chạy lại trên cùng export cuối. Bảy script strict/source/budget/transfer/zone/CAS theo Git chạy cuối cùng đều exit0. Đây vẫn là bằng chứng local, không phải artifact đã triển khai edge.

Consumer check là thực thi hàm revivePoints/GameMap và kiểm thứ tự source startup, chưa phải full browser tạo nhân vật/vào game có render/network. Client dự đoán/reconcile khi di chuyển/chuyển bãi vẫn chưa được chứng minh bởi bài này.

### Profile100

Các report trung gian5a11c7cb/da863420/5aa3d101 giữ riêng theo đúng các hash tương ứng, đều failedcadence; không dùng thay kết quả artifact cuối. Report cuối `presence-load-e427b649-f32b-4873-b5e4-d0f54238d723.json` dùng source sau cả guard alias và fallback mismatch. Không bật CPU inspector; các bài native khác đã kết thúc trước vòng tải trong cùng pipeline. Gate vẫn yêu cầu60vòng/1Hz và HTTP10s, không hạ target để chốt phase. Số liệu cụ thể được lưu nguyên trong raw report; finalLeaseCount của nhánh thành công không được suy ra khi assert cadence thất bại.

Instrumentation SHA256 `62fb416f6e02940b9261bfeb0e7938749b0a3bb5c350cb24da65b0878606446a`;11vòng/65.629,85ms,1.100pulse/1.100WS,100online. Pulsep954.684,56ms/WSp952.260,70ms. Exit1 sau dispose do cadence, không cóHTTPtimeout. Không nhận đây là cải thiện throughput từ một lượt đo local hoặc đóng gate100.

### Hai ca legacy test chưa xanh — đã đối chứng baseline

Các fixture drink-replay.mjs/drink-conservation.mjs có sẵn nhưng bị ignore, đã copy sang export để kiểm thêm. Trên cả9db3aa9 và F25: replay10/11đạt, ca trade refresh nhận ACK1 trong khi snapshot sau sort đã ACK2; đây là race canonical response có thật cần tiếp tục. Conservation14/15đạt, ca CAS retry còn kỳ vọng roomCalls1 nhưng F14 nay có source+committed projection nên quan sát2; cần phân biệt số source với projection, không sửa sản phẩm để ép tổng về1.

Đối chứng thay chỉ ba file sản phẩm nhip/hero-moi/drink-stream trong export bằng9db3aa9, chạy hai fixture, rồi export lại index trong finally. Không sửa workspace hoặc bỏ lỗi ra khỏi báo cáo. Những fixture này chưa nằm Git; không coi là test từ checkout thuần hoặc tuyên bố toàn bộ drinks xanh. Native5 và inventory12 là bằng chứng riêng cho rollback/replay, không xóa ca ACKrace này. Bài mới movement-startup-retry theo Git đã phân biệt source1/projection1 và kiểm đủ state invariants khi ép CAS, nên không hạ guard để đáp ứng counter cũ. Tiếp tục sửa/kiểm canonical ACK theo incarnation/version trước khi đóng toàn gate liên quan.

### Bypass legacy được phát hiện thêm

Guard riêng trong startup chưa đủ: viTri chỉ có z580 trong khi srv.vt còn điểm public53 khiến raw nhip vẫn được200 và chọn điểm580 bất kỳ. Đã thêm RED tái hiện200vs409 rồi sửa savedMovementPosition để fallback clock chỉ khi cùng bãi đã khai hoặc viTri không có bãi. Có40cặp declared/stored zone, strict raw-case và native raw-case cùng kiểm. Startup private cũng fail closed trước mutation. Không chỉ kiểm flow client hợp lệ mà bỏ raw endpoint.

## Chạy lại

Tại root WEB VERSION hoặc export index:

```powershell
node tools/sinh-diem-khoi-tao.mjs
node --import ./backend/test/register.mjs backend/test/movement-entry.mjs
node --import ./backend/test/register.mjs backend/test/movement-bootstrap.mjs
node --import ./backend/test/register.mjs backend/test/movement-startup-retry.mjs
node --import ./backend/test/register.mjs backend/test/movement-geometry.mjs
node --import ./backend/test/register.mjs backend/test/server-transfer.mjs
node --import ./backend/test/register.mjs backend/test/zone-authority.mjs
$env:AUDIT_TOOL_MODULES='C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules'
$env:TEMP='E:/ALL JX/NEWEST/.audit-release/tmp'
$env:TMP=$env:TEMP
node backend/test/movement-bootstrap-runtime.mjs
node backend/test/movement-geometry-runtime.mjs
node backend/test/inventory-runtime.mjs
node backend/test/presence-commit-runtime.mjs
$env:PROFILE_LOAD='100'
Remove-Item Env:PROFILE_CPU -ErrorAction SilentlyContinue
node --import ./backend/test/register.mjs backend/test/presence-load-runtime.mjs
Remove-Item Env:PROFILE_LOAD
```

Native drink-replay-runtime.mjs cũng là fixture cũ bị ignore đã copy read-only để chạy; không coi nó có sẵn trong checkout mới. Cleanup fixture có kiểm absolute parent/temp prefix trước recursive delete; không đụng DB remote. Các tests F25 mới và geometry/transfer/zone theo Git đầy đủ.

## Bàn giao triển khai và rollback

Không có migration/secret/protocol mới. Luồng staging kiểm creation/open trước world, điểm53 đúng cell, re-entry không refill, legacy public repair, private invalid từ chối qua luồng phòng, raw missing-anchor không chạm source và rollback cùng cursor. Kiểm artifact cuối với reader/writer actorView/receipt cùng thế hệ, không dùng bundle cũ hoặc TEST_MODE để thay proof. Lưu ý private legacy hỏng cần quy trình room recovery; phase này không tự di chuyển/xóa lịch sử để chữa.

Rollback riêng F25 trả factory/open/nhip về trước sửa, có thể mở lại lỗ hổng first-anchor và clock hỏng. Không xóa anchor/drink state đã lưu, cursor/fence/receipt hoặc đổi D1 schema. Các position mới vẫn là dữ liệu tương thích với reader cũ; rollback toàn release tiếp tục tuân điều kiện matched reader/writer phase trước.

Goal giữ nguyên: public transfer/return point/cổng, ledger chuyển bãi, AI server, client prediction/reconcile, skill/alive/range cùng các gate tải/retention/outage/asset/edge chưa hoàn tất.
