# Lịch dọn với cursor bền và lease D1

Ngày 14/11/2026. Tiếp nối KHAC-PHUC-DON-RECEIPT-THEO-LO.md, phần triển khai của Phase D. Chỉ kiểm local, không deploy hoặc bật dọn online; Phase D tổng thể và goal vẫn mở.

## Đường chạy

Worker entry có handler `scheduled`, chỉ nhận đúng cron `*/10 * * * *`. Cấu hình có lịch này nhưng `ROOM_REWARD_RETENTION_ENABLED="0"` mặc định; chỉ chuỗi `"1"` bật runner. Khi tắt không đọc DB. Không có HTTP endpoint dọn dữ liệu. Handler await toàn bộ công việc và ném lại lỗi, không dùng tác vụ rời bị bỏ qua khi invocation kết thúc. Contract đối chiếu [Scheduled Handler chính thức](https://developers.cloudflare.com/workers/runtime-apis/handlers/scheduled/).

Mỗi invocation tối đa năm trang, mỗi trang tối đa 100 vị trí nguồn. Cursor `(cursor_at,cursor_id)` chỉ lưu sau khi helper dọn trả thành công; trang kết thúc vòng sẽ đưa cursor về null. Vì vậy prefix bị giữ lại vẫn được đi qua và xem lại ở vòng sau.

## Lease và lỗi

Bảng singleton `room_reward_retention_job` giữ lease 120 giây, token riêng mỗi lượt và version. Acquire là UPSERT có điều kiện rảnh/hết hạn. Commit cursor cần đúng token/version/deadline, đồng thời gia hạn lease và cộng bộ đếm trang. Runner cũ sau takeover không ghi đè cursor hoặc số liệu của chủ mới.

Lease bảo vệ tiến độ, không hủy một DELETE đã bắt đầu: runner cũ có thể hoàn tất trang đang bay rồi mới biết mất lease. Predicate và checkpoint khiến DELETE đó vẫn an toàn/idempotent. Không diễn giải lease thành quyền độc quyền tuyệt đối của mọi thao tác xóa.

Finish chỉ đối chiếu token, không reset cursor/counters. Cách này xử lý cursor đã commit nhưng mất acknowledgement, đồng thời không giải phóng lease của chủ mới. Lỗi DELETE/cursor/acquire được ném lại; nếu finalize cũng lỗi thì trả AggregateError chứa cả hai lỗi. Lease hết hạn cho lượt sau tiếp quản khi không thể giải phóng ngay.

## Quan sát

Log thành công/busy/disabled/lease-lost chỉ có status, pages, scanned, deleted, cycleCompleted; không ghi token hoặc nội dung receipt. D1 lưu runs/cycles/failures, thời điểm bắt đầu/kết thúc, mã lỗi và số liệu trang.

`last_deleted/total_deleted` là số xóa của các trang đã xác nhận lưu cursor, **không phải kiểm kê tuyệt đối mọi DELETE vật lý**. DELETE đã commit nhưng mất phản hồi hoặc cursor commit lỗi có thể làm tổng này thấp hơn số thực. Bộ thử cố ý chứng minh trường hợp đó, không sửa số liệu bằng suy đoán. `failures` và lỗi scheduled phải được xem cùng các tổng.

`failures` cũng chỉ tăng khi finish còn sở hữu token. Lỗi schema/acquire hoặc không thể ghi metadata có thể xuất hiện ở scheduled/log mà không tăng bộ đếm này. Phép đo áp lực tiếp theo đã xác nhận sáu lỗi acquire với counter 0; không dùng `failures=0` làm tín hiệu khỏe duy nhất. Chi tiết tại KIEM-CHUNG-AP-LUC-RETENTION.md.

Truy vấn quan sát chỉ đọc:

```sql
SELECT runs,cycles,failures,cursor_at,last_started,last_finished,last_error,
       last_scanned,last_deleted,total_scanned,total_deleted,lease_until
FROM room_reward_retention_job WHERE name='combat-v1';
```

Migration portal/migrations/0013_room_reward_retention_job.sql additive, chạy lại giữ trạng thái. Runtime/baseline cùng contract; baseline được nối thêm, giữ nguyên byte prefix trước phase. Công tắc tắt ngăn lượt mới; không phải cơ chế hoàn tác DELETE hoặc hủy tức thì lượt đang chạy.

## Kiểm chứng

- `room-reward-retention-job.mjs`: 14 nhóm, gồm tắt không SQL; cold schema outage không giữ cache lỗi; giới hạn 500/cursor qua lượt; retained prefix; overlap; takeover/stale runner; gia hạn; lỗi/mất acknowledgement giữa DELETE/cursor/acquire; finalize lỗi và hết lease; migration/cặp cursor.
- Instrument cold baseline đủ năm trang: 23 API calls DB, tối đa 12 bind, SQL lớn nhất 1.609 byte, 500 ứng viên/500 xóa. Đối chiếu ngân sách query/parameter theo [D1 limits](https://developers.cloudflare.com/d1/platform/limits/). Đây là đường local đã đo, không chứng nhận mọi path legacy, CPU, dung lượng hoặc hóa đơn.
- `room-reward-retention-scheduled-runtime.mjs`: năm nhóm trên handler Worker bundle thật với D1 local: gate tắt/cron lạ và 500 budget; cold restart giữ cursor; trigger lỗi cursor sau DELETE và phục hồi; outage acquire; lease đang giữ/hết hạn và không đổi EXP/checkpoint. Metafile xác nhận cả helper và job đã nằm trong Worker entry.
- Review mã/JS/database/security độc lập không có phát hiện còn chặn. Reviewer bảo mật nêu rõ phạm vi lease là cursor/metrics, không phải hủy DELETE đang bay.

Lệnh runtime tại gốc dự án với AUDIT_TOOL_MODULES trỏ thư viện local đã cài:

```powershell
node backend/test/room-reward-retention-scheduled-runtime.mjs
```

## Snapshot đã kiểm

Bản xuất riêng Git index không mang ba file chat khác đang sửa: 16 bộ hồi quy exit 0 (`retention-job-regression.log`); module job đạt 100% line/function, 91,07% branch (`retention-job-coverage.log`). Đây không phải độ phủ toàn backend.

Scheduled runtime năm nhóm exit 0 (`retention-job-scheduled-runtime.log`), runtime quota/HTTP/WS ba nhóm exit 0 (`retention-job-quota-runtime.log`). Các lỗi scheduled trong log là trigger lỗi chủ động, có assertion outcome exception và phục hồi. Cả hai runtime dùng Worker bundle 2.619.553 byte, SHA256 `f73712a5ac803822f2ee176e53a84255a5acc2158a9395c41a335db219f6e431`; helper và job đã được import bởi entry. Runtime đều đã dispose, thư mục lưu bền riêng đã dọn. Chưa dùng bundle này làm artifact phát hành cuối.

## Gate còn mở

Chưa chứng minh tốc độ dọn theo kịp tốc độ sinh ledger, CPU/CCU/cost production, outage dài hoặc mọi tình huống dừng cưỡng bức giữa các bước của scheduler. Chưa cutover dữ liệu legacy/old writer hoặc bật cron online. Chỉ mục khởi tạo trên lịch sử lớn vẫn cần bằng chứng vận hành riêng. Quyền combat, vòng đời phòng khác, secrets, asset và build/manifest/gate online cuối tiếp tục mở.
