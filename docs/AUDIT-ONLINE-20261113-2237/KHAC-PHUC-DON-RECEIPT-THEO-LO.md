# Thu gọn receipt theo trang chỉ mục

Ngày 14/11/2026. Phase C của KE-HOACH-RETENTION-RECEIPT.md. Chỉ kiểm local; chưa nối scheduler/Worker entry, không dọn dữ liệu online.

## Chính sách và ranh giới

`compactRoomRewardPage` giữ ít nhất bảy ngày kể từ publish. Mỗi lần đọc tối đa 100 vị trí nguồn, gồm cả vị trí bị giữ lại, theo cursor `(published_at,receipt_id)`. CTE materialized áp LIMIT trước join/kiểm eligibility, dùng index mới cùng cặp khóa. Cursor null là bắt đầu/vòng quét tiếp theo; caller chỉ được lưu cursor sau khi promise thành công. Trang ngắn kết thúc vòng, không bỏ qua các khoản đã quét nhưng chưa được phép dọn: chúng được xem lại ở vòng sau.

Chỉ xóa receipt đã claim, còn vị trí producer/sequence hợp lệ không vượt checkpoint và đã qua thời gian giữ. Payload phải là QC/MCV đã biết hoặc SN có ngày lịch hợp lệ trước ngày UTC+7 hiện tại. SN ngày hiện tại/tương lai, ngày hỏng/thiếu, JSON hỏng/kind lạ, unclaimed, source chưa ack và legacy không có vị trí đều giữ. Quarantine/checkpoint không bị dọn.

DELETE kiểm lại toàn bộ điều kiện, nên thay đổi claim/checkpoint/thời gian publish/payload sau lúc chọn trang vẫn ngăn xóa. FK cascade xóa vị trí cùng statement receipt; thử nghiệm D1 kiểm trực tiếp ranh giới này. Lỗi DELETE không trả cursor mới; mất acknowledgement có thể đã xóa nhưng retry an toàn nhờ checkpoint/replay guard. Không thay đổi EXP nhân vật khi thu gọn.

## Giới hạn D1 và schema

Reviewer phát hiện bản đầu truyền tối đa 102 tham số cho DELETE. [Giới hạn D1 chính thức](https://developers.cloudflare.com/d1/platform/limits/) là 100 tham số mỗi truy vấn (đối chiếu 14/11/2026). Đã tái hiện RED ở đủ 100 receipt rồi sửa danh sách ID thành một JSON array qua `json_each(?)`: DELETE luôn ba tham số. Không giảm trang quét để che lỗi biên.

Migration portal/migrations/0012_room_reward_retention.sql chỉ thêm index, không xóa/backfill dữ liệu. Runtime bootstrap/baseline cùng index; baseline giữ nguyên byte prefix của HEAD trước phase. Index ban đầu vẫn phải dựng trên lịch sử hiện có; lượt local không chứng minh thời gian dựng index hoặc hóa đơn production.

## Kiểm chứng

`room-reward-retention.mjs`: 12 nhóm. Có giữ pending/legacy/quarantine/young/unacked; SN hôm nay/tương lai/JSON và lịch hỏng; nửa đêm UTC+7; đi qua prefix 200 khoản giữ lại; đủ 100 eligible trong giới hạn D1; bốn race lúc DELETE; lịch sử 15.000 vị trí với seek sau cursor chỉ trả 25 ứng viên; lỗi/mất xác nhận DELETE; replay source sau compaction thật; đầu vào/migration.

EXPLAIN thể hiện MATERIALIZE page, seek index theo cả timestamp/ID và join PK. Plan DELETE dùng danh sách JSON hữu hạn, không scan toàn bảng receipt. Đây là bằng chứng cấu trúc query và số ứng viên trả về, không phải phép đo tổng rows_read, CPU/billing hoặc CCU.

Runtime `room-reward-retention-runtime.mjs` chạy helper Node qua binding D1 local thật, còn Worker bundle đầy đủ kiểm HTTP/WS. Helper chưa là dependency của Worker entry nên log ghi hash module riêng. Ba nhóm xác nhận: D1 xóa đủ 100 receipt/vị trí nhưng giữ checkpoint/EXP; SN hiện tại, malformed history của owner khác, legacy/quarantine/pending vẫn còn; nhịp nhận thưởng cũ đúng một lần và WS vẫn chặn con SN thứ tư với HP không đổi. Không gọi đây là thử cron.

Lệnh runtime tại gốc dự án với AUDIT_TOOL_MODULES trỏ thư viện Miniflare/esbuild đã cài:

```powershell
node --import ./backend/test/register.mjs backend/test/room-reward-retention-runtime.mjs
```

## Kết quả snapshot cuối

Đã xuất riêng Git index, không mang ba file chat khác đang sửa. 15 bộ hồi quy đều exit 0 (`retention-page-regression.log`); helper đạt 100% line/function và 93,02% branch (`retention-page-coverage.log`). Runtime D1/HTTP/WS có ba dòng PASS/exit 0 (`retention-page-runtime.log`), runtime đã dispose và thư mục lưu bền riêng đã dọn. Cảnh báo Node tự nhận diện module trong bản xuất là cảnh báo môi trường, không phải lỗi phép thử.

Worker bundle 2.609.627 byte, SHA256 `bf23a084445051b82b24e506ce7067c2045e45da0a8d43d58b6df56e3d22602e`; helper SHA256 `c8fd27b746aa4bc2a34a8c9aa36772096b630559910e4e1c8b70b8a1b7df519f`. Chưa dùng các hash này làm artifact phát hành cuối. Reviewer mã/JS/database độc lập xác nhận lỗi biên tham số đã sửa, không có phát hiện còn chặn trong phạm vi helper/runtime đã rà.

## Việc phải tiếp tục

Phase D: nối scheduler với cursor bền, giới hạn công việc mỗi invocation, retry/outage/concurrency và observability; đo tốc độ dọn so với tốc độ sinh ledger, tải/cost, cutover legacy/old writer. Không suy diễn helper thành retention đã vận hành. Quyền combat, vòng đời phòng khác, secrets, asset và artifact/gate online cuối vẫn mở.
