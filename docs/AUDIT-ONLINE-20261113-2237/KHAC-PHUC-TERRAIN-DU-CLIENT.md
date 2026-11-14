# F19 — terrain toàn catalog client và điểm đáp server

Ngày 14/11/2026, nhánh audit/sn-mcv-combat-budget. Tiếp nối F18 b01eb96; soak lease cũ đã hoàn tất và lưu ở 93ce53a. Người dùng giữ chọn client dự đoán rồi chỉnh theo server. Chưa deploy; luồng kia sở hữu staging.

## Lỗi và thay đổi

F18 chỉ có terrain từ 45 profile quái. Năm bãi gốc không có mob và năm thành/thôn được client thêm từ full index chưa được kiểm vật cản. RED ce08a8d xác nhận pulse cùng bãi vẫn đáp vào ô chặn tại Biện Kinh, Ba Lăng, Tống Kim, Tẩy Tủy và Phong Hỏa. Registry chưa tồn tại khi thêm kiểm catalog/hash.

Generator tools/sinh-terrain-di-chuyen.mjs sinh supplemental10, tái dùng 45 bitset QC, không nhân đôi toàn bộ terrain. Catalog đúng 55 bãi theo mergeFullMaps của client: full đè ảnh/jmo; zone full chỉ thêm khi chưa có map key. metadata lưu SHA256 hai nguồn map, GameMap, QC config và riêng hàm mergeFullMaps; không hash cả main.js đang có sửa của luồng khác. Supplemental chứa 8.024.064 ô, 1.343.498 byte JSON.

movement-terrain.js chọn profile từ registry theo catalog. nhip luôn gọi planner cho pulse cùng bãi; ID thiếu terrain trả unknown/giữ mốc/không strike, thay vì nhận Euclid fallback. zone-hop-le có 986 ID cho transport, trong đó 931 không nằm trong catalog hiển thị này; 55 không đồng nghĩa mọi map ID của client gốc đều được dựng hoặc đủ quyền.

## Điểm đáp không hợp lệ

Đối chiếu GameMap phát hiện hai điểm server cấp không đi được: TK (1600,1600) còn không có ô hợp lệ trong radius12; Biện Kinh (5000,5000) có điểm gần (5052,5022). Bật terrain mà giữ các điểm đó sẽ khiến nhịp đầu bị giữ ở anchor hỏng.

RED 84905a0 đòi điểm đáp, vị trí lưu và response thống nhất. serverTransfer nay giải quyết điểm server trước mutation: giữ điểm đi được, hoặc chọn ô gần theo đúng nearestCell radius12 của client. Không có terrain/không tìm được thì ném lỗi trước khi sửa vị trí/budget; không tự dời tới một điểm xa. Đây là điều chỉnh đích từ code server, không chữa anchor legacy bằng tọa độ request.

Tống Kim lấy điểm hậu doanh đầu tiên từ tong-kim.json theo phe trong D1: Tống (2184,6852), Kim (12456,900). Từ chối phe/bãi không có điểm được cấu hình. Các API Tẩy Tủy/TK/VD/PH/VA trả di/vao từ chính điểm đã giải quyết, cùng viTri/srv.vt trong một lần ghi nhân vật. Điểm về Biện Kinh của VD/PH nay là (5052,5022), không còn DTO thô (5000,5000).

## Kiểm chứng local

