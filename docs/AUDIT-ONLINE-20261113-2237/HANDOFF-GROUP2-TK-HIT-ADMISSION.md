# Nhóm 2 — chặn đòn Tống Kim bị từ chối tới nạn nhân

## Bản bàn giao và tích hợp

Code GREEN `21d56ba861c3f5465489440e886717343a1217ac`, nhánh `audit/sn-mcv-combat-budget`, repo `E:/ALL JX/NEWEST/WEB VERSION`. Đây là checkpoint nhỏ tiếp theo sau bàn giao orphan VA/VD code `694a76cabfdbb01444d2363b75882744408b29c5` và docs `c4c2d1b73f9845088b5acbeb8aef3904c0f11669`. Chuỗi signed-entry cũ được ghi trong HANDOFF-GROUP2-ENTRY-VA-VD.md; không nhập lại e101dcd đã thành f30c6bd trong candidate theo điều phối.

Chỉ lấy explicit SHA của nhóm 2; không cherry-pick range vì có commit portal/wiki của luồng khác xen giữa. Không dùng toàn bộ working tree làm nguồn release. Commit này có một file production `backend/src/phong/tongkim.js`, ba file kiểm thử Tống Kim mới được theo dõi (hai file regression vốn bị ignore), một kiểm thử native cập nhật và trình chụp ảnh báo cáo. Không đổi client, schema hoặc cấu hình remote.

Chat này chưa nhập candidate, chưa deploy và chưa xác minh edge. Session final `01a1da56-27f9-7333-877f-d9dd7fc4dbe3` tiếp tục là đầu mối tích hợp/deploy duy nhất. Người dùng yêu cầu báo cáo kèm ảnh sau mỗi phase; ảnh và JSON của checkpoint nằm trong `evidence-tk-hit/`.

## Lỗi và hành vi sau sửa

Trước sửa, `satThuongTK` gửi `tkt` với nguyên `m.v` và `m.st` tới nạn nhân rồi mới gọi kiểm tra sát thương. Ví dụ chiêu chưa học bị máy chủ bỏ nhưng nạn nhân vẫn nhận sát thương/choáng/độc từ gói đó.

Sau sửa, hàm kiểm tra/trừ máu phòng chạy trước và chỉ trả kết quả khi đòn được nhận. Thiếu người đánh hoặc mục tiêu, người đã chết hoặc HP không dương, cùng phe, chiêu chưa học, số khai quá lớn, không có sát thương server hợp lệ, ngân sách bằng 0 hoặc trận kết thúc đều không chuyển tiếp `tkt`. Không còn dùng số sát thương client làm fallback khi thiếu chỉ số server. Hạ người/điểm vẫn theo đường server cũ và không cộng lần hai khi đánh corpse.

Đòn được nhận chuyển tiếp mức server tính sau trần/ngân sách, **trước hấp thụ**. Client hiện vẫn chạy `World.guard`, nên chuyển số sau hấp thụ sẽ trừ hấp thụ hai lần. Thứ tự công thức hấp thụ server và client chưa hoàn toàn đồng nhất; checkpoint này không giải quyết toàn bộ sai lệch HP PvP.

## Bằng chứng và giới hạn

Clean index export kiểm thử: `E:/ALL JX/NEWEST/.audit-release/combat-2825d01`. Đây là tên thư mục lịch sử, không phải định danh commit của phase.

- Worker SHA256: `57ca6ce2256bf523843a7ff2dce13d34f17e0e6e944def6d0a4707fb57c6d33c`.
- Production TK source SHA256: `f344568ed353f5bf9c079c6a9d558df466edb4bbdcea5cb624ff4fed3e29cdcd`.
- `tongkim-hit-admission.mjs`: 13 nhóm đạt, gồm các đường từ chối, số server thay số khai, trần trước hấp thụ và lethal chỉ tính một lần. RED đã tái hiện lỗi ngay ở ca chiêu chưa học: vẫn nhận nguyên gói stun/poison.
- `tongkim.mjs`: 11 nhóm regression bot/điểm/skill/HP đạt.
- `tongkim-schema.mjs`: 5 nhóm schema/migration/menu/payout đạt, không đổi schema trong phase này.
- `tongkim-runtime.mjs`: 7 nhóm local workerd/D1/DO đạt, có hai người đăng nhập qua WebSocket thật. Người đánh gửi chiêu chưa học kèm stun, số khai khống kèm độc, rồi một đòn thường hợp lệ. Thông điệp hợp lệ sau cùng làm mốc FIFO; nạn nhân chỉ nhận một `tkt`, `v=2` theo server thay cho khai `v=1`, `st=null`.

