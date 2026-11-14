# F26 — checkpoint replay chuyến thuyền, chưa chốt toàn phase

Tiếp nối bba9d4f và KE-HOACH-REPLAY-CHUYEN-THUYEN.md. Goal vẫn active, không deploy; staging do luồng kia phụ trách. Revive/private caller matrix/rawzoneguard/tải100/AI/tầm đánh/vận hành chưa đóng.

## Lỗi đã tái hiện

REDa590b94: handler cũ bỏ qua intent/trip xuyên HTTP. Duplicate boarding/cap/return trả409 thay vì ACK; cancelA sau chuyếnB trả200 và hủy nhầmB; receipt cũ trên stream khác đưa client về bờ lịch sử thay vì vị trí đang lưu. Signed recovery chưa có, query có thể tự chuyển vị trí. Không dùng CAS trong một request để khẳng định các lỗi xuyên HTTP này đã đóng.

## Contract hiện tại

POST /api/travel với kind=ferry delegate cùng handler /api/pld, không đọc body lần nữa. Packet gồm viec,ben khi di/ve,trip và intent={cid,stream,seq,from,epoch}. Dùng chung ledger srv.travel, nonce do drink-stream server đăng ký và bộ đếm chuyển bãi riêng. Namespace fingerprint ferry/viec/ben/trip/from/epoch không trùng publictravel. Mutation trực tiếp /pld vẫn phải có cùng intent, không còn đường unsigned bypass.

Chuyến mới có UUID. Legacy chưa có UUID dùng token SHA256 ổn định của id/bd/ben. Client lấy token từ response; callback menu chụp token đã thấy, không gắn lệnh hủy cũ với chuyến mới. Fresh command phải đúng source/epoch/currenttrip. Exact last receipt được ACK trước kiểm token hiện tại nhưng chỉ trả vị trí và lịch đang lưu, không thực thi lại; seq cũ sau hành động mới hoặc tokenA ghép epochB đều bị từ chối.

Di/ve/cap/huy/chet/recover lưu tiền/ticket/viTri/srv.vt/epoch/receipt cùng activityWrite UID+slot+CID+ver và chanNT. Replay không ghi nhân vật. Mo/lich chỉ đọc: paid legacy đúng bến trả recover hint; client gửi hành động recover có intent. Orphan/malformed boat được đưa về bến Nam do server chọn; không thu phí, không heal hay thưởng. Cleanup ticket ngoài boat giữ nguyên vị trí.

Early cap/onBoat recover/cleanup không dịch chuyển vẫn hoàn tất một receipt no-op, không tăng epoch hay refill clock/credit. Receipt lưu moved và epoch của chính hiệu ứng đó. Replay giữ moved=false, effectEpoch gốc; character.epoch mô tả trạng thái hiện tại riêng. Client chỉ giữ nguyên world cho no-op cùng epoch/zone/instance; nếu chuyến khác đã xen vào thì dựng lại theo canonical hiện tại. Review đã phát hiện việc replay từng trả moved=true sai nghĩa; RED rồi sửa, không dùng flag đó để cấp credit.

## Nối client và sửa giao diện

TravelQueue lưu kind=ferry/viec/ben/trip trong cùng hàng chờ bền với publictravel. Main gửi vị trí cuối qua pulse, sau đó lưu packet/gọi travel như pha trước. Timeout/lost response giữ packet và dừng simulation/heartbeat world cũ; reload recover trước dựng world. Query lịch có hạn20giây, response chỉ áp cho đúng hero/world đang chờ.

Vào lại boat/north dùng anchor đã được server trả, không fallback thành vì thiếu cờ pld.bac sau cap hoặc vì boat bị loại khỏi vaoDuoc. Mỗi lần dựng boat lấy lại lich; recovery hint chỉ kích hoạt hành động có token/intent sau khi load xong. Menu cũ giữ token cũ. Lịch đi theo currenttrip; cap/chet dùng cùng adapter.

Chromium phát hiện menu bến không bấm được: xuLyPld mở Info2 từ talk=[] sau Say, phủ lên choices. Unit chạy actual function REDoverlay1vs0; sửa gộp context vào Say và chỉ mở Talk riêng khi không có Say và có text. Browser chạy lại chọn được menu thật; không dùng force click để che lỗi.

## Bằng chứng, đúng phạm vi

Worker native SHA256690e2d35e2bcf7ad333dafcf3df7e211ced9040526a3c28b760ac72292f262b3. Báo cáo ferry-client-browser-690e2d35.json; Main HTTP-served SHA25602a6b6da703795a1dade65b7ce24cc1b59204f7692e524262769ac5d5da0ae12. Đã đối chiếu từng module HTTP trong báo cáo với byte Git index. Không chứa foreign luckyIcon/clearNpcLuck.

