# Dừng cưỡng bức scheduler tại hai ranh giới commit

Ngày 14/11/2026. Tiếp tục Phase D. Chỉ kiểm local trên Windows; không sửa mã sản phẩm/cadence/budget hoặc bật online. Gate tải/cost/outage dài/cutover và goal vẫn mở.

## Ranh giới được giữ để kill

`retention-crash-entry.mjs` là entry thử nghiệm, bọc D1 của handler scheduled thật. Probe chỉ dừng sau khi D1 đã xác nhận:

1. DELETE một trang đã commit, nhưng helper chưa trả kết quả cho caller nên chưa ghi cursor.
2. UPDATE cursor đã commit, nhưng caller chưa nhận acknowledgement nên chưa finish/release lease.

Probe ghi marker rồi chờ timer 60 giây. Child xác nhận scheduled task vẫn pending, dữ liệu D1 khớp ranh giới. Parent yêu cầu còn ít nhất mười giây headroom, dùng taskkill đúng PID child vừa tạo cùng cây con, không gọi dispose; kiểm cây đã đóng trước timer probe có thể chạy tiếp. Không diệt theo tên tiến trình.

Hai scenario chạy song song trên hai thư mục D1 riêng. Mỗi scenario có một child bị dừng cưỡng bức, một child recovery và một child cold verify; các child sau đóng có trật tự. Timeout/PID/thư mục tạm đều được kiểm trước cleanup.

## Trạng thái thực nghiệm

Fixture có 150 receipt đã claim, vị trí nguồn và checkpoint 150; EXP nhân vật 1.500. Sau trang đầu:

| Điểm kill | Receipt/vị trí còn | Cursor đã lưu | total_deleted trước kill | total_deleted sau recovery |
| --- | ---: | --- | ---: | ---: |
| Sau DELETE, trước cursor | 50 / 50 | null | 0 | 50 |
| Sau cursor, trước finish | 50 / 50 | c00100 | 100 | 150 |

Counter khác nhau là đúng: trang đã xóa nhưng chưa xác nhận cursor không được cộng bù bằng suy đoán. Cả hai trường hợp đều dọn hết 150 receipt/vị trí thực tế.

Recovery dùng **bundle sản phẩm không có probe**, trước hết nhận busy khi lease cũ chưa hết và giữ nguyên cursor/version/runs/dữ liệu. Không sửa lease_until hoặc rút TTL. Sau khi chờ đồng hồ lease thật 120 giây hết hạn, lượt mới tiếp quản và dọn 50 khoản còn lại. Thời gian chờ monotonic sau khi child recovery bắt đầu là khoảng 119,002 giây và 119,033 giây; phần thời hạn trước đó đã trôi qua khi kill/khởi động.

Một cold restart nữa dọn rỗng, không đổi total_deleted. EXP vẫn 1.500 và checkpoint vẫn 150 trong cả hai scenario. Đây là kiểm không đổi EXP fixture đã claim, không thay cho bộ publish/claim/replay quái trước đó.

## Bằng chứng snapshot

- `room-reward-retention-crash-runtime.mjs` chạy trên bản xuất Git index, không mang ba file chat khác đang sửa: hai scenario, bốn dòng PASS, exit 0. Review mã/JS không có phát hiện cần sửa trong harness/probe.
- `retention-crash-report.json`: trạng thái passed sau cleanup; run ID `d66ad8f2-677c-4baa-85b6-357ea786d02b`; thời hạn, busy evidence, wall/monotonic wait, cursor/counter và fingerprint harness/entry/schema.
- `retention-crash-runtime.log`: kill, busy, các mốc chờ và recovery/cold verify.
- `retention-crash-verification.json`: fingerprint khớp nguồn hiện tại, hai bundle khớp log, kiểm monotonic wait, report/log hash và exit code.

Bundle sản phẩm 2.619.553 byte, SHA256 `f73712a5ac803822f2ee176e53a84255a5acc2158a9395c41a335db219f6e431`. Bundle gắn probe 2.621.209 byte, SHA256 `ea8fd582f99e441451395132c23781eff5d62897fcc5b2b6eace562e5a0d64c0`, chỉ dùng để giữ điểm kill, không phải artifact phát hành. Các cây tiến trình đã kết thúc và thư mục D1 tạm đã được dọn trước khi report passed được ghi; vẫn phải kiểm process exit 0 và run ID hiện tại.

Lệnh tại gốc dự án với AUDIT_TOOL_MODULES trỏ thư viện local, AUDIT_RETENTION_CRASH_REPORT trỏ báo cáo nếu cần lưu:

```powershell
node backend/test/room-reward-retention-crash-runtime.mjs
```

## Không được suy diễn

Chỉ hai ranh giới sau statement được xác nhận; không kill đúng giữa SQLite commit, không mô phỏng mất điện/ổ đĩa lỗi hoặc outage nhiều ngày. Dừng scheduler không xóa được giới hạn throughput đã đo tại KIEM-CHUNG-AP-LUC-RETENTION.md. Chưa đóng gate Phase D, CCU/cost/cutover, quyền combat, lifecycle phòng khác, secrets hoặc artifact/online cuối.
