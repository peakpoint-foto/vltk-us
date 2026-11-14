# Bàn giao quyền triển khai staging

Ngày 14/11/2026, người dùng chọn luồng kia phụ trách staging. Chat audit tiếp tục kiểm và sửa local. Soak local phiên 54341 vẫn chạy với bundle đã ghi trong HANDOFF-VI-TRI-VA-STAGING.md.

## Bằng chứng cần đối chiếu

Lượt kiểm edge chờ phiên 75287 đã chạy và exit 1, `/api/nhip` trả 500 tại bước kiểm mốc di chuyển đầu. Nhân vật thử `qac77495fc81a0` được xóa thành công. Lượt chẩn đoán tiếp theo `qad9fdd8709dff` cũng lỗi và đã xóa nhân vật. Log Worker/DO ghi `qc-storage-version`.

Lịch sử deployment xác nhận các version của audit xen kẽ với các version dịch vụ NPC. Gần nhất trong lượt chẩn đoán:

| Thời điểm UTC | Version | Message |
| --- | --- | --- |
| 04:05:26 | 93fcc357-7c73-4611-bd7e-e96169fd93dc | audit identify unsupported combat row format |
| 04:06:33 | 5b6e1720-0918-4809-9a33-519fb79f8f5a | Native player services and walkable streets in Phuong Tuong Thanh Do Tuong Duong |

Trace cùng Worker ghi `/api/nhip` và `/nhip` thành công ở version 93fcc357, sau đó ghi lỗi `qc-storage-version` ở version 5b6e1720. Bằng chứng đã lọc header, URL query và dữ liệu nhân vật tại staging-version-conflict-redacted.json. Trace gốc có header phiên và nằm ngoài Git tại thư mục tạm trên E.

## Tương thích dữ liệu cần kiểm

`backend/src/phong/qc-storage.js` hiện đọc row v1 và row v2 riêng cho receiptState. Kiểm định dạng chạy trước nạp state. Source receipt v2 giữ checkpoint chống replay. Cần đối chiếu đúng bundle của từng version đang triển khai với reader và writer của kho combat, rồi giữ dữ liệu nguồn/receipt khi nâng phiên bản. Quan sát hiện tại chưa xác định được row/version cụ thể gây lỗi trên bundle của luồng kia.

Commit `0cca7f7` bổ sung thông báo lỗi giới hạn ở version và type, giữ nguyên kiểm định dạng. Đã chạy 15 nhóm qc-storage đạt và hai reviewer thông qua. Bản chẩn đoán deploy thành công thành 93fcc357. Một lần dựng chẩn đoán dùng nhầm gốc Git ở thư mục cha đã được dừng trước upload, sau đó gói được xuất lại từ repo WEB VERSION.

## Cleanup và kiểm tiếp

Probe giữ phiên trong Node REPL dùng tài khoản `qac839aa7f6405`, đã xác nhận nhịp trả 200 với vị trí kéo về x=100 trên version audit. Sau khi version đổi lại, probe cùng phiên nhận 500. Lệnh DELETE probe thiếu Content-Type bị trả 415, đăng xuất vẫn thành công. Đã dọn đúng nhân vật id 10/slot 0/tài khoản probe bằng D1 với điều kiện không có receipt chưa nhận, kiểm số nhân vật còn lại bằng 0. Cookie đã xóa khỏi phiên REPL. Tài khoản thử còn lại phục vụ đối chiếu lịch sử.

Sau khi luồng triển khai thống nhất bundle và định dạng kho, chạy lại `node backend/test/qc-staging-contributors.mjs`. Harness tạo hai tài khoản mới, kiểm mốc đầu, bãi ngoài danh sách trả 400, ngân sách di chuyển, người góp công ngắt socket và hai lần nhận EXP. Kiểm đăng ký vẫn có trần 5/IP/cửa sổ giờ. Phiên 75287 đã kết thúc, cần tạo lượt mới khi điều kiện staging được xác nhận. Chat audit sẽ tiếp tục xử lý tải local theo KIEM-CHUNG-TAI-HIEN-DIEN.md.
