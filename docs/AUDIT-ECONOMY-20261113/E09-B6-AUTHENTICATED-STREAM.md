# E09/B6 — Cấp stream từ chủ phiên D1 hiện hành

Baseline b12ba88. RED hợp lệ60c3333:8ca chạy và thất bại vì handler chưa triển khai. Commit89c180b trước đó có lỗi cú pháp fixture, không tính là bằng chứng RED. Nhánh audit/online-economy-replay; chưa deploy.

## Thay đổi

POST /api/pve-stream là tuyến cần session đăng nhập và PVE_ACTOR_PREVIEW=1. Chỉ nhận đúng bốn trường o/cid/zone/membership với kiểu dữ liệu nguyên gốc; UID luôn lấy từ session. Đây là endpoint cấp/đọc lại stream, không có endpoint thực thi attack.

pve-action-owner.js dùng một SELECT JOIN để đọc nhân vật, version và pve_visits trong cùng snapshot SQL. Cần CID khớp tài khoản/slot, zone chuẩn hiện tại, membership v2/cid/visit/epoch/revision hợp lệ, không chứa private actors và đúng hash/world nguồn hiện hành. Membership do client đưa chỉ là điều kiện kỳ vọng; context gửi primitive được dựng lại từ dữ liệu D1.

Worker đọc owner trước khi gọi DO, giữ characterIntent và đọc lại sau phản hồi. Version đổi vì cập nhật độc lập được retry, stream cũ vẫn giữ UUID/seq; không ghi đè tài sản. CID, zone, visit hoặc membership không còn khớp trả409. Dedicated DO /stream kiểm identity field và tự đọc D1 một lần nữa. Hook verify chạy trong hàng đợi qcEvent trước issuance; đọc lại D1 sau commit trước phản hồi. Request nội bộ chỉ nhận UID/slot/CID/zone/membership, không nhận context hay chỉ số do caller tự dựng.

Mã phản hồi action chứa version hợp đồng1, CID/zone/membership/world và id/seq. Worker kiểm context và hình dạng phản hồi với nguồn D1 trước khi trả. Khi preview tắt, tuyến này trả404; không đổi cờ production.

## Bằng chứng

- 11/11 owner strict: issuance ổn định không ghi hero, chưa admission/thiếu visit/nguồn hỏng/private actors, raw type và fields giả, user/CID sai, preview off/missing namespace, reentry, thay nhân vật trong lúc await, concurrent gold giữ nguyên và retry, DO đọc D1 lại trước xử lý. Ca bổ sung thay CID tại read2 trong queue và read3 sau commit đều không trả action; internal context giả/sai world/user bị từ chối.
- 25/25 Worker/auth/D1/DO runtime: session thật, unauth401, issuance không sửa tài sản, cùng UUID sau workerd disk restart, previewoff404, reentry cần membership mới và staleCID409. Các ca B5 về receipt/actor atomicity còn đạt; không tuyên bố test mutation cố định1HP là native damage.
- Hồi quy action14/14, shared22/22 và admission19/19. Logs current-b6-*.
- JS reviewer đã duyệt source và tự chạy owner8/action14/runtime25; ba ca owner cuối bổ sung fault-injection/negative assertions, không đổi source logic. Comment về scope primitive được cập nhật theo endpoint issuance mới.

## Giới hạn và bước kế tiếp

Đọc D1 và commit DO không phải một giao dịch phân tán. Nếu nhân vật thay đổi sau precheck nhưng stream đã commit, postcheck từ chối ACK; có thể còn row stream mồ côi cho CID cũ. Không tự xóa hoặc mở lại sequence. Hành vi này được test và chưa tác động tài sản vì phase chỉ cấp stream. Cần chính sách đối soát/thu hồi có kiểm chứng; giới hạn256CID/world của B5 vẫn áp dụng.

Không được coi kiểm tra issuance là quyền thực thi attack lâu dài. Mỗi action tương lai phải kiểm owner/CID/visit hiện hành, đồng thời giải quyết tính nguyên tử của tài nguyên D1 với actor/receipt DO. Learned skill, interval/range/LOS, native damage/RNG, AI/HP/death/revive, death reward, client reconciliation và full positive gameplay còn mở. E09 legacy kill-only reward vẫn OPEN; không đánh dấu đã sửa khai kill chỉ từ stream hợp lệ.