- pld-replay.mjs11nhóm đạt: fare/transfer một lần, stale cancelA→B, lastreceipt khácstream ACKcurrentB, maturecap/return, no-op và immutable replay effect, unsigneddeny/read-onlylegacy/recover, rollback, forcedCAS, JSON malformed và orphan marked-dead không heal/thu phí.
- ForcedCAS strict dùng SQLite schema thật: outer đọc trước, chèn winner cùng packet trước batch, outer stale write bị chanNT rồi handler đọc lại. Đếm đúng3reads và finalJSON bằng winner; replay=true, một fare/epoch/receipt. Đây là bằng chứng retry có xung đột thực, không suy từ Promise.all.
- pld-transfer.mjs12nhóm cũ vẫn đạt với fixture cấp nonce server/token hợp lệ: ba bến, hai bờ, metricy×2, wrongzone/staleclock/dead/input, legacy, cleanup, rollback và cancelCAS sangUUIDkhác. Các assertion no-mutation/resources/clock được giữ; no-op nay cho phép riêng receipt/version thay đổi đúng contract.
- pld-transfer-runtime.mjs4nhóm đạt trên Worker/D1 thật. Tranh hai stream khác nhau cho một boarding:200/409 và đúng một vé; querylegacy không ghi, recovery có intent mới chuyển; no-op không đổi vt/epoch; lỗi D1 rollback.
- pld-replay-runtime.mjs5nhóm đạt: dispose workerd rồi khởi tạo workerd mới trên cùng persistence directory, resend qua endpoint khác vẫn ACK và toàn character data/ver không đổi; oldA ACKcurrentB/fresholdtripdeny; concurrentduplicate qua hai endpoint; rollback/retry/retiredstream; replacementCID và tài khoản xác thực khác không tác động chủ cũ. Native parallel tự nó không ép cả hai cùng đọc một version; forcedCAS ở strict phía trên bổ sung đúng đường đó. Thư mục temp được kiểm dirname/prefix trước cleanup và đã dọn.
- Chromium thật Main/World/Net trên clean export: chọn menu NPC bờ Nam, nhận response200 sau commit rồi abort;3khoảng nhịp giữ toàn viTri/epoch server dù client còn bờ Nam; reload về đúng337/cùngUUID/lịch và chỉ trừ2000.
- Để kiểm cap mà không đợi25phút, chỉ fixture POST loopback đã backdate D1 pld.bd26phút cho UID1/slot0, không sửa đồng hồ browser. Main tự refresh lịch rồi gọi cap: tới3360, ticket bị xóa; reload vẫn vào đúng North anchor. Đây không phải soak thời gian thực25phút.
- World.walkTo đi bộ đến NPC bờ Bắc, chọn Về bến1, làm mất response sau commit lần nữa; reload đúng bờ Nam z336,x3384,y8100, tổng tiền100000→96000 và epoch1→4 cho đúng3lần chuyển. Pending sạch, không có pageerror. Chỉ bến1 được chạy full browser; native kiểm cả3bến. Không suy rộng thành mọi bãi/đồng đội/AI.
- Actual-function client test kiểm callback tripA vẫn gửiA sau khi menuB xuất hiện, no-op giữ world khi cùng effectEpoch, khác epoch phải reconcile, và không có modal Talk che Say. Queue/client/publictravel strict hồi quy đạt.
- JS/SQL/Python review không có finding còn mở trong component. Browser và các native sessions đã terminal/dispose; loopback fixture đã stop và quan sát exit0. Không còn job đang chờ.

## Lặp lại và bàn giao

Node test cần --import ./backend/test/register.mjs. Đặt AUDIT_TOOL_MODULES theo hand-off trước, TEMP/TMP ổE. Native restart: backend/test/pld-replay-runtime.mjs; geometry: backend/test/pld-transfer-runtime.mjs.

Browser: chạy travel-game-server.mjs từ clean export với AUDIT_FERRY_FIXTURE=1, lấy READY URL; tại repo chạy python -B backend/test/pld-game-browser.py <READY-URL>. Mỗi lượt đầy đủ dùng fixture mới vì đây là giao dịch có lưu state thật. Gọi /src/audit-travel-stop.js trên loopback rồi đợi terminal. Maturity/state/stop chỉ nằm trong test fixture, không có trong Worker sản phẩm hoặc assets triển khai. Không trỏ harness vào staging/production.

Contract mutation đã đổi: client cũ gọi di/ve/cap/huy/chet thiếu intent nhận409 và không mất tiền. Bàn giao triển khai sau này phải dùng đồng bộ Worker+client của cùng artifact và yêu cầu tab cũ tải lại; không chép rời PLD/helper hoặc giữ client mới với Worker cũ. Rollback cũng phải theo cả nhóm route/delegate/queue/adapter; giữ dữ liệu nhân vật và các sửa của luồng khác. Checkpoint này chưa được giao triển khai.

## Việc tiếp tục

1. Server quyết định revive/health/landing trước dựng world; kiểm PH cùng-zone, ferrydeath, public và private entry/return/login fallback. Ferry recover chỉ chứng minh server không heal marked-dead; chưa là E2E hồi sinh World. Không lấy transport thành hồi sinh miễn phí.
2. Kiểm ma trận caller đủ7town/45đích, room/TK/PH/VD/VA/island và nhiều tài khoản; callback/UI cancel-old-trip chưa chạy full browser, đã có actual-function+packet/native proof. Không đóng ma trận từ một chuỗi browser bến1.
3. Nối xong đường hợp lệ rồi mới chặn mọi raw nhip đổi bãi trước source/loot, chạy PoC và actualclient. Ordering cho API chưa có frame và lifecycle khi timeout/retire/storage lỗi vẫn cần ma trận đầy đủ.
4. Build/manifest/Assets/edge/hash/review cuối, tải100 target60vòng1Hz và các gate vận hành. Chưa chạy profile cuối cho F26 dở; profile trước vẫn FAILED. Sau đó còn AI/vị trí quái/tầm đánh/chiêu/alive và toàn scope goal gốc. Không chốt F26 hoặc goal từ checkpoint này.
