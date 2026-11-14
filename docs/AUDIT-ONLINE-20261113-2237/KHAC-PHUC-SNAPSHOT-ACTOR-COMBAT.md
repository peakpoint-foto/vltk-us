# F15 — snapshot actor trong hàng đợi combat

Ngày 14/11/2026. Nhánh `audit/sn-mcv-combat-budget`. Đây là bước 2a của THIET-KE-QUYEN-VI-TRI-VA-TAM-DANH.md, không đóng toàn bước quyền vị trí/chuyển bãi. Người dùng đã chọn client dự đoán ngay rồi chỉnh theo máy chủ. Luồng khác phụ trách staging; phase này không deploy remote.

## Lỗi và bằng chứng RED

Socket từng đọc dữ liệu nhân vật trước khi chờ hàng đợi phòng. Nếu D1 thay đổi lúc chờ, đòn vẫn dùng chỉ số cũ dù F12 đã đọc lại ở đầu message. Admission trả Promise còn bị coi là truthy trước khi biết kết quả false.

- RED `539754d`: admission async false vẫn chạy action; thêm hợp đồng snapshot/ledger trước sản phẩm.
- RED native `b870eed`: chạy sản phẩm cũ từ `c49c817`, giữ hàng đợi rồi đổi nhân vật trong D1; đòn gây 102 thay vì 2 sát thương. Entry giữ hàng đợi/inspector chỉ dành cho kiểm local.

## Thay đổi và hợp đồng

`backend/src/phong/actor-state.js` đọc HMAC/cookie, rồi một SELECT JOIN nhân vật, tài khoản, phiên, khóa và lease ngay trong hàng đợi. Không lấy stats từ body hoặc presence hiển thị. Kiểm UID/slot/incarnation/tên/bãi và socket closed; tính chỉ số từ JSON D1. Snapshot deep-frozen gồm phiên bản, SHA256 chính chuỗi data, vị trí/health đã biết và stats/skills.

Snapshot chỉ dùng trong 5 giây tính từ trước lần đọc; kiểm lại hạn phiên/lease đã biết sau await/hash, trước action và sau quota SN. Không cache quyền cho các action sau. Health/position thiếu dữ liệu giữ null; chưa dùng chúng để chứng minh sống hay đủ tầm đánh.

`actor-event.js` nối snapshot với `qcEvent`. QC/MCV commit fence actor, budget, HP và receipt trong cùng transaction storage hiện có, không thêm transaction riêng chỉ để admission. SN đọc actor trước credit; credit vẫn commit trước quota, lỗi/đợi quá hạn không hoàn credit và không gây damage. `qcEvent` await admission ở cả storage thật và fixture memory.

QC/SN/MCV WebSocket đi qua đường này. HTTP MCV chuyển Cookie trong header nội bộ Worker → DO, kiểm actor D1 trong hàng đợi; không nhận quyền từ UID/chiso khai trong body. Message ngoài nhóm này và timer idle giữ validator cũ. QC chưa bật không tạo ledger mới; SN/MCV sai bãi không có tác động game. Không tuyên bố đã chuyển toàn ma trận message.

## Dữ liệu bền và giới hạn

`qcActorViews` lưu tối thiểu UID:slot, characterId/version/digest/name/zone, position/health và seenAt; không sao chép túi đồ hay cookie. Cùng incarnation: từ chối version thấp hơn hoặc cùng version nhưng nội dung khác. Incarnation thay thế phải có ID lớn hơn. Không reset ngân sách combat khi nối lại/đổi snapshot.

Giới hạn 256 actor/phòng. Chỉ khi cần key mới mới thu hồi entry không hoạt động ít nhất 60 giây; không đẩy entry đang hoạt động. Load/serialize cũng kiểm giới hạn, key và toàn shape. Hàng mới dùng v2/type actorView; vẫn đọc v1 và receiptState v2. Capture/restore/reload theo quy tắc lỗi/mất acknowledgement của qcEvent.

Giới hạn còn lại: đây là snapshot lúc bắt đầu action, không phải transaction xuyên D1/DO. Thu hồi phiên hoặc ghi nhân vật sau snapshot chưa được khóa nguyên tử với action. Fence sau khi đã thu hồi entry không ngăn mọi rollback từ backup D1. Chưa có transaction chuyển bãi, epoch restore toàn hệ, kiểm cổng/đường đi, AI quái server, hay quyền skill/tầm đánh. Không dùng vị trí spawn thay vị trí quái hiện tại.

## Kiểm chứng local

