# Nhóm 2 — xác nhận hồi sinh Tống Kim trên máy chủ

## Tích hợp và quyền deploy

Code GREEN `88cbd0c4193756837b1acc7068e34230ed254ea0`, repo `E:/ALL JX/NEWEST/WEB VERSION`, nhánh `audit/sn-mcv-combat-budget`. Checkpoint đi sau relay `21d56ba861c3f5465489440e886717343a1217ac` và bàn giao relay `5fadc65bb8e3e1874eccecf07d2e65d2f78e277e`. Các dependency nhóm 2 trước đó nằm trong HANDOFF-GROUP2-ENTRY-VA-VD.md và HANDOFF-GROUP2-ORPHAN-RECOVERY.md. Chỉ nhập SHA cụ thể; không dùng range vì portal/wiki có commit xen giữa. Không nhập lại e101dcd đã có trong candidate thành f30c6bd theo điều phối.

Chưa deploy từ chat này, chưa xác minh candidate hoặc edge. Session final `01a1da56-27f9-7333-877f-d9dd7fc4dbe3` là đầu mối tích hợp/deploy staging. Các thay đổi portal/wiki/config và foreign luckyIcon trong Main không nằm trong commit nhóm 2. Goal lớn vẫn active.

## Hành vi được thay đổi

Worker mode của TongKim không tự đủ HP/MP hoặc teleport khi timer hết. Timer chỉ gọi Main travel adapter. Adapter đợi pulse cũ, gửi HP/MP hiện tại, đọc canonical death, lưu registered intent trước gửi, nhận ACK rồi dựng World theo vị trí/health server. Gateway `Net.server` tiếp tục đường riêng hiện có; không suy quyền Worker từ gateway. Worker không còn gửi tin `tkChet` mà dispatcher Worker chưa hỗ trợ.

Backend `/travel` kind revive khi nguồn D1 là380 nhận cùng hợp đồng CID/stream/seq/from/epoch/death token như hồi sinh khác. Chỉ nhận nhân vật đang chết, mã lần chết hiện tại, death.luc hợp lệ đã qua ít nhất8giây theo đồng hồ server, phe D1 đúng0/1. Không tin now/waited/phe/x/y/hp/mp đề xuất và không cho chọn thành hồi sinh. Chọn điểm đầu hậu doanh phe từ TK_DATA, chuẩn hóa terrain bằng serverTransfer.

HP/MP đầy là luật **TK Web hiện có**, khác public/ferry/PH/VA/VD10%; helper applyReviveState nhận luật do server chọn, không lấy từ request. Cùng một batch kiểm lại phe D1, CAS CID/ver rồi ghi HP/MP, xóa death và441, vị trí/clock/epoch, tkRevive marker và receipt. Phe thay đổi giữa read/commit làm guard thất bại và retry tính lại phe hiện tại; không commit điểm hậu doanh của snapshot cũ. Không trừ vàng/EXP, không tự phát thưởng trận.

Replay exact last receipt chỉ đối soát trạng thái hiện tại: không hồi/di chuyển lần hai, không làm sống một lần chết mới. Marker tkRevive bật fence pulse cho nguồn380: mọi nhip kể cả leave phải có frame CID/epoch của World hiện tại. Missing/stale/wrongCID bị409 trước health, claim, cursor hoặc presence effect. Nếu nhịp đã đọc trước hồi sinh nhưng đến lượt ghi sau, character CAS thua rồi retry vào fence; test đã ép đúng điểm ghi này và giữ nguyên toàn bộ row của winner.

Main gắn frame bất biến vào World lúc dựng, gửi trong cả pulse thường, pre-travel pulse, flush vị trí mở rương, leaveGame và pagehide. Không lấy epoch vừa cập nhật của hero để gắn cho trạng thái World cũ. World mới sau ACK/reload nhận frame mới. Fence mới chỉ áp dụng sau khi dùng TK signed revive; chưa thay thế toàn bộ raw travel gate.

## Lỗi startup phát hiện bằng game thật

Lượt browser đầu đã FAIL vì TK login cũ gọi `tong-kim viec:vao` để vào lại vị trí đã lưu, làm serverTransfer tăng epoch và đổi điểm trước hồi sinh. Không đổi assertion để chấp nhận thêm transfer. Đã sửa Worker tkDangNhap thành đọc revive-info, apply canonical state và dùng đúng vị trí đã lưu; không tạo lượt vào mới khi reconnect hoặc sau replay. Gateway giữ đường cũ. Client test chạy hàm Main thật hai lần để xác nhận không gọi entry API. Cả hai browser được chạy lại trên source cuối.

## Bằng chứng đúng bản

Clean index export `E:/ALL JX/NEWEST/.audit-release/combat-2825d01` (tên thư mục lịch sử). Worker SHA256 `e7a7c38edbd5fc7d293cf0729482fbd3e5e351b91731f51ce0e69464bd7a878b`. Native và hai game fixture cùng hash này. Client được HTTP serve đúng source cuối:

- Main: `b4b832034c67c353dbb422f106c2556b95e753e64295162886786f13de3a80e9`.
- TongKim: `e441fb40e774d0e1011a9b3ccc54e67ba22ce5527d7786d836f9041961f67a69`.

