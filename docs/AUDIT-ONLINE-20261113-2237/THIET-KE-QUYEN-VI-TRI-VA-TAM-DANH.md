# Quyền vị trí và tầm đánh — thiết kế tiếp nối

Người dùng chọn ngày 14/11/2026: hiển thị dự đoán ngay để mượt, rồi chỉnh theo máy chủ. Máy chủ quyết định sát thương và thưởng ở cả hai cách hiển thị đã trao đổi. Thiết kế này giữ lựa chọn đó; không lấy dự đoán của trình duyệt làm dữ liệu quyền.

## Kết quả đối chiếu nguồn hiện tại

- quaichung.js chonMuc/langThang và World.updateMob tự chạy vị trí/AI; chủ bãi gửi qch. Backend chưa nhận qch để mô phỏng hoặc quyết định vị trí. m.x/y trong hàng QC là tọa độ spawn, không phải vị trí hiện tại của con đang đuổi. Không được gắn kiểm tầm đánh vào tọa độ spawn rồi coi gate đã đạt.
- GameMap dùng khoảng cách logic hypot(dx,2*dy). Đi bộ/tìm đường chéo không được cắt góc ô chặn; clear duyệt mọi ô đoạn thẳng. mobStats lấy run=(def.run||7)*18*SCALE, walk một nửa, vision từ def.vis, active=700*SCALE, reach từ dữ liệu quái. Những giá trị này cần sinh từ nguồn có hash khi chuyển AI, không đoán tốc độ bằng tọa độ host gửi.
- Profile server đã có bitset walkable, nhưng chưa có mô phỏng đường đi/AI. Nhịp người chơi hiện chỉ có vị trí cuối và ngân sách độ dài, không có toàn bộ tuyến giữa hai nhịp. Hai điểm cách nhau một bức tường có thể có đường vòng hợp lệ trong ngân sách; không được yêu cầu đoạn thẳng luôn thông rồi chặn mọi đường vòng hợp lệ.
- D1 giữ vị trí đã chấp nhận trong viTri/srv.vt. Socket hiện đọc lại nhân vật mỗi tin nhưng chưa có hợp đồng ý định di chuyển/đòn đánh đủ để kiểm tầm chính xác với client dự đoán. HTTP và DO là hai nơi commit khác nhau; không có transaction xuyên hai hệ.
- Lỗi đầu vào phải chặn trước: Worker đang chuyển body.s thô vào Phong trước khi claimRoomRewards commit hàng nhân vật. Tọa độ bị kéo về trong D1 vẫn có thể xuất hiện trong presence. RequestMemo giữ kết quả DO qua CAS retry để tránh phát lại combat, vì thế sửa mỗi x/y ở payload vẫn chưa chứng minh snapshot được phát là bản đã commit.

## Thứ tự triển khai

1. Tách bước xử lý nguồn thưởng của nhịp khỏi phát presence. Presence phải dùng hàng D1 đã commit và tên nhân vật server; không phát tọa độ client hoặc tọa độ của lần CAS thất bại. Giữ memo của pha combat để không nhân đôi tác động khi retry. Đây là sửa hợp đồng hiện tại, không tự biến presence thành ledger quyền AI.
2. Chốt ledger vị trí actor phục vụ combat, gồm incarnation, version/thời gian, trạng thái sống, chuyển bãi và nguồn dữ liệu cho HTTP/WS. Loại bỏ race ghi đè snapshot cũ; kiểm cutover/restart và chi phí. Presence hiển thị không được tự cấp quyền đi/đánh.
3. Dùng cùng dữ liệu walkable sinh từ map cho tuyến đi, không cắt góc, giới hạn thời gian/bộ nhớ tìm đường và trạng thái không xác định. Kiểm đường vòng trong ngân sách thay vì chỉ đoạn thẳng giữa hai nhịp. Kiểm cổng/chuyển bãi là gate riêng cần nối vào ledger actor.
4. Sinh profile AI từ đúng monsters/reach/rules có hash. Giữ home/position/target/clock bền; mô phỏng do server quyết định, không nhận qch/ts host làm quyền. Chốt cách tiến thời gian khi không traffic, target mất kết nối, reset, outbox alarm và ngân sách vận hành trước tích hợp.
5. Client chỉ dự đoán/vẽ và chỉnh theo snapshot server. Hợp đồng hiện có p.vt và bộ đệm viTri có thể tái dùng, nhưng phải ngăn host tiếp tục chạy AI như nguồn quyền. Không sửa main.js đang thuộc luồng khác khi chưa phối hợp; có thể giới hạn adapter ở quaichung/world nếu phù hợp sau thiết kế chi tiết.
6. Thêm hợp đồng ý định đòn/chiêu, kiểm target, tầm, nội lực/hồi chiêu và vị trí hiện tại server. Giữ dedupe, budget và receipt/EXP commit hiện có. Bao gồm QC/SN/MCV và các message combat còn lại theo ma trận, không chỉ một message thuận tiện.
7. RED/GREEN, native nhiều tài khoản, restart/outage và tải; đối chiếu gameplay dự đoán. Artifact cuối được dựng sau mọi sửa, luồng kia triển khai staging. Không dùng kiểm pure helper hoặc snapshot cũ để đóng toàn gate không gian.

