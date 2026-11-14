# Hồi sinh — checkpoint giao dịch máy chủ, F26 còn mở

Cập nhật checkpoint sau444bf10: VA/VD exit/revive đã được nối tại [KHAC-PHUC-THOAT-AI-HOI-SINH.md](KHAC-PHUC-THOAT-AI-HOI-SINH.md). Tài liệu này giữ bằng chứng lịch sử của public/ferry/PH. Browser saved-state async wait cũ không đáng tin riêng lẻ; checkpoint mới đã sửa helper và chạy lại publicrevive cùng publictravel/ferry trên Workerf0094589, không page error. Các assertion trạng thái và native của checkpoint cũ vẫn là chứng cứ riêng; không dùng asyncwait cũ như một điều kiện đã chứng minh.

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

## Checkpoint client và native tiếp theo

Đã nối Main deathBox cho public/ferry/PH vào shared durable queue. Flush trước chuyển bãi gửi cả HP/MP; sau canonical pulse ACK mới hỏi `revive-info` và chuẩn bị intent. Phát hiện và sửa lỗi giao thức cũ: Main gửi HP/MP trong `s`, nhưng nhip chỉ đọc field ngoài cùng, nên báo cáo máu của heartbeat thật từng bị bỏ qua. Nhip hiện hỗ trợ cả hai dạng. EXP chết dùng bãi D1 nguồn đã đọc trước khi xử lý yêu cầu; giữ miễn phạt của VA/VD/PH/TK, không lấy bãi client muốn tới làm căn cứ miễn phạt.

`canonical-health.js` áp trạng thái chết HP0 khi dựng lại World và không gọi onDeath thêm. Khi máy chủ bác dự đoán chết bằng máu dương, nó bỏ latch reviving/deadT và đóng bảng chết. Travel ACK luôn dùng health hiện tại. Queue hồi sinh yêu cầu health hợp lệ trước khi bỏ pending. PH startup giữ bãi và tọa độ đã lưu thay vì tự chọn thành công khai; quyền hồi sinh vẫn kiểm membership trên server.

Clean index export: `E:/ALL JX/NEWEST/.audit-release/combat-2825d01`. Worker SHA256:
`16164960eadb8c41a67a41770cddd378659e0e1cd6fee4e73d845b7f75e43ffc`.

Kiểm tra trên bản export này:

- Strict authority, state, API10, client, drink replay11 và hồi quy public/ferry queue/Main/geometry/replay đều qua.
- `revive-runtime.mjs` 7 nhóm native HTTP/auth/D1 qua: raw nested positiveHP, receipt qua workerd restart cùng disk, deathA/B, duplicate, rollback, ba thuyền, PH active enrollment và owner/CID.
- Native inventory12, presence3, public travel4 qua, cùng Worker hash trên. Các dòng D1_ERROR trong ca rollback là lỗi trigger được cố ý gây và kiểm hoàn tác.
- Chromium thật `revive-game-browser.py` qua ba fixture nguồn 53,337,580: reload corpse HP0 không phạt thêm; bấm nút UI, nhận200 ở proxy rồi bỏ phản hồi; ba interval không bị heartbeat cũ ghi đè; reload ACK đúng tọa độ và HP dương; mark deathB tại D1 fixture, replay packetA giữ HP0/markerB; reload và bấm hồi sinhB bằng intent mới. Mỗi lần chỉ một epoch, không mất vàng/EXP thêm, clear441, không page error. Đây là kiểm tra corpse được seed bằng fixture, chưa chứng minh nguồn sát thương thật.

Nguồn HTTP browser khớp byte với Git index đã export:

| File | SHA256 |
| --- | --- |
| src/game/main.js | 991503437e8cc20267cb9f86c5ebee47673291e3197bf23d9991b36702da00a5 |
| src/game/travel-queue.js | 512dc8bf6e6a643a4431daacca39068309d3851202871cf4488b0cef394bb98d |
| src/game/canonical-health.js | a144eff8ed275e25d467a57839c29bd1cb9c72a90c0ee739ae0cfb7d547f31a9 |

Bằng chứng cục bộ: `.audit-release/tmp/revive-browser-53.json`, `revive-browser-337.json`, `revive-browser-580.json` và PNG cùng tên. Browser dùng click `.jw-link[data-n=OK]` vì label span có pointer-events:none; API replay dùng fetch trong browser để giữ hành vi cookie Secure trên loopback. Không sửa chính sách cookie hoặc CSP để vượt fixture. Review Python đã yêu cầu assert HPdương ở lần hồi sinh đầu; đã thêm và chạy lại cả ba mode trên export.

## Việc tiếp theo bắt buộc

Hoàn tất VA/VD/TK bằng run/room proof thực và giữ reward/resource semantics; các handler chết cũ của VA/VD mới chỉ chuyển bãi, TK vẫn có local respawn cần thay. Kiểm nguồn sát thương/death và thuốc/buff theo server, cổng/caller matrix, guard raw zone change, profile100/60vòng1Hz, Assets-edge và vận hành của tài liệu gốc. Raw nhip public zonechange vẫn chưa được khóa, chưa được coi cả phase an toàn để deploy. F26 và goal vẫn mở; không deploy staging vì luồng khác phụ trách.

## Bàn giao triển khai và rollback

Ảnh sau kiểm thử bằng giao diện thật (nhân vật fixture, không phải staging):

![Hồi sinh về Ba Lăng](evidence-revive/revive-browser-53.png)

![Hồi sinh từ thuyền về bờ Nam](evidence-revive/revive-browser-337.png)

![Hồi sinh tại doanh Phong Hỏa](evidence-revive/revive-browser-580.png)

Checkpoint server `972a071`; checkpoint client tiếp theo nằm cùng nhánh `audit/sn-mcv-combat-budget`. Chưa push/deploy, không có migration mới trong phần hồi sinh này; PH dùng schema đã có. Không cherry-pick riêng nhánh chặn HP của nhip mà thiếu đường hồi sinh/client tương ứng. Rollback theo cặp thay đổi client/server, giữ nguyên dữ liệu receipt/cursor và schema; không xóa ledger để xử lý lỗi. Người phụ trách staging cần đợi hoàn tất các luồng private và toàn gate F26 rồi tự chạy lại bằng chính artifact định deploy. Các hash ở đây chứng minh fixture local, không chứng minh trạng thái staging.
