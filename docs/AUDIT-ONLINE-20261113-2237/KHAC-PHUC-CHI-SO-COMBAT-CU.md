# F12 — Socket giữ chỉ số và quyền chiêu cũ

## Bằng chứng lỗi

`vaoWS` tính sock.chiso/skills/fac/lvl khi vào nhân vật. Trước sửa, `dungBaiWS` đọc lại hàng nhân vật mỗi tin nhưng chỉ xác nhận id/tên/bãi, nên thay đổi thuộc tính, trang bị hoặc chiêu trong D1 không làm mới quyền chiến đấu của kết nối đang mở.

Checkpoint RED c54e835: unit nhân vật ban đầu str=500, sau đó bỏ thuộc tính trong DB; chỉ số socket vẫn là damage [101,102] và QC trừ 102 HP thay vì 2. Native workerd/D1 RED độc lập: cùng socket ban đầu damage 2, cập nhật str=50 trong D1 rồi qcd vẫn gây 2 thay vì 12. Native RED kết thúc exit 1, đã dispose. Không sửa HP quái hoặc xóa budget để dựng kết quả.

## Thay đổi

Sau khi `dungBaiWS` xác nhận socket còn mở, đúng nhân vật/tên/bãi/transport, tính lại tinhChiso từ hàng vừa đọc và thay chiso,skills,fac,lvl. Không lấy trường combat từ message client, không nhận identity mới và không thêm truy vấn D1. Khi bản ghi không hợp lệ/không đọc được thì từ chối tin, không thay quyền trên socket. Chiêu/phái/cấp bị bỏ trong dữ liệu hiện tại trả về giá trị mặc định như lúc vaoWS.

Giữ nguyên budget đòn theo UID/slot/id nhân vật và receipt/EXP. Chú thích pvp.js đã sửa để mô tả nguồn chỉ số được làm mới trước tin combat.

## Kiểm chứng

- socket-combat-snapshot: 7 nhóm đạt, gồm thuộc tính/chiêu/cấp/phái thay đổi; QC dùng damage mới; bỏ trường tùy chọn làm mất quyền cũ; sai UID/slot/id/tên/bãi/transport hoặc JSON lỗi; một lần đọc hiện có và lỗi DB; socket đóng trong lúc đọc không đổi quyền; idle read cũ không ghi đè snapshot mới.
- zone-authority 9 nhóm, qc-combat 9 nhóm, qc-authority 9 nhóm và ws-security 6 nhóm đạt.
- ws-runtime cuối: 16 nhóm workerd/D1/DO đạt, exit 0 và đã dispose. Trên cùng socket cập nhật str=50 làm đòn gây 12 HP, bỏ str làm đòn sau trở về 2 HP; chỉ chờ 150 ms thật để có credit, không sửa ngân sách trong fixture.
- Review JavaScript phát hiện race ghi đè: timer idle gọi dungBaiWS ngoài hàng đợi tin có thể giữ read cũ rồi trả sau message mới. Checkpoint RED 4aaedba giữ ca gate hai read, kết quả sai 102 thay vì 2. Đã sửa timer gọi validation-only (`refreshCombat=false`), chỉ tin trong hàng đợi serialize cập nhật combat. Cả code reviewer và reviewer JavaScript xác nhận không còn blocker; reviewer JavaScript chạy 7 nhóm đạt.
- V8 ghi nhận 19/19 block range trong riêng hàm dungBaiWS được thực thi bởi test snapshot. Bằng chứng có hash source và offset tại socket-combat-snapshot-coverage.json; không phải coverage toàn Phong, Worker hoặc toàn audit.

Runtime dùng source xuất từ Git index vào ổ E; không chứa sửa NPC/revive/UI unstaged của chat khác. Sau sửa race đã chạy lại ws-runtime đủ 16 nhóm/exit 0/dispose. Profile 100 candidate trước sửa idle-race (b0146a18) chỉ 33 vòng/60,688 giây, nhịp p95 3.339,91 ms và WS p95 237,47 ms; failed/dispose. Giữ report/hash để phân tích, không dùng nó xác nhận bản cuối.

Profile cuối b89d5585-dec0-46cb-8512-430caf439a5b, SHA256 bundle `6a728ec53c491d2a021ff9c4e3c81d72b494e95163d791487a5945c2a175f439`: 100 người, 36 vòng/60,215 giây, nhịp p95 1.784,63 ms, WS p95 229,93 ms; failed/exit 1 và đã dispose. Chạy sau runtime, không chạy đồng thời với một bộ runtime khác; soak lease riêng vẫn cùng máy. Chưa đủ để kết luận tác động nhân quả lên độ trễ hoặc đạt tải 100, không thay tiêu chí 60 vòng để gọi PASS. Đây chỉ là nhịp hiện diện/đọc QC, chưa phải combat dưới tải.

## Giới hạn và bàn giao

Đây là snapshot tại thời điểm server đọc hàng nhân vật trước xử lý tin. Chưa tạo transaction xuyên D1/DO hoặc chứng minh loại bỏ mọi race khi nhân vật đổi sau lần đọc, lúc action đang chờ hàng đợi. Phép tính tinhChiso hiện tại vẫn có các giới hạn được ghi trong chiso.js; phase không chứng minh công thức toàn bộ buff/chiêu hoặc cân bằng combat.

Tốc đánh/ý định chiêu, nội lực/hồi chiêu, quyền target, vị trí quái, tầm đánh và cổng bản đồ vẫn cần hoàn tất. Gate tải 100, outage/retention/cost, ma trận sâu và artifact cuối vẫn mở. Soak lease đang chạy bundle cũ, không dùng làm bằng chứng phase F12.

Chưa deploy; luồng kia phụ trách staging. Khi hợp nhất cần giữ các commit audit trước đó và reader/writer kho QC tương thích. Hoàn tác riêng block làm mới trong dungBaiWS sẽ đưa lỗi quyền cũ trở lại; không hoàn tác toàn nhánh để xử lý một vấn đề triển khai.

GREEN phase ở commit 1561023 trên nhánh audit/sn-mcv-combat-budget, bao gồm sửa race đã review. Bước tiếp theo trong goal: tiếp tục ma trận sâu điều kiện actor/target/chiêu và vị trí trước khi chốt combat authority; tiếp tục xử lý tải và theo dõi đúng session soak 54341, chưa khởi động lại bài đang chạy.
