# Dung sai di chuyển dùng chung giữa các nhịp

RED `55dac3b` tái hiện mười nhịp cùng timestamp server đi được 3.000 pixel. Kiểm cũ cấp lại 400 pixel dung sai cùng tối thiểu 0,25 giây ở mỗi request.

Đã thêm movement-budget.js vào đường `/api/nhip`. `srv.vt.credit` lưu phần dung sai còn lại cùng vị trí/timestamp trong JSON nhân vật. Tốc độ vẫn lấy GH.diChuyen với 600 × 2 = 1.200 pixel/giây và dung sai tối đa 400. Lượt di chuyển được nhận trừ đúng khoảng cách giữa hai tọa độ đã làm tròn. Thời gian thực từ server cấp thêm ngân sách. Sau mỗi nhịp chỉ giữ tối đa 400 dung sai dư. Nhịp bị từ chối giữ nguyên vị trí, đồng hồ lùi giữ mốc thời gian lớn hơn. CAS nhân vật hiện có lưu ngân sách cùng vị trí.

Dữ liệu cũ chưa có credit nhận 400 dung sai một lần, các nhịp tiếp theo dùng phần đã lưu. Cách đo khoảng cách Euclid được giữ theo đường kiểm cũ. Nhịp đổi bãi và nhịp đầu chưa có mốc vẫn thiết lập mốc mới. Kiểm cổng, vật cản, khoảng cách logic trục y, tầm đánh và vị trí quái còn cần xử lý.

Bốn bộ movement-budget, put-position 6 nhóm, zone-authority 8 nhóm, qc-removal 5 nhóm đạt trên export index. Các ca bao gồm spam cùng giờ, cấp lại sau 250 ms, lưu/nạp lại ngân sách, đồng hồ lùi, nhịp cách mười giây, đứng yên và credit vượt trần. Hai reviewer độc lập đã kiểm và chạy hai bộ liên quan, không có phát hiện cần sửa.

WebSocket/DO/D1 local trên export đạt 15 dòng PASS, exit 0, đã dispose. Các kiểm sinh quái, công hiến, ngân sách combat, ràng buộc bãi và thu hồi phiên vẫn đạt.

File nhip.js đang có sửa song song về clearNpcLuck. Commit ngân sách chỉ lấy import helper và phần kiểm di chuyển, bản export đã xác nhận loại các hunk của chat khác. Staging đang chạy bản trước thay đổi này. Tiến trình kiểm staging hai người vẫn chờ cửa sổ đăng ký mới.

## Mốc đầu của nhân vật cũ

RED `17af6e1` chứng minh nhân vật có viTri lưu tại x=100 nhưng chưa có srv.vt nhận được nhịp đầu x=100.000. Đã dùng vị trí lưu với timestamp server hiện tại làm mốc khi thiếu srv.vt. Ca GREEN giữ x=100 khi từ chối nhảy xa rồi vẫn nhận x=200. put-position nay đạt bảy nhóm, movement-budget và zone-authority cũng đạt trên export index. Hai reviewer đã kiểm và chạy lại bảy nhóm. Nhân vật thiếu cả tọa độ lưu và chuyển bãi công cộng vẫn cần mô hình vị trí/cổng riêng.

Hai sửa đã deploy staging version `e46b8d75-9b29-4eee-afae-ae0b630e368c`, exit 0. Bốn HTTP probe sau deploy đạt. Chi tiết gói và kiểm đang chờ tại HANDOFF-VI-TRI-VA-STAGING.md.

## Nhịp đồng thời

put-position bổ sung ca buộc hai yêu cầu đọc cùng version nhân vật, cùng timestamp server và cùng 400 dung sai ban đầu. Hai đề xuất đi ngược hướng, mỗi bước 300 pixel. Sau xử lý có ít nhất một lần đọc lại, vị trí cuối chỉ cách mốc 300 pixel và credit còn 100. Cổng chờ thử có timeout năm giây, clock và hook DB được phục hồi ở finally. Tám nhóm đạt trên export index. Hai reviewer đã thông qua. Đây là kiểm interleaving local qua handler và CAS thật của adapter SQLite.
