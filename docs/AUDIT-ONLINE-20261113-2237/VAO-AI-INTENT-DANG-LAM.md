# F26 — signed entry server checkpoint, chưa hoàn tất phase

Sau e101dcd. Turn trước là tiến triển có commit và ảnh VA/VD exit/revive. Phần tiếp theo là entry barrier/receipt, không thay đổi mục tiêu tổng. Staging vẫn do luồng khác phụ trách.

## Đã làm và bằng chứng

RED017c08e: shared activity-enter chưa có, alias entry bỏ qua intent nên không có receipt để ACK. Test ban đầu mong replay sau exit cùng stream đã được điều chỉnh đúng contract ledger: chỉ last receipt mỗi stream được giữ. Test GREEN dùng stream thứ hai cho exit như trường hợp reload mở cursor mới, rồi replay receipt entry ở stream đầu để kiểm nó không mở/trừ phí run mới. Không giả định ledger lưu mọi seq trong lịch sử.

`activity-entry.js` nhận shared CID/registered stream/seq/source zone/epoch, fingerprint activity/cap/test. `/travel` kind activity-enter delegate tới VA/VD bằng parsedBody, không đọc body lần hai. Alias có intent dùng cùng đường. Replay chạy trước normalize/eligibility, trả vị trí/nhân vật đang lưu, không ghi thêm hoặc tạo UUID mới. Entry mới ghi fee, run UUID, position/epoch và receipt trong cùng existing character CAS. VD slot nay kiểm integer0..2, không ép0.5 thành0.

Review phát hiện eligibility denial còn lỗi thường, khiến queue tương lai không clear được pending. Đã sửa mọi signed eligibility branch trả NV/drinks/CID/version/epoch từ ORIGINAL row.data, không trả clone đã normalize. Eight strict groups bao gồm thiếu phí VA và active VD run, kiểm frame gốc và DB nguyên vẹn. JS review đã clear; thực tế sendTravel/queue denial integration còn là gate của bước client.

Clean index export `E:/ALL JX/NEWEST/.audit-release/combat-2825d01`:

- `activity-entry.mjs`:8 nhóm qua: cross-alias exact replay, stream khác đóng run rồi entry cũ chỉ ACK, health unchanged, rollback, forced same-intent CAS, invalid/stale stream/cap/origin và canonical eligibility denial.
- `activity-travel-runtime.mjs`:5 nhóm qua full Worker HTTP/auth/D1/actual VD WS/restart/rollback/CID/account. First VA và first VD entry nay dùng signed shared route rồi cross-alias replay, kiểm exact row/version unchanged.
- Worker SHA256 `bd256efd8ef51879926138649c9f72e59edfc6a18f7ca92a60f03159cc1b2569`.
- Trước canonical-denial fix, activity exit11, stale pulse, activity-atomic16, server-transfer13 và Main contracts qua; không gộp chúng thành browser proof cho entry mới.

## Chưa làm — không được gọi là gate đã đóng

Client vẫn gọi legacy unsigned entry. Nó được giữ tạm trong API khi chưa có kind activity-enter/intent, để không cắt đường chơi trước khi nối client. Shared /travel luôn yêu cầu intent. Vì vậy lỗ replay qua unsigned entry **chưa đóng toàn bộ**, và chưa có browser proof/ảnh mới cho entry. Không deploy, không kết thúc F26 từ checkpoint server này.

Tiếp theo: TravelQueue action activity-enter (VA cap option, không cần run/death); Main/ViemDe entry qua travelAction để await old pulse + flush pending HP/combat trước mutation, persist trước gửi, timeout giữ packet và startup replay. Signed rejection phải qua actual sendTravel/queue.reconcile test, cùng active/dead/fee/cap cases; bổ sung canonical health vào entry response nếu client ACK contract cần. Sau mọi consumer kể cả __vaGoi/NPC/autojoin đã nối, bỏ legacy unsigned bypass và kiểm remote entry replay sau run mới. Native restart/concurrency/rollback và browser lostACK/reload/entry-exit/runB phải chạy lại trên cùng artifact, chụp ảnh UI thật rồi báo cáo phase.

Giữ orphan recovery, TK respawn, nguồn death/skill/combat, VA progress/xongDot, item Hành nhân, toàn caller/zoneguard, 100người/60vòng1Hz, Assets-edge/operational/restore và AI/range/dự đoán theo server. Foreign Main luckyIcon vẫn để ngoài commit. Không có migration mới; không xóa cursor/receipt/history để rollback hoặc làm test xanh.
