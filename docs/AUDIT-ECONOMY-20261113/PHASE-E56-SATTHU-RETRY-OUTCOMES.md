# E56 — giữ kết quả Sát Thủ qua CAS retry

Baselinebe91644, RED27dcf72:8strict cases có5PASS/3FAIL thực tế. Bản sửa áp dụng tại backend/src/api/satthu.js trên audit/online-economy-replay. Không thay protocol/client, công thức, giá, bảng boss/drop, server1 hoặc migration. Chưa deploy production. Goal tổng thể và E09 vẫn OPEN.

## Kết quả đã xác nhận và sửa

Đã đọc lại state hiện tại thay vì suy từ báo cáo E45: E46 đã sửa replay sau khi claim/cancel/accept commit, bao gồm task rotation và receipt bền. Các test replay vẫn đạt. Lỗi mới nằm trong retry của cùng một HTTP request khi writer khác làm CAS thất bại:

- Claim thành công ở candidate đầu nhưng chưa commit có thể được tính lại với loot/count/dòng thuộc tính khác ở candidate retry. Tái hiện bằng writer chỉ đổi gold, rồi đổi Math.random0.01→0.99 trước attempt2. Cả hai candidate nhận cùng nhiệm vụ/operation, nhưng outcome khác.
- Nhận mới có thể đổi boss và luc ở attempt2 nếu RNG/clock đổi, dù request/người chơi/menu không đổi.
- Khi writer đồng thời thay trang bị mang UID9000000, retry vừa có thể đổi loot vừa phải tránh dùng lại UID candidate cũ. Cache nguyên hero/bag để chữa reroll sẽ gây mất cập nhật hoặc alias UID; test bao phủ trường hợp này.

Nay outcome helper lưu deep clone trong requestMemo, key theo kind reward/accept và operation UUID đã xác thực. Claim lưu item data đầy đủ cùng label phản hồi, không lưu hero, inventory UID hoặc x/y. Toàn bộ kết quả được gieo trước khi đặt vào túi. Mỗi attempt dùng clone riêng của data và receiver nhanMon trên hero vừa đọc: kiểm grid/stack/metadata, cấp UID hiện hành, giữ gold/equipment của writer khác. Nếu không đặt đủ thì không ghi tài sản/task/activity/receipt.

Nhận mới giữ boss/cap/luc đã chọn trong cùng request. Retry vẫn tra boss thuộc bậc hiện hành, và task/CID/token/version guards cũ chạy trước khi lấy cache. Đổi task/owner/material identity làm quote lỗi thì không áp cached reward vào state mới.

Receipt cùng assets/task/activity vẫn commit một batch CID/version guarded. Lost ACK sau commit đọc receipt/canonical hero và không RNG lần nữa. Cache chỉ sống trong requestMemo qua chayCoThu retries; không phải durable prepared loot. HTTP mới hoặc restart trước khi commit có thể gieo lại; phase này không tuyên bố cố định outcome trước commit qua các request khác nhau. Receipt đã commit vẫn bền như E46.

## Server1 và balance

Đối chiếu read-only các nguồn đang có:

| Nguồn | SHA256 |
| --- | --- |
| script/task/tollgate/killer/lib_killlevel.lua | c7cbf87f3e145ea6e811fbf87d9c1c511f57207198b82bc9e5311c99fe203ab0 |
| script/task/tollgate/killer/nieshichen.lua | f00eec32a786afded303f4c449666c2e1524ebbf1f02c697e9e7522b20cad996 |
| settings/task/tollgate/killer/killer.txt | e9e1a34467725dc2ccf4536198c7b83ef9a0bd430780b8fa199622bdc5b68a6f |
| backend/src/sat-thu.json | f31fd09b24a1892ca1f92ad2e114c616498775fae69e3a5e0e448011054c5567 |
| backend/src/sat-thu-trang.json | c287ca3d32dfece97cfae96db8a32bb307eef4ac8ba2a436fb67895aac0e6a02 |

Native lib_killlevel có task matching/team completion/tong/activity logic và +2Năng Động; web tiếp tục mapping/drop tables và8plain rolls+1equipment roll hiện hữu. Không sửa phân phối RNG của successful uncontended request: RNG gọi cùng thứ tự, receiver không dùng RNG. Request thất bại capacity nay có thể gieo trọn outcome trước khi trả lỗi, nhưng không save. Native kill-time reward/team authority, source equipment parity và legacy fallback trangbi.js vẫn cần audit/hoàn thiện riêng; bản sửa retry không chứng nhận chúng đúng hoàn toàn.

## Kiểm chứng

- satthu-retry.mjs8/8 dùng real handler, chayCoThu/envNT, HMAC quote và declared SQLite schema. Ba RED tương ứng reward reroll, task reroll và fresh UID/cached metadata. Có write failure/retry same operation, task rotation, full-grid no-write, committed replay không RNG, distinct operation outcome.
- Test distinct outcome được review sửa để so từng award: chuyển toàn bộ award1 vào ruong, clear bag rồi làm task2/RNG0.99; assert second-only loot khác và award1 trong ruong nguyên vẹn. Không dùng cumulative bag inequality làm bằng chứng.
- Hồi quy remaining NPC38/38, NPC operation7/7, NPC asset35/35, inventory26/26, activity16/16, room reward14/14, durable client intent31/31 và controller ownership48/48 đạt. Tổng strict/controller gồm E56:223checks.
- Full production Worker/auth/workerd/D1 runtime47/47 đạt, gồm real restart/lost ACK/receipt của Sát Thủ và các writer liên quan. Không dùng TEST_MODE hoặc service production.
- Chromium10/10 trên loopback8797, production Net/outbox/Worker/auth/D1. Có mất committed SatThu reward ACK rồi reload, replay đúng packet và giữ nguyên award/task completion; các upgrade/refine/gold/goods/crystal/event/TinSu/CotCo flows cũng đạt. with_server helper exit0, browser cleanup xác nhận listener đóng; root kiểm lại Get-NetTCPConnection:8797CLOSED. Không còn fixture chạy.
- Tổng270strict/controller/runtime checks cùng10browser cases. Logs current-e56-*; không cộng số lần chạy lại thành ca mới.
- JS reviewer tự chạy8strict+38conservation+47runtime và ca ép3CASattempts, duyệt loot/fullattrs/UID/concurrent-update invariants. Reviewer thứ hai chạy8strict, sửa gap distinct-award test rồi duyệt latest; đã kiểm browser coverage/cleanup và không mở fixture trùng port. Không finding còn lại trong phạm vi retry outcome này.
- E09 probe vẫn OPEN: zone19/template11/level30 không actor/hit nhận195EXP+118lượng; zone319/template588/level200 không tái hiện. Probe exit0 là bằng chứng issue còn tồn tại, không phải xác nhận sửa.

## Hand-off

Code mới không cần đổi client hoặc schema; khi deploy sau này phải dùng cùng branch build chứa các phase receipt/outbox trước đó. Hiện chưa deploy theo goal. Nếu tiếp tục audit random writers, phân biệt receipt đã commit với request-local memo trước commit; giữ full item data nhưng cấp UID/placement trên state mới, không cache nguyên hero hoặc áp stale bag.

Tiếp tục E09 authoritative actor/attack/death/reward và callback bodies/native world/AI/loot/client positive gameplay; actor task completion của Sát Thủ vẫn phụ thuộc nguồn kill legacy. Trong nguồn kinh tế khác, tiếp tục audit toàn bộ RNG/retry/capacity/receipt invariants, task rewards và native balance. Không mark goal complete hoặc tuyên bố online hoàn chỉnh từ phase này.
