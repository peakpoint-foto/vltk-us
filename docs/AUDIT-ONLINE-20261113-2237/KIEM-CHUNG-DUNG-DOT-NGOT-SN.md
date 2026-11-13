# Dừng tiến trình SN đột ngột tại các mốc đã lưu

Ngày 14/11/2026; goal còn active. Chỉ kiểm local, không deploy.

`backend/test/sn-crash-runtime.mjs` chạy bốn tiến trình Node/workerd nối tiếp trên cùng thư mục lưu bền D1/DO. Ba tiến trình đầu bị Windows `taskkill /PID <child> /T /F` dừng toàn bộ cây tại mốc đã xác nhận; không gọi dispose ở các tiến trình này. Tiến trình cuối đóng có trật tự. PID chỉ lấy từ child vừa sinh; không tìm/diệt tiến trình theo tên. Có timeout pha và timeout đóng tiến trình, kiểm phạm vi thư mục tạm trước cleanup.

## Bằng chứng

1. Sau kill SN đã commit nhưng publish D1 bị trigger thử nghiệm từ chối: đóng WS 1011, D1 chưa có receipt; dừng cây tiến trình ngay tại checkpoint.
2. Khởi động lại, bỏ trigger và chỉ đọc D1 để quan sát. Không gửi HTTP/WS tới phòng; alarm tự publish một receipt chưa claim, EXP nhân vật vẫn bằng 0. Dừng cây tiến trình tại checkpoint receipt đã có.
3. Khởi động lại, nhịp nhận thưởng đúng một lần, HP quái bằng 0, người hạ quái/đợt/deadline được giữ, quota cá nhân bằng một. Nhịp lặp không tăng EXP. Dừng cây tiến trình sau claim.
4. Khởi động lần cuối: kill/quota vẫn đúng, không còn thưởng mới, chỉ một receipt đã claim và EXP đúng bằng thưởng ban đầu.

Lượt chạy có log `sn-crash-runtime.log`: năm dòng PASS, exit 0. Alarm publish sau khoảng 5 giây trong lần local này; không phải cam kết độ trễ production. Hai reviewer độc lập đã rà harness. Một phát hiện về chờ đóng tiến trình không có giới hạn đã được sửa và chạy lại đạt.

Đã xuất riêng Git index và chạy lại harness: năm dòng PASS, exit 0, bundle SHA256 `3c2a21a33ff23e48acd2abc688d19b0ce242d5454b334c7843dbdf975dbef2cc`. Bản kiểm này không mang ba file đang sửa bởi chat khác. Runtime cuối và các cây bị dừng đều đã kết thúc; thư mục lưu bền riêng của harness được dọn sau kiểm tra.

## Phạm vi chưa chứng minh

Chỉ SN và ba checkpoint đã được xác nhận, không ngắt giữa transaction đang chạy, không mô phỏng mất điện/ổ đĩa lỗi hoặc mất cả máy. QC/MCV chưa có thử nghiệm dừng cưỡng bức tương đương. Không phải kiểm tải, outage dài, retention hay chứng nhận release. Snapshot/bundle hash local có trong log; manifest cuối vẫn phải sinh lại sau mọi sửa.
