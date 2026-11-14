# Nhóm 2 — admission actor Tống Kim và một nguồn điều khiển bot

## Checkpoint và tích hợp

Code GREEN **54b50a4eabf8374dc488ade5752a8aa6e968ccc4** trên nhánh `audit/sn-mcv-combat-budget`, repo `E:/ALL JX/NEWEST/WEB VERSION`. Nhập sau TK signed revive `88cbd0c4193756837b1acc7068e34230ed254ea0` và các dependency explicit trong HANDOFF-GROUP2-GREEN-AFTER-E101.md. Không lấy HEAD/working tree hoặc range kéo CMS/portal/wiki. Commit actor không chứa Main hoặc cấu hình deploy; foreign luckyIcon vẫn ngoài scope.

Chưa nhập candidate/deploy/verify edge từ chat nguồn. Session final `01a1da56-27f9-7333-877f-d9dd7fc4dbe3` vẫn giữ staging duy nhất; nguồn chỉ kiểm local và bàn giao sau review. Không coi đây là hoàn tất sổ máu/combat/F26/goal.

## Những đường đã khóa

Socket đã đọc D1 để xác thực tên/CID/bãi mỗi tin. Query nay lấy thêm ver và tạo snapshot TK riêng từ đúng hàng đó: UID/slot/CID/ver/epoch/zone/canonical x,y và trạng thái chết. Không dùng projection presence để cấp quyền combat hoặc AI; không thêm query mỗi tin. Idle check refresh=false vẫn không ghi đè snapshot combat mới.

`tkn` và `tkd` phải có frame CID/epoch từ World hiện tại và actor sống theo snapshot D1. Missing snapshot/frame, sai owner/slot/CID/epoch, known-dead actor, socket đóng hoặc sai bãi đều không sửa HP/status/điểm. RAM tự đánh dấu sống sau8giây không còn đủ để cấp quyền đánh cho corpse D1. Đây là kiểm ở snapshot admission, **chưa phải transaction xuyên D1 và DO**.

Snapshot actor monotonic theo CID/ver; read cũ không sửa actor hoặc tọa độ phòng, same-version conflict bị từ chối. `ph.vt` của người chỉ cập nhật từ các read D1 này. `viTriTK` không còn nhận bất kỳ row client nào để đổi chỗ người khác/bot. Bot chọn mục tiêu, giữ target và AoE bỏ qua actor đang được snapshot xác nhận chết. Snapshot được làm mới lúc join/tin WS; bot tick chưa tự đọc/commit một ledger vị trí/life mới mỗi tick, nên chưa coi là actor authority nguyên tử/đầy đủ.

Worker `goiPTK` luôn `chu:''`, `serverBots:1`, không cấp não bot cho client đầu tiên. Server vẫn chạy bot hiện có. Client nhận cờ này và không làm chủ bot; callback Worker không được gửi đòn mang nguồn bot/peer như đòn của mình. Gateway Net.server giữ protocol riêng đã có.

Protocol Worker yêu cầu `ref` canonical: chuỗi rỗng cho đòn thường hoặc ID dương tối đa7chữ số; ref thiếu/loại sai/số thập phân/leading-zero/overflow/conflict với src bị bỏ, không fallback src thành đòn thường. Declared skill tiếp tục phải nằm trong skills D1. `tkTrungNguoi` giữ mã chiêu thật. Đạn local `tkTrung→hit→tkHit→danhBot→guiTin` giữ skill ID qua metadata; chỉ local source mới tạo metadata và chỉ local player trong Worker mode dùng nó. Đạn bot/peer phát lại không được đổi thành quyền người chơi. Gateway vẫn dùng nguồn cũ.

Main đã có World frame từ phase revive. TongKim gửi frame với cả tkn/tkd, reset queue khi thay World và từ chối callback của World cũ, tránh gắn epoch mới cho đòn/status cũ. Đã kiểm actual chain, không chỉ tìm chuỗi trong source.

## Bằng chứng đúng build

Worker SHA256 **4bafb072ad343be16b2e764a9aff0d99d4cb66ac0d6d496306ea0fde4fb00554**, clean index export `E:/ALL JX/NEWEST/.audit-release/combat-2825d01`. Tên thư mục lịch sử không phải SHA checkpoint. Client HTTP source:

- Main: b4b832034c67c353dbb422f106c2556b95e753e64295162886786f13de3a80e9 (không đổi trong phase actor).
- TongKim: 5ee8d0f2e19c184475ee6c4b96400f8847206265972e2c7b78c779ba9816d277.
- tkbot: c0e13220179e41512eca45443036c9b26912fa9b69027d8272172fa9e573efca.

