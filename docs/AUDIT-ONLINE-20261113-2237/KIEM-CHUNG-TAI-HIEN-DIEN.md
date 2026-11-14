# Tải nhịp và trạng thái QC local

Harness `backend/test/presence-load-runtime.mjs` đặt ba mức 30, 60 và 100 người đồng thời, mỗi mức 60 giây. Mỗi người gửi một HTTP nhịp rồi đọc trạng thái QC qua WS mỗi vòng, với mục tiêu 60 vòng. Dữ liệu tài khoản/nhân vật và cookie ký bằng khóa thử được tạo riêng trong D1 local. Một phòng QC 319, mỗi tài khoản một socket. Assets dùng stub. Hồ sơ này kiểm hiện diện và đọc trạng thái, phần gây sát thương/claim dưới tải vẫn cần đo riêng.

Hai lượt chạy trên bundle SHA256 `39dd2d5d4502a0a4cc12f96cf8a7010925aa619525b439f027302a23da9a5ce6`, từ bản export Git trên ổ E. Soak một tài khoản/ba phòng đang chạy song song trên cùng máy, cần giữ yếu tố tranh chấp tài nguyên này khi diễn giải.

| Lượt | Mức tải | Vòng hoàn tất | Thời gian | Nhịp p95 | WS p95 | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| 604c85d5 | 30 | 40 | 60,18 giây | 1.733,78 ms | 128,45 ms | Số đo ban đầu, chưa có assertion đủ 60 vòng |
| 604c85d5 | 60 | 1 | Chưa hoàn tất | Chưa tổng kết | Chưa tổng kết | QC timeout, tiến trình exit 1 |
| 8abd047c | 30 | 31 | 61,89 giây | 2.997,88 ms | 198,98 ms | Không đạt 60 vòng, tiến trình exit 1 |

Sau review đã thêm thời hạn chờ 10 giây cho từng thao tác HTTP dispatch/body và giữ deadline QC 10 giây, cùng assertion ít nhất 60 vòng mỗi mức. Lượt cuối dừng ngay ở mức 30 khi không đạt cadence. Các mức 60 và 100 của bản cuối chưa chạy. Lượt đầu chỉ xác nhận đủ 30 lease ở cuối mức 30.

Hai báo cáo JSON đầy đủ mang run ID trên được lưu cùng thư mục. Harness đặt trạng thái cuối sau khi đóng socket và await dispose Miniflare, cả hai report đều failed. Hai reviewer đã kiểm harness, phát hiện về thiếu deadline/cadence đã được bổ sung trước lượt cuối. Deadline HTTP dispatch và đọc body áp riêng, tổng một request có thể gần 20 giây.

Gate tải hiện mở. Cần profile số lần gọi và độ trễ D1/DO, so tác động đồng bộ burst và tài nguyên máy, xử lý nguyên nhân rồi chạy lại đúng hồ sơ 1 Hz. Đo edge/chi phí, combat/claim, tải dài nhiều người và các mức 60/100 vẫn cần bằng chứng tiếp theo.
