# Kế hoạch chỉ phát vị trí đã commit

Spec: bước 1 trong THIET-KE-QUYEN-VI-TRI-VA-TAM-DANH.md. Đây là tiền đề hiển thị/đồng bộ cho lựa chọn dự đoán của người dùng, chưa là ledger quyền AI.

- [x] RED strict DB: nhịp bị kéo về không phát body.s.x/y; nhịp ghi DB thất bại không đổi presence; forced CAS retry không phát tọa độ của lần thất bại hoặc lặp pha combat. Kiểm tên/vị trí/zone dùng snapshot D1 cuối, giữ trường hiển thị hợp lệ và không dùng x/y giả khi thiếu vị trí. Commit checkpoint test.
- [x] Tách internal room /hien-dien khỏi /nhip. Bỏ hẳn việc /nhip cập nhật presence, không thêm fallback cho tọa độ thô; giữ memo pha thưởng. Sau claim commit và tradeSnapshot cuối, gửi projection chỉ từ hàng đã đọc cùng version/id trong snapshot đó. Mở rộng SELECT tradeSnapshot bằng alias c.id/c.ver, không thêm D1 read. Trả ai/online sau phát presence, giữ các phần thưởng/chat khác của pha nguồn.
- [x] Room chống ghi ngược version/incarnation đang biết; tên nhân vật lấy từ D1, giữ UID/slot/id để không nhầm hai nhân vật. Không dùng map presence làm quyền AI. WS membership vẫn xác minh qua D1 như hiện có; kiểm sửa không làm xóa các entry room chưa liên quan.
- [x] Kiểm unit/atomic/position/trade và native observer hai tài khoản; review code/JS/SQL. Native chứng minh người xem không nhận tọa độ giả hoặc vị trí chưa ghi khi DB lỗi. Đo chi phí room call thêm, ghi rõ mọi giới hạn/restart/TTL của projection. Không đóng các bước ledger/AI/tầm đánh còn lại bằng phase này.

Không stage thay đổi NPC/revive/UI của luồng khác; nhip.js cần stage đúng hunk audit. Không deploy staging. Không phát lại mcv/ph hoặc nhận thưởng hai lần để lấy snapshot presence.

Đã triển khai GREEN 529a426. Thêm RED f6b731a/677f5de cho hai race join và RED 4d75df5 cho đường tr/bộ đọc client. Projection dựng lại tr bằng tọa độ đã commit và clock server, giữ tối đa 4 mốc; ai có name/tr phẳng và ten/o/s tương thích. 13 nhóm unit, 3 nhóm native presence, 16 nhóm WS, 12 ca inventory đạt; review code/JS/SQL thông qua. Bàn giao/bằng chứng tại KHAC-PHUC-PRESENCE-SAU-COMMIT.md. Gate ledger/AI/tầm đánh không đóng bởi phase này.
