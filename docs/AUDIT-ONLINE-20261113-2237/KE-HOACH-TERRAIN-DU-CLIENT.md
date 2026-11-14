# F19 — terrain toàn catalog client và điểm đáp server

Tiếp nối thiết kế quyền vị trí/tầm đánh, F18 b01eb96. Client mergeFullMaps đè ảnh/jmo từ full rồi chỉ thêm zone full nếu chưa có map key. Catalog thực tế 55 bãi; QC profile chỉ 45. Mười bãi thiếu gồm thành/thôn và TK/PH/Tẩy Tủy. Đây không phải toàn bộ ID trong zone-hop-le.json; ID không có terrain không được tự coi đủ quyền.

Đối chiếu GameMap: TK (1600,1600) không đi được và không có ô hợp lệ trong radius12; điểm hậu doanh từ tong-kim.json của cả hai phe đi được. Điểm về Biện Kinh (5000,5000) bị chặn, nearestCell12 trả (5052,5022). Nếu chỉ bật terrain mới sẽ giữ người chơi tại điểm đáp hỏng.

- [x] RED catalog có profile/hash khớp client merge, toàn bộ ô khớp GameMap; RED handler chứng minh town/private missing terrain vẫn nhận ô chặn. RED transfer đòi điểm đáp lưu và DTO phải đi được, TK theo đúng hậu doanh phe.
- [x] Thêm generator supplemental10, không nhân đôi45bitset cũ. metadata hash base/full/GameMap/merge function/QC config. Registry movementTerrain bao55; nhịp cùng bãi thiếu terrain giữ mốc unknown thay vì cấp quyền qua Euclid fallback.
- [x] Server landing chỉ nhận điểm từ code endpoint: giữ điểm hợp lệ, tìm ô gần theo đúng nearestCell radius12 cho điểm server bị chặn; thiếu terrain/không tìm thấy thì không mutate. TK chọn hậu doanh đúng phe từ dữ liệu đã có. Cả viTri/srv.vt và response di/vao dùng một điểm đã giải quyết, không trả tọa độ thô cũ.
- [x] GREEN toàn catalog/cell/hash, pulse/transfer/CAS/presence và native town/TK/activity, đo kích thước bundle và chi phí. Review code/JS. Hand-off/cutover và commit, staging luồng kia phụ trách.

Bằng chứng, profile100 failed/timeout và giới hạn ở KHAC-PHUC-TERRAIN-DU-CLIENT.md. Không đóng gate tải hoặc toàn quyền không gian.

Giữ gate public transition/bootstrap, sửa anchor legacy đã lưu, cổng/đường đi toàn các ID ngoài catalog, transfer nguyên tử với combat, AI/tầm đánh/skill và tải/cost cuối mở. Không lấy phase này để đóng toàn goal hoặc kiểm edge. Không sửa hunk NPC/revive/main.js của luồng kia.