Không dùng một khoảng ngủ ngắn làm bằng chứng không có tin. Kiểm thử native đợi tin hợp lệ đi sau hai gói bị từ chối trên cùng kết nối đã được máy chủ xử lý tuần tự. JSON lưu đúng gói quan sát được; không chứa cookie/mật khẩu. Ảnh `wire-report.png` là ảnh Chromium chụp **báo cáo gói tin local**, không phải ảnh UI game hoặc staging. Các khẳng định mới đều được đánh dấu phạm vi này; không mượn ảnh game của phase khác làm bằng chứng.

JS review: không có finding cần sửa, đã chạy 13 nhóm. Python review: renderer escape HTML, assertions đúng dữ liệu, đóng browser trong finally; clear. Không có SQL production mới nên không cần migration hoặc thay dữ liệu từ phase này.

## Chạy lại

Tại repo hoặc clean export đã có file theo dõi:

```powershell
node --import ./backend/test/register.mjs backend/test/tongkim-hit-admission.mjs
node --import ./backend/test/register.mjs backend/test/tongkim.mjs
node --import ./backend/test/register.mjs backend/test/tongkim-schema.mjs
$env:AUDIT_TOOL_MODULES='C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules'
$env:TEMP='E:/ALL JX/NEWEST/.audit-release/tmp'
$env:TMP=$env:TEMP
$env:TK_AUDIT_REPORT='E:/ALL JX/NEWEST/.audit-release/tmp/tk-hit-wire.json'
node --import ./backend/test/register.mjs backend/test/tongkim-runtime.mjs
python backend/test/tongkim-evidence.py $env:TK_AUDIT_REPORT docs/AUDIT-ONLINE-20261113-2237/evidence-tk-hit/wire-report.png
```

Native test không gọi remote binding. Report chỉ được ghi sau tất cả assertion; lỗi kiểm thử không được đổi thành PASS. Trình chụp ảnh đọc report có sẵn, không tự chạy lại native test; kiểm tra hash/report đúng bản trước khi dùng cho release.

## Việc tiếp theo vẫn mở

Tống Kim chưa có death/respawn authority hoàn chỉnh: phòng RAM dùng HP 2.000.000, tick hồi sau 8 giây; client gửi `tkChet` nhưng dispatcher chưa có handler, client tự đủ HP/MP và teleport; HP/death D1 và phòng chưa có một transaction/lifecycle chung. Đây là bước cần thiết kế tiếp, không thể tuyên bố xong từ việc khóa relay.

`st` của **đòn được nhận** vẫn theo client; crit còn theo client; chiêu mới kiểm đã học, chưa đủ nội lực/cooldown/range/cast validation. `viTriTK` còn nhận row vị trí theo tên bất kỳ; entry/exit TK chưa dùng shared signed travel intent. Phòng chưa durable hóa lifecycle/incarnation; reconnect/restart và các nguồn đòn bot/NPC/skill visual còn cần kiểm riêng. Client prediction tiếp tục phải mượt nhưng quyền sát thương/thưởng phải về server theo yêu cầu đã chốt.

Goal gốc vẫn active: combat/AI/alive/tầm đánh/quyền progress/raw travel guard toàn game, kiểm 100 người × 60 vòng 1 Hz, Assets/edge/vận hành/restore chưa đóng. Profile 100 người gần nhất vẫn FAILED 11 vòng/65,63 giây; không hạ mục tiêu và không dùng checkpoint này thay bằng chứng tải. Rollback code này sẽ mở lại lỗi ghost-hit; ưu tiên giữ admission gate khi sửa lifecycle, không bật lại chuyển tiếp trước xác thực.