| Bộ kiểm tra | Kết quả |
| --- | --- |
| tk-actor.mjs |14nhóm: D1corpse/RAMalive, missing/wrong frame/owner, canonical ref và malformed aliases, empty damage+forged stun, tkh forge, no client host, monotonic D1 projection, bot bỏ corpse rồi chọn live actor |
| tk-actor-client.mjs |6nhóm actual consumers: frame/ref, local projectile full chain, direct skill, bot/peer negative attribution, queue/closure old World fence, gateway nonchange |
| tongkim.mjs |11nhóm bot/điểm/buff/HP/skill regression đạt; vị trí setup nay qua actual actor projection, packet fixture có frame/ref rõ |
| tongkim-hit-admission.mjs |13nhóm relay/cap/reject regression đạt với actor hợp lệ, không làm test pass nhờ thiếu snapshot |
| socket-combat-snapshot.mjs / ws-security.mjs |7 / 6nhóm đạt, một read refresh, revoke/lease/close race và delayed idle vẫn giữ quyền đúng |
| tk-revive.mjs / tk-revive-client.mjs |8 / 5nhóm hồi quy đạt |
| tongkim-runtime.mjs |9nhóm workerd/D1/DO thật, hai authenticated WS; dead actor/old frame/src bị chặn, live new frame sau signed revive đánh lại được; positions/botHP không bị forge, no client bot owner |
| tk-revive-browser.py --actor | Actual Main/World cả hai phe, serverBots=1/clientHost=false trước và sau mấtACK/reload; corpse/fullHP/camp/CID/epoch/pending/stalepulse giữ đúng, không pageerror |

Native negative proof không dùng ngủ hoặc periodic tk snapshot làm barrier. Sau khi ghi corpse, fixture kiểm ver tăng đúng1; gửi tkn/tkd/tkh rồi yêu cầu rejoin sai slot trên **cùng** socket. Phải quan sát close1008 với reason chính xác `sai bai hoac nhan vat`, nên không nhầm đóng sớm do refresh lỗi là đã xử lý hết queue. Chỉ sau close mới signed revive, reconnect và gửi old-frame/legacy-src rồi một đòn hợp lệ; tkt hợp lệ là FIFO barrier của victim wire. Snapshot phatTK ngay trước tkt chứa botHP/canonical vị trí để kiểm hậu quả. JSON `wire.json` chỉ được ghi sau tất cả assertions.

JS reviewer phát hiện mất skill ID ở đường đạn local trúng bot; đã sửa và chạy actual chain cùng negative bot/peer/gateway. Native fixture tăng explicit version và assert close reason để làm bằng chứng không mơ hồ. Python reviewer clear cờ --actor/source hashes/report scope. Tất cả finding liên quan đã giải quyết; không có SQL write/migration mới.

Ảnh game thật hai phe `evidence-tk-actor/tk-0.png`, `tk-1.png`, cùng `summary.json` lưu actual flags/frame/health/position/source hashes; `wire.json` lưu measured native packets. Cờ host không hiện thành nhãn UI, vì thế không dùng ảnh đơn lẻ chứng minh host=false; giá trị được đọc từ client state đã nhận snapshot và được assert. Ảnh/corpse fixture không chứng minh combat gây chết.

## Chạy lại và cutover

```powershell
node --import ./backend/test/register.mjs backend/test/tk-actor.mjs
node --import ./backend/test/register.mjs backend/test/tk-actor-client.mjs
node --import ./backend/test/register.mjs backend/test/tongkim.mjs
node --import ./backend/test/register.mjs backend/test/tongkim-hit-admission.mjs
node --import ./backend/test/register.mjs backend/test/socket-combat-snapshot.mjs
node --import ./backend/test/register.mjs backend/test/ws-security.mjs
$env:AUDIT_TOOL_MODULES='C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules'
$env:TEMP='E:/ALL JX/NEWEST/.audit-release/tmp'
$env:TMP=$env:TEMP
$env:TK_AUDIT_REPORT='E:/ALL JX/NEWEST/.audit-release/tmp/tk-actor-wire.json'
node --import ./backend/test/register.mjs backend/test/tongkim-runtime.mjs
# Game fixture như HANDOFF-GROUP2-TK-REVIVE, phe0/1 mỗi fixture mới:
python backend/test/tk-revive-browser.py http://127.0.0.1:PORT/ --phe 0 --actor
```

Test ws-security trước bị ignore đã được theo dõi để clean export tái chạy được; không thay assertion cũ. Fixture ordinary hit cũ nay ghi rõ ref rỗng và actor/frame để qua đúng protocol mới. Tất cả fixture/native của lượt chốt đã terminal/disposed/stopped.

Backend/client cần đi cùng contract: old client gửi src/no frame sẽ bị từ chối, không mở compatibility fallback làm mất life/skill gate. Không rollback bằng xóa snapshot/receipt/death hoặc khôi phục tkh forge/client host. Các receipt/state bền của phase trước giữ nguyên. Final phải tích hợp và kiểm candidate riêng; hash local này không chứng minh staging/edge, và có thể khác candidate do parent tracked CMS/portal khác.

## Gate tiếp tục

Sổ HP/death phòng/D1 chưa thống nhất, HP RAM2.000.000/timer hồi8giây chưa thay bằng health transaction. Bot/NPC/skill còn gây hiệu ứng client; chưa có durable combat receipts/run/incarnation/scoring/AI clock. Accepted st/crit, MP/cooldown/cast/range/terrain và account-wide attack budget TK vẫn mở; TKD thiếu stats còn fallback legacy và phải xử lý ở bước damage ledger, không coi là quyền sát thương hoàn chỉnh. Ref chỉ xác thực skill **được khai**, không chứng minh một cast hoặc ngăn client tự khai đòn thường.

TK signed entry/exit/trap/raw-zone gate/legacyclockrepair/automatic unknownACK retry còn mở. Profile100người×60vòng1Hz vẫn FAILED11vòng/65,63giây gần nhất, không dùng các test trên thay tải. Assets/edge/vận hành/restore và toàn goal tiếp tục active. Bước tiếp theo là hợp nhất sát thương/health/death commit và UI reconciliation trên nguồn actor đã khóa này.
