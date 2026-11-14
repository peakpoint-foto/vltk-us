# Hồi sinh — checkpoint giao dịch máy chủ, F26 còn mở

## Phạm vi checkpoint

`POST /travel` nhận `revive-info` chỉ đọc và `revive` dùng chung registered stream, seq, CID, source zone và movement epoch. Yêu cầu hồi sinh phải mang token của trạng thái chết hiện tại; client không chọn tọa độ, HP hoặc MP. Máy chủ chọn landing từ travel catalog (thành/thôn, trừ bãi báo danh 325), bến Nam tương ứng ba thuyền, hoặc điểm doanh Phong Hỏa trong PH_DATA. Private VA/VD/TK chưa được nối trong checkpoint này.

Quy tắc Web hiện có là HP/MP 10% chỉ số máy chủ; đây là chính sách Web chuyển từ REVIVE_HP của Main, không phải tỷ lệ đã chứng minh từ engine PC. Health, marker chết, xóa buff hết khi hồi sinh, vé thuyền, vị trí, movement credit/epoch và receipt cùng một character CAS và batch. EXP/vàng không bị trừ lại khi hồi sinh. Phong Hỏa kiểm hero.ph.ngay và membership theo UID/slot/ngày UTC/ket=0, rồi kiểm lại cùng điều kiện trong batch trước CAS. Đây là bằng chứng enrollment ngày, chưa phải chứng minh generation của room/actor.

Replay trả vị trí, health và marker hiện tại. Receipt của lần chết A có thể được ACK sau lần chết B, nhưng không hồi máu, không clear marker/buff của B, không mang cờ yêu cầu client tự hồi sinh. Intent mới dùng token A bị từ chối. Các lỗi ghi hoàn tác cả trạng thái và receipt; CAS xung đột được đọc lại để ACK receipt của bên thắng.

`nhip` ưu tiên trạng thái chết trước nhánh khởi tạo clock, giữ HP0 dù client báo HP dương hoặc thêm cờ revive. Lần đầu quan sát HP0 tạo death UUID và áp phạt EXP một lần. Logic sức khỏe vẫn dựa trên báo cáo client đã kẹp tốc độ; checkpoint này **chưa chứng minh nguồn sát thương/death hoàn toàn do máy chủ quyết định**.

## Tích hợp thay đổi đồng thời

Export `clearNpcLuck` đang có tại worktree được tiếp nhận nguyên hành vi làm dependency của giao dịch hồi sinh. Call từng nằm ở nhánh nhip nhận HP dương đã chuyển sang `applyReviveState`, để chỉ clear khi hồi sinh được xác nhận. Thay đổi icon lucky trong Main của luồng khác không thuộc checkpoint này và không đưa vào commit.

## Kiểm chứng tại máy

- `revive-authority.mjs`: 3 nhóm qua, gồm HP dương giả, marker chết thiếu/zero clock, lần chết đầu và phạt một lần.
- `revive-state.mjs`: qua, gồm token legacy/CID/epoch, stats, paired landing, clear đúng buff, không heal lại khi đã sống.
- `revive-api.mjs`: 10 nhóm qua; public/ferry replay, death A/B, alive/stale stream/epoch/town, rollback, forced duplicate CAS, cả ba bến, PH active membership và ket đổi giữa read/batch.
- Review JS và SQL không còn finding trong phạm vi trên. Đây là strict SQLite test, chưa là chứng cứ native workerd/restart hoặc browser cho hồi sinh.

## Việc tiếp theo bắt buộc

Nối Main/World và persisted queue: gửi HP/MP khi flush death, lấy token sau canonical ACK, giữ chính xác intent nếu mất phản hồi, dựng corpse HP0 khi reload, áp canonical health mà không phát death penalty thêm. Hoàn tất VA/VD/TK bằng run/room proof thực và giữ reward/resource semantics. Sau đó native D1/restart, actual browser/lost ACK/multiaccount, guard raw zone change và những gate còn lại của tài liệu gốc. F26 và goal vẫn mở; không deploy staging vì luồng khác phụ trách.