- movement-terrain.mjs: 4 nhóm; so toàn bộ 10.483.712 ô của 55 map với GameMap thật, hash nguồn và kết quả chạy hàm merge client thật; kiểm decoder chấp nhận map lớn nhất 1.906.176 ô. Đích không hỗ trợ/không có ô gần không mutate nhân vật.
- Node coverage movement-terrain.js: line/function 100%, branch 94,12%. Lệnh `node --test --experimental-test-coverage --test-coverage-include=backend/src/movement-terrain.js --test-coverage-lines=80 --import ./backend/test/register.mjs backend/test/movement-terrain.mjs` exit0.
- missing-terrain-pulse 6 nhóm: năm map bổ sung chặn ô chặn, một ID transport hợp lệ nhưng thiếu terrain giữ unknown không strike. server-transfer 13 nhóm kiểm cả hai phe TK và response khớp điểm lưu.
- PUT/CAS 8, zone authority 9, committed presence 13, movement geometry 5, geometry 5 (512 mask) và actor snapshot 10 đạt. Hồi quy VD13/VA5/PH10/TK11 đạt; các bộ activity cũ không thay thế native/schema proof vì có d1shim.
- Native movement 6 nhóm đạt, gồm ma trận real API trên cả 55 map: seed anchor đi được, đích ô chặn bên cạnh, đủ credit để tách khỏi speed rejection; kiểm cả D1 và correction nhipBo.vt. Native TK6, PH/VA4 và committed presence3 đạt. Các tiến trình đã dispose và exit0.
- Review code/JS không còn actionable finding trong phạm vi F19. Không có thao tác remote/deploy.

Bundle sản phẩm dùng trong native: SHA256 `9242ec06992f2f8f7db354193f0e2ca1c1fa1ed081e53caea614e915dc48cad7`, source 4.410.420 byte, gzip 662.046 byte. Đây là số đo bundle kiểm bằng esbuild/Miniflare, không phải xác nhận giới hạn tài khoản deploy hoặc manifest phát hành. Log native E:/ALL JX/NEWEST/.audit-release/tmp/f19-native.log.

## Tải vẫn failed

Report `presence-load-eecb2193-30a1-461d-b5f3-068ce89cde8c.json`: profile100 FAILED với `HTTP request exceeded 10 seconds` trong vòng đầu. 98 cặp pulse/WS đã có mẫu, chưa hoàn thành vòng nào, không có thống kê p95 của pha hoàn tất; không thay bằng số đo partial để gọi đạt. finally/dispose đã xong, tiến trình exit1. Bundle có instrumentation SHA256 `37a404448b44f0ee3f08409e49394cb2af600bfd34414108078e44479434ff42`.

Không quy timeout riêng cho dữ liệu terrain khi chưa cô lập nguyên nhân; còn việc khác trên máy và đường D1/DO/serialize cần đo. Tiếp tục đo ghi storage trong room, đặc biệt ledger actor và các lần save; không bỏ fence/CAS/receipt transaction để đạt cadence. Báo cáo tải là bằng chứng gate chưa đạt, không lý do thu hẹp mục tiêu 100 người.

## Hand-off

1. Luồng staging hợp nhất generator, supplemental JSON, registry, adapter nhip, server-transfer và cả năm API. Giữ hunk NPC/revive/UI của luồng kia; bản kiểm này xuất từ Git index vào E:/ALL JX/NEWEST/.audit-release/combat-2825d01, tên lịch sử không phải commit mới.
2. Nếu map/GameMap/merge/QC config đổi, chạy `node tools/sinh-terrain-di-chuyen.mjs` rồi toàn bộ kiểm catalog/hash/cell. Không sửa bitset tay hoặc cho request truyền profile.
3. Kiểm edge trên version thực tế: cả hai phe TK đứng đúng hậu doanh, VD/PH ra đúng điểm đi được, DTO và D1 khớp; điểm ô chặn trong town/private bị kéo về; observer chỉ thấy commit. Không deploy entry test/inspector.
4. Cutover reader actorView v2 theo F15 và schema0017 theo F17 vẫn cần giữ. F19 không đổi codec DO hoặc schema D1. Khi rollback riêng F19, phải giữ cả registry/adapter/helper/call-site tương thích; không hoàn tác cả nhánh hay xóa receipt/fence.

Chưa đóng public transition/bootstrap, cổng/điều kiện di chuyển, phục hồi anchor legacy đã lưu, transfer/revoke nguyên tử với combat, quyền sống/chiêu/tầm đánh và mô phỏng AI quái. Helper chỉnh đích server không chứng minh các quyền đó. Tải/cost/outage/retention/manifest cuối và kiểm staging còn mở. Goal vẫn active theo tài liệu gốc.