Đã chạy actor-snapshot 10 nhóm, admission async, storage 15, SN admission 9, socket snapshot 7, position 8, committed presence 13, QC enabled 8, reward atomic 14 và zone authority 9. Review code/JavaScript/SQL không còn phát hiện cần sửa trong phạm vi này.

Native actor 3 nhóm đạt: thay D1 trong lúc đòn chờ → damage 2; dispose và tạo workerd mới giữ fence/HP; rollback D1 version → đóng socket 1008 và không gây damage. Bundle entry kiểm SHA256 `af5f526287ab71e4bd2eb02b62cd8a80525bcfa658950cf5280f822651248359`.

Native SN quota 4 nhóm và MCV restart 5 nhóm đạt; giữ receipt/EXP đúng một lần, kể cả outage và HTTP gửi trùng. Native WS cuối 16 nhóm đạt, gồm refresh stats, thu hồi phiên ở message/idle, sai bãi và budget. Bundle sản phẩm dùng trong SN/MCV SHA256 `9006b3017a1a44cffe3fbeb1532396cd03539171fce79d6dbb9d5b48d9ea2a8a`. Đây là bundle kiểm local, chưa là manifest phát hành.

Profile 100 cuối: `presence-load-3b400cb3-8029-470e-bfab-66085cba721e.json`, status failed sau dispose; 10 vòng/63.307 ms, pulse p95 7.304,90 ms, WS p95 1.893,89 ms. Bundle có instrumentation SHA256 `2d7d53508d75290652e5dbe9353b564d32bbb684b137030f9a724c4bce89cabd`. Chưa đạt cadence 1 Hz; không đóng gate tải. Máy đang chạy soak và công việc khác song song; không quy kết chênh lệch với lần đo trước chỉ cho sửa actor. Cần đo lại trong môi trường kiểm soát khi đánh giá capacity.

Lệnh tái kiểm từ bản export Git index, dùng Node 25 và bộ esbuild/Miniflare đã có:

```powershell
$env:AUDIT_TOOL_MODULES='C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules'
$env:TEMP='E:/ALL JX/NEWEST/.audit-release/tmp'
$env:TMP=$env:TEMP
node --import ./backend/test/register.mjs backend/test/actor-snapshot.mjs
node --import ./backend/test/register.mjs backend/test/async-admission.mjs
node backend/test/actor-queue-runtime.mjs
node backend/test/ws-runtime.mjs
```

Các entry inspector/gate trong backend/test không được dùng làm Worker triển khai. Bản export `E:/ALL JX/NEWEST/.audit-release/combat-2825d01` xuất từ index, không chứa hunk NPC/revive/UI chưa commit của luồng khác. Tên thư mục export là tên lịch sử, không phải commit cuối.

## Hand-off triển khai và hoàn tác

1. Luồng staging hợp nhất đúng source Worker và DO, bao gồm tất cả phase F12–F15. Kiểm diff để giữ các sửa NPC/revive/UI của luồng kia; phase này chỉ thêm Cookie vào lời gọi nội bộ trong nhip.js. Không stage toàn working tree để dựng artifact.
2. Kiểm reader/writer trước cutover. Reader cũ không đọc actorView v2: không deploy xen kẽ hai thế hệ. Không xóa receipt hoặc fence để né lỗi qc-storage-version. Nếu hoàn tác, cần bản reader tương thích hàng mới hoặc kế hoạch chuyển dữ liệu đã kiểm; deploy thẳng bundle cũ không phải rollback an toàn.
3. Dựng artifact sản phẩm mới, lưu commit/hash/version triển khai. Chạy hai tài khoản, revoke/lock, đổi chỉ số khi đòn chờ, reconnect/restart, QC/SN/MCV và HTTP duplicate trên đúng version edge; local không thay thế bằng chứng staging.
4. Giữ gate tải 100, quyền vị trí/chiêu, retention/outage/cost và phát hành mở. Soak 3 giờ vẫn là bài lease trên bundle cũ, không chứng minh F15; chỉ PASS sau reconnect/revoke/lease về 0 và dispose.
5. Tiếp tục bước 2b: hợp đồng ghi vị trí/chuyển bãi và incarnation; sau đó đường đi không cắt góc, cổng, profile AI có nguồn/hash, mô phỏng quái bền, adapter dự đoán/chỉnh client và ý định đòn/chiêu đầy đủ. Theo thiết kế đã chọn, không lấy tọa độ client làm quyền máy chủ.

Goal tiếp tục active. Phase này chưa được deploy và không phải kết luận toàn game đã an toàn hoặc đủ tải.