## Điều kiện chưa được coi là hoàn tất

Chỉ chặn vị trí thô, thêm một hàm khoảng cách, giới hạn speed của host hoặc kiểm điểm spawn đều không đủ. Các bước trên phải giữ chung một nguồn vị trí có commit/replay contract và client thật dùng đúng hợp đồng. Tải 100 người hiện chưa đạt; thay đổi AI/di chuyển phải được đo lại, không tuyên bố production-ready từ kiểm local nhỏ.

Goal tiếp tục active. Bài soak 3 giờ đã hoàn tất tại KIEM-CHUNG-LEASE-3-GIO.md, chỉ là bằng chứng vòng đời lease trên bundle cũ, không chứng minh thiết kế vị trí/AI này.

Bước 1 đã triển khai GREEN 529a426 tại KHAC-PHUC-PRESENCE-SAU-COMMIT.md, gồm tr canonical và shape đúng consumer client. Đây chỉ là projection đã commit; bước 2 cần ledger bền và hợp đồng actor/chuyển bãi, không dùng trực tiếp Map presence có TTL làm quyền AI. Các bước 2–7 vẫn chưa hoàn tất.

F15 bước 2a tại KHAC-PHUC-SNAPSHOT-ACTOR-COMBAT.md đọc snapshot auth+actor ngay trong hàng đợi, lưu fence incarnation/version/digest bền cùng combat, chặn dữ liệu đã cũ lúc chờ và phiên/lease đã hết hạn. Native queue/restart/rollback, WS 16, SN 4 và MCV 5 nhóm đạt. Profile 100 cuối 3b400cb3 failed 10 vòng; không đóng tải. Bước 2b chuyển bãi, đường đi/cổng, AI, dự đoán client và tầm đánh vẫn mở. Luồng kia triển khai staging; reader cũ không đọc actorView v2, cần cutover cùng thế hệ và rollback tương thích, không xóa receipt/fence.

F16 tại KHAC-PHUC-MOC-CHUYEN-BAI.md đồng bộ viTri/srv.vt tại chín đường chuyển bãi server; chặn tọa độ xa ở pulse đầu và sai mốc khi chuyển cùng bãi. 12 nhóm strict, các hồi quy và native TK 6 đạt. Chưa đóng quyền chuyển bãi/cổng/tầm đánh; phát hiện schema phong_hoa/vuot_ai còn thiếu, cần migration/native riêng. Luồng kia tiếp tục giữ staging.

F18 tại KHAC-PHUC-TUYEN-DI-SERVER.md nối tuyến walkable server vào nhịp cùng bãi có profile, dùng metric y×2, không cắt góc và charge đủ đường vòng. Unknown giữ vị trí/không strike; anchor legacy không được chữa bằng client. Geometry 5 nhóm (512 mask), API 5, native geometry 5/presence 3 và các hồi quy đạt. Profile 100 vẫn failed 8 vòng. Chuyển bãi/bootstrap, terrain toàn bản đồ, sửa anchor legacy, AI/tầm đánh và gate cuối tiếp tục mở; chưa deploy.

F19 tại KHAC-PHUC-TERRAIN-DU-CLIENT.md mở terrain đủ55bãi client (10.483.712 ô đối chiếu thật), missing terrain cùng bãi giữ unknown. Server transfer và DTO dùng cùng điểm đi được; TK theo hậu doanh phe, VD/PH về Biện Kinh5052,5022. Native55map/TK/PHVA/presence đạt; profile100 cuối eecb2193 failed timeout10s ngay vòng đầu. Chưa deploy; public transition/bootstrap/legacy/cổng/AI/tầm đánh và các gate cuối vẫn mở.

F25 tại KHAC-PHUC-KHOI-TAO-VI-TRI.md: server cấp spawn53 và anchor startup trong cùng CAS với drink cursor; raw missing/partial-mismatch và bad-clock không được cấp điểm tự do. Native/consumer/CAS/restart đạt, profile100 vẫn failed11vòng/65,63s. Bước2b publictravel/return/cổng và các bước AI/client prediction/range chưa hoàn tất; ACKrace canonical cũ còn mở. Staging luồng kia.
