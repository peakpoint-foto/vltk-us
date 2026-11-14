# F14 — Chỉ phát snapshot vị trí đã commit

## Bằng chứng lỗi

RED 0a5d703 chứng minh nhịp giữ x=100 trong D1 nhưng người xem nhận x=100000. Khi ghi nhân vật lỗi, đề xuất x=200 vẫn đổi presence. Khi CAS retry buộc đọc lại hàng khác và giữ x=0, memo pha DO vẫn làm người xem thấy x=500 của lần ghi thất bại. Dữ liệu nhân vật và dữ liệu phòng vì vậy không cùng ranh giới commit.

f6b731a/677f5de bổ sung RED: vaoWS xóa metadata version của projection đang có, và một join đọc cũ trả muộn có thể dựng lại nhân vật đã bị thay. Các ca này đã được sửa cùng phase.

Reviewer còn phát hiện tr là đường tọa độ khác: s.x đã về 100 nhưng s.tr cuối vẫn là 100000. World.setOthers và viTriNguoiVD đọc tr. RED 4d75df5 tái hiện qua bộ đọc phòng thật và bộ nội suy client thật; đồng thời phát hiện response ai lồng ten/o/s cũ không đúng shape name/tr mà World.setOthers nhận.

## Thay đổi

- Pha /nhip của Phong chỉ xử lý nguồn/phòng/thưởng; không còn cập nhật presence từ body.s. Worker không gửi s thô sang pha nguồn. RequestMemo vẫn giữ pha DO qua CAS retry, không phát lại combat để lấy vị trí.
- Sau claimRoomRewards hoàn tất ghi nhân vật, Worker dùng tradeSnapshot đã có để lấy cùng một snapshot JSON/id/ver/trade. SELECT thêm alias character_id/character_ver; không thêm lượt đọc D1 hoặc đổi transaction tài sản.
- Snapshot gửi sang internal /hien-dien lấy tên nhân vật, zone và x/y từ D1. Thiếu tọa độ lưu hợp lệ thì không tạo tọa độ từ client. Trường hiển thị được chọn qua danh sách cho phép; không truyền name/UID/target/clone như dữ liệu quyền.
- tr được dựng lại từ tọa độ đã commit, đồng hồ server và phần động tác đã kiểm định dạng. Bỏ timestamp/path/target coordinates/UID do client gửi. Room xác nhận lại projection và giữ tối đa bốn mốc server để client nội suy. Thời gian mốc tăng đơn điệu, không cấp quyền di chuyển hoặc lượt đánh.
- ai trả shape phẳng name/tr cho client hiện tại, đồng thời giữ ten/o/s tương thích caller cũ. Tên luôn là tên nhân vật server. UID/id/ver chỉ ở envelope nội bộ, không lộ trong ai.
- Room từ chối version/incarnation thấp hơn đang biết cho cùng UID/slot. vaoWS giữ watermark cùng nhân vật và không nhận join cũ nếu room đã biết incarnation mới. Incarnation dùng id AUTOINCREMENT của characters.
- Nếu RPC chỉ đồng bộ hiển thị lỗi sau commit, không trả một nhịp thất bại khiến client phát lại reward. Có log presence-sync-failed và dongBoViTri=0 trong response; nhịp tiếp theo thử lại projection. Không tự chạy lại pha combat/thưởng.

## Kiểm chứng cuối

- presence-commit: 13 nhóm đạt. Gồm tọa độ/alias giả, DB abort, forced CAS retry chỉ một pha nguồn, legacy thiếu tọa độ, ordering version/id, projection lỗi sau nhận 7 EXP vẫn một lần, hai race join, tr qua bộ đọc VD thật, World.setOthers thật, history giới hạn/clock client, trade id khác character id, và frame nội bộ sai không tạo state.
- put-position 8 nhóm, zone-authority 9 nhóm, room-reward-atomic 14 ca và ws-security 6 nhóm đạt trong phase.
- presence-commit-runtime: 3 nhóm workerd/D1/DO với hai tài khoản đạt. Người xem nhận đúng điểm kéo về và tr chuẩn hóa; DB trigger abort không đổi điểm nhìn thấy hoặc claimed; recovery nhận 7 EXP một lần và phát vị trí được chấp nhận.
- ws-runtime 16 nhóm và inventory-runtime 12 ca đạt trên snapshot cuối sau sửa tr, exit 0, dispose. Native source là Git index export trên E, không có hai hunk NPC/revive unstaged trong nhip.js hoặc các sửa main.js/npc-luck.js của luồng khác.
- SHA256 bundle production entry của native cuối: a0a199e17eecfd3bc7cd5f8cad9fcf111756139888e6220e194c8f70624fb682. Hash này chưa thay artifact phát hành cuối toàn audit.
- Review code phát hiện tr bypass và đã xác nhận sửa; review JavaScript thông qua. Cả hai chạy 12 nhóm trước ca frame sai cuối cùng. Review SQL xác nhận alias không đè g.id, giữ cardinality và cùng một snapshot đọc; không thêm DDL/write.

Tái lập: `node --import ./backend/test/register.mjs backend/test/presence-commit.mjs`. Runtime cần AUDIT_TOOL_MODULES có miniflare/esbuild; chạy presence-commit-runtime.mjs, ws-runtime.mjs và inventory-runtime.mjs từ backend/test. Consumer client chạy bằng phương thức thật với đối tượng vẽ tối thiểu trong Node; đây không phải bằng chứng E2E giao diện/browser.

## Giới hạn và bước tiếp

Đây là projection để hiển thị, không phải ledger quyền actor/AI. Metadata/history sống trong heap và có TTL presence hai phút; restart hoặc hết TTL chưa giữ high-water bền. Vị trí được xác nhận là một snapshot đã commit, chưa chứng minh không có thay đổi D1 mới hơn sau lúc đọc. Không dùng Map này thay state chuyển bãi/vị trí phục vụ tầm đánh.

Các mốc hiện tại chỉ chứng minh server đã chấp nhận/ghi tọa độ; ngân sách khoảng cách chưa chứng minh tuyến đi/vật cản/cổng hợp lệ. Mô phỏng AI, ý định di chuyển/đòn, HP/chiêu, target/tầm đánh và gameplay dự đoán đầy đủ tiếp tục theo THIET-KE-QUYEN-VI-TRI-VA-TAM-DANH.md. Raw pt/target từ client không được tự thành projection clone/đòn đã xác thực.

Phase thêm một RPC phòng nhẹ sau commit, không thêm đọc D1. Profile 100 bản cuối b6434399-a491-4ea3-9fd8-fa54ae5fd338, SHA256 bundle instrumented a8a97a116e7f6bf8fb8c3bd4a39914a0f4e4184c5e9b3d4d4f5ca4a6994c22d3: 34 vòng/60,360 giây, nhịp p95 2.324,17 ms, WS p95 239,89 ms. Kết thúc failed/exit 1 và đã dispose, chạy sau các bộ native; soak riêng vẫn cùng máy. Chưa đủ để kết luận tác động nhân quả lên throughput/độ trễ, gate tải 100 tiếp tục mở. Không dùng các ca nhỏ để đóng gate tải. Bài soak 3 giờ vẫn trên bundle cũ, không xác nhận F14.

Chưa deploy; luồng kia phụ trách staging. Cần dựng chung Worker + DO từ source cuối: /nhip không còn là đường phát presence, /hien-dien mới chỉ nhận envelope do Worker dựng. Không trộn hai hợp đồng. Không dùng entry inspector/seed từ các test khác để deploy. Goal và các gate cuối vẫn active.