| Kiểm tra | Kết quả đã quan sát |
| --- | --- |
| tk-revive.mjs |8nhóm strict: hai phe/full health/canonical camp, clock early/future/missing/invalid, unsigned/wrong token/CID stream/epoch/destination/missing faction, rollback, faction race, later death replay, late pulse, actual in-flight old pulse CAS loss |
| tk-revive-client.mjs |5nhóm actual consumers: coalesce/no local heal, unknown ACK schedules only, old World response isolation, Main readonly saved TK startup, Worker predicted death không gửi tkChet không tự sống |
| revive-runtime.mjs |8nhóm workerd/D1 thật: các đường public/ferry/PH cũ, concurrent/replay/rollback/CID replacement, thêm TK cả hai phe với clock server, concurrent single effect, stale pulse409, **dispose/start Worker thật trên cùng persisted disk**, exact saved row/ver replay |
| tk-revive-browser.py | Actual Main/World/Net cả phe0và1; seeded corpse, timer tự tạo signed revive; request đã commit200rồi abortACK, client còn corpse/frame cũ/pending; reload cùng packet, đủ HP/MP đúngcamp, epoch không tăng lại, pendingnull; gửi stale rawpulse thực nhận409tk-life-changed |
| Hồi quy |revive-api10, activity-travel11, server-transfer13, revive-authority6, revive-state, revive-client, activity-entry-client2, travel-main-contract và TK admission13 đạt |

Browser xác nhận phe bằng **D1 membership thật**, snapshot phe client đã nhận, và canonical point so với điểm camp đã chuẩn hóa theo phe, không chỉ dùng nhãn file. Code/Python/SQL reviewer đã clear. Finding về nhãn phe chưa kiểm được sửa và cả hai phe chạy lại. Native trigger D1_ERROR là rollback cố ý; exit0, không nuốt lỗi kiểm.

Ảnh game thật trước/unknown/sau của mỗi phe ở `evidence-tk-revive/tk-{0,1}-{corpse,unknown,revived}.png`; summary.json chứa measured positions/health/death/epoch/frame/resources, exact lost request, stale response code và source hashes. Raw full JSON giữ tại `E:/ALL JX/NEWEST/.audit-release/.audit-release/tmp/tk-{0,1}-revive.json` (đường dẫn phát sinh khi chạy driver trong clean export). Không dùng ảnh báo cáo relay thay ảnh game phase này. Ảnh có dòng debug FPS/visibility sẵn của game; không chỉnh sửa ảnh để che trạng thái.

## Chạy lại và cutover

Tại clean export hoặc repo đã theo dõi các file:

```powershell
node --import ./backend/test/register.mjs backend/test/tk-revive.mjs
node --import ./backend/test/register.mjs backend/test/tk-revive-client.mjs
$env:AUDIT_TOOL_MODULES='C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules'
$env:TEMP='E:/ALL JX/NEWEST/.audit-release/tmp'
$env:TMP=$env:TEMP
node --import ./backend/test/register.mjs backend/test/revive-runtime.mjs
$env:AUDIT_REVIVE_FIXTURE='tk'
$env:AUDIT_TK_PHE='0' # chạy lại bằng1với fixture mới riêng
node --import ./backend/test/register.mjs backend/test/travel-game-server.mjs
# Ở terminal khác, dùng đúng URL READY của fixture đang sống:
python backend/test/tk-revive-browser.py http://127.0.0.1:PORT/ --phe 0
# Đóng fixture bằng GET URL/src/audit-travel-stop.js và xác nhận process exit0.
```

Không có migration mới. Release server/client cùng bản vì old client sau TK revive mới không gửi frame, sẽ bị fence từ chối. Không rollback bằng cách xóa death/receipt/marker, mở lại raw pulse không frame hoặc xóa history. Các fixture/native của lượt chốt đã được dispose/stop, không giữ server thử chạy nền.

## Phạm vi còn mở

Đây là quyền **thực hiện hồi sinh khi nguồn D1 ở380**, chưa phải server combat/death lifecycle TK hoàn chỉnh. Corpse browser được seed bằng fixture; không chứng minh bot/người đã gây chết qua một authority ledger. HP phòng RAM vẫn2.000.000 và timer phòng8giây chưa chung transaction với HP/death D1; bot/NPC/skill/effects cần thống nhất tiếp. Nguồn death D1 vẫn dựa báo cáo HP có giới hạn từ client.

Legacy death thiếu/hỏng/future clock giữ failclosed; cần một luồng đối soát tạo mốc chờ server an toàn, không cấp đủ máu ngay. Unknown ACK hiện dừng simulation theo pending travel; có lịch retry trong consumer nhưng Main không tick khi pending. Bằng chứng phục hồi là **reload/replay**, chưa có automatic in-session retry. Chưa xử lý mọi trap/entry/exit TK: raw source/destination khác còn là đường vòng, do đó không coi8giây này là bảo đảm thời gian hồi sinh trên toàn bộ API game. Cần signed run/incarnation và chặn mọi writer/đường rời phòng trước khi đóng F26.

Accepted st/crit/range/cooldown/skill resources còn mở; client danhNguoi hiện gửi src trong khi backend kiểm ref là điểm cần xử lý tiếp, không nhận là skill gate đầy đủ. Character-only signed receipt chưa đồng nghĩa room durability hoặc exactly-once scoring/rewards. Kiểm100người×60vòng1Hz vẫn chưa đạt (profile gần nhất FAILED11vòng/65,63giây), không hạ mục tiêu. Assets/edge/AI/progress/cost/vận hành/restore và toàn goal giữ mở; staging do final session phụ trách.
