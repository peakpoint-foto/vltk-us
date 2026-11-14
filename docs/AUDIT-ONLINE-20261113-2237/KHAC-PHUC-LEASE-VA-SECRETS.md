# Kiểm lease dài hơn TTL và quét bí mật có che dữ liệu

Ngày 14/11/2026. Tiếp tục KHAC-PHUC-QUAI-THUONG.md; goal còn active, chưa deploy production.

## Lease và nhịp: phép thử local đã đạt

`backend/test/lease-soak.mjs` chạy đồng hồ thật trên workerd + D1 + Durable Objects local. Một tài khoản mở ba phòng bằng ba nhân vật; một socket gửi nhịp, hai socket để yên sau join. Không rút ngắn TTL để tạo kết quả đạt.

- Chạy 330.005 ms, vượt TTL ban đầu 300 giây. Ba lease được gia hạn; socket thứ tư vẫn bị trả 429 trước và sau mốc hết hạn ban đầu.
- Đóng một socket giải phóng chỗ, kết nối thay thế nhận 101.
- Đăng xuất sau soak: cả socket hoạt động lẫn socket để yên bị đóng 4001 trong 30.130 ms; lease còn lại bằng 0 và cookie cũ nhận 401.
- 330 nhịp HTTP: p50 11,29 ms; p95 18,69 ms; p99 28,40 ms. 330 lượt WS: p50 1,63 ms; p95 3,27 ms; p99 4,02 ms.

Số đo là thời gian khứ hồi tại máy local, không phải độ trễ production hoặc chi phí CPU. Phạm vi chỉ một tài khoản, ba phòng và khoảng 5,5 phút; chưa chứng minh tải nhiều người, vận hành nhiều ngày, mọi timer/loại phòng hay lưu bền kill. Dữ liệu và hash bundle thực sự được thử nằm trong `lease-soak.json`; log ở `lease-soak.log`. Hash đó không tự đại diện cho mã bị thay đổi sau lúc khởi tạo phép thử.

## Quét bí mật: đã có công cụ và snapshot, chưa đóng gate

`tools/quet-bi-mat.mjs` chỉ đọc file, không thử credential và không gọi dịch vụ ngoài. Báo cáo chỉ giữ vị trí, quy tắc, phân loại và độ dài; không giữ giá trị, đoạn trích, tiền tố hay hash giá trị. ID phát hiện là hash vị trí/quy tắc. `inventoryHash` chỉ phản ánh danh sách đường dẫn/kích thước, không phải hash nội dung phát hành.

Snapshot `secrets-redacted.json`: 986 file văn bản, 24.849.934 byte; 231 ứng viên gồm 206 fixture kiểm thử, 10 tài liệu bằng chứng, 12 công cụ và 3 đầu vào phát hành. Không có lỗi đọc, file quá giới hạn hay symlink. Nhãn thư mục chỉ giúp phân loại, không xác nhận ứng viên vô hại.

Ba ứng viên đầu vào phát hành đã xem ngữ cảnh có che chuỗi: thuộc tính ô nhập mật khẩu trong `portal/src/view.js:95`, nhãn sự kiện đổi mật khẩu trong `src/game/quantri.js:29`, và dấu hiển thị trường mật khẩu trong `src/game/windows.js:1750`. Đây là ba báo nhầm giao diện tại snapshot này. Ứng viên private-key mức high là marker tổng hợp trong test scanner, không có thân khóa. Quyết định và hash toàn file được ghi riêng ở `secrets-triage.json`; thay đổi file phải rà lại. Các ứng viên khác chưa được duyệt riêng từng dòng.

Công cụ nhận PEM thường/encrypted, file không đuôi như khóa SSH, UTF-8 BOM và UTF-16 có BOM; kiểm sự hiện diện của một số container khóa/database. Nó bỏ thư mục phụ thuộc/cache/backup đã liệt kê và 21.815 file ngoài danh sách đuôi văn bản. Không đọc nội dung nhị phân, lịch sử Git hay cấu hình bí mật đang chạy ngoài workspace. File văn bản trên 20 MiB và mã hóa nhị phân không hỗ trợ được ghi thành khoảng trống/lỗi. Chưa dùng kết quả để xác nhận credential còn hiệu lực hoặc hết hiệu lực.

CLI trả 0 khi lượt quét hoàn tất dù còn ứng viên; lỗi đọc/file quá lớn trả khác 0. Vì vậy exit 0 không phải chứng nhận sạch bí mật. Snapshot được tạo trước tài liệu kết quả này, không phải manifest cuối cùng.

## Kiểm chứng và phần còn mở

- `secret-scan.mjs`: 5 nhóm đạt, có hồi quy private key encrypted, BOM, khóa SSH không đuôi, khóa ngắn, placeholder production, redaction và phạm vi loại trừ.
- Reviewer mã/TypeScript đã rà phép thử lease; reviewer bảo mật và TypeScript xác nhận các thiếu sót scanner đã sửa và tự chạy 5 nhóm đạt. Không còn finding chặn trong phạm vi đã rà. File dày đặc ứng viên có thể chạm giới hạn spread của Node; hiện được ghi lỗi và trả exit khác 0, chưa tối ưu đường này.
- Đã đối chiếu lại baseline có bảng MCV; bỏ hai lệnh tạo bảng fixture dư trong test hàng chờ. 15 nhóm budget vẫn đạt (`lease-room-reward-budget.log`). Không còn dùng nhận định thiếu bảng MCV để mở gate.

Tiếp theo vẫn phải xử lý lưu bền trước publish, retention receipt, mọi vòng đời timer/room, phạm vi đánh/chiêu/vị trí do server quyết định, ma trận handler sâu, duyệt hết ứng viên secrets, manifest/build/hash cuối cùng và các gate online. Kết quả local ở đây không đóng các mục đó.

Bài soak 3 giờ session 54341 đã terminal exit0: đủ 10.800.001 ms, reconnect/revoke active+idle đạt, lease cuối0, đã dispose. Chi tiết và raw report tại KIEM-CHUNG-LEASE-3-GIO.md / lease-soak-10800000-67a6bb76.json. Chỉ xác nhận bundle cũ 67a6bb76; không coi là kiểm HEAD/F12–F18 hoặc khả năng chịu tải. Các checkpoint trước nói đang chạy là lịch sử; goal/gate phát hành vẫn mở.
