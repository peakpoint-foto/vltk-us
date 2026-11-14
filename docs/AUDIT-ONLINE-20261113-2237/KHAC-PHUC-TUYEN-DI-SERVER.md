# F18 — tuyến đi có chứng cứ trên terrain server

Ngày 14/11/2026, nhánh audit/sn-mcv-combat-budget. Tiếp nối F15 b16ae0a, F16 d533a39 và F17 668f4c0. Người dùng giữ lựa chọn client dự đoán rồi chỉnh theo server. Không deploy remote; staging thuộc luồng kia.

## Lỗi và RED

movementBudget chỉ tính hypot(dx,dy). Client có thể đáp vào ô chặn hoặc dùng khoảng cách thẳng xuyên tường làm chi phí, trong khi game dùng khoảng cách logic hypot(dx,2dy). Không thể chữa bằng cách bắt mọi đoạn thẳng thông: nhịp chỉ gửi điểm cuối, và đường vòng có thể hợp lệ.

RED 117cebf thêm hợp đồng tuyến, trước khi có module. RED bd2521a chạy handler thật trên SQLite strict: đáp vào (2172,1746) dù ô chặn; đi từ (2148,1746) đến (2196,1746) chỉ mất 48 thay vì tuyến vòng 96; thiếu ngân sách vòng vẫn được đi; trục y chưa nhân 2. RED 3675705 bổ sung lỗi từ review: anchor legacy ngoài ảnh bị cộng vtVi dù không phải bằng chứng client gian lận.

## Hợp đồng và triển khai

server-geometry.js chỉ dùng profile/bitset sinh từ map trong repo, không nhận lưới request. Decoder cache theo object profile, kiểm shape/base64/kích thước và extents ảnh; không cấp mảng cả bản đồ cho mỗi nhịp. Duyệt đoạn thẳng qua mọi ô theo Amanatides–Woo, kiểm hai ô cạnh khi qua góc. Nếu thông và đủ ngân sách thì tuyến thẳng là chứng cứ.

Nếu bị chắn, A* tám hướng không cắt góc tìm tuyến qua tâm ô; rút gọn bằng các đoạn đã kiểm. Raw path luôn là chứng cứ khả thi; nếu hết work khi rút gọn thì có thể giữ raw path đã chứng minh. Không gọi đây là shortest path liên tục chính xác. Chỉ trả reachable khi toàn tuyến chứng minh được và chiều dài <= ngân sách.

Giới hạn mặc định: tối đa 2.048 nút lưu/tìm, 8.192 heap push và 32.768 lần kiểm ô cho một call. Ba trạng thái:

- reachable: có tuyến hợp lệ đủ ngân sách, charge chiều dài tuyến đó.
- blocked: đầu/đích không hợp lệ, cận dưới khoảng cách vượt ngân sách, hoặc đã duyệt hết miền có thể đi mà không tới.
- unknown: thiếu/hỏng terrain, hết work/nút/heap, hoặc tuyến khả thi tìm được chưa đủ ngắn để chứng minh trong ngân sách. Không cho di chuyển và không coi đó là chứng minh gian lận.

movement-budget.js nhận planner nội bộ. nhip.js dùng planner cho nhịp cùng bãi có profile trong 45 profile nguồn hiện có; credit/time/CAS vẫn do server lưu. Không cấp lại tolerance theo số gói. Unknown giữ vị trí/credit theo luật budget hiện có và trả nhipBo.vt; không tăng strike. Anchor legacy bị chặn hoặc ngoài ảnh cũng không tăng strike, và không dùng điểm client để tự sửa anchor đó.

Client hiện đọc nhipBo.vt để sửa vị trí dự đoán, hủy path/goal/target cũ; phase không sửa main.js thuộc luồng khác. Presence vẫn chỉ phát hàng đã commit theo F14, không phát tuyến hoặc tọa độ thô client.

## Kiểm chứng

- server-geometry.mjs: 5 nhóm đạt, gồm toàn bộ 512 lưới 3×3 so với oracle reachability độc lập; góc, biên, metric y, tri-state/work và bốn tuyến vòng trên map 2/21/56/70. Từng đoạn trả về được kiểm lại bằng GameMap thật, không chỉ so chiều dài.
- Node test coverage cho đúng server-geometry.js: line 100%, branch 87,68%, function 100%. Lệnh `node --test --experimental-test-coverage --test-coverage-include=backend/src/server-geometry.js --test-coverage-lines=80 backend/test/server-geometry.mjs` exit 0.
- movement-geometry.mjs: 5 nhóm handler/SQLite strict đạt — ô chặn, charge đủ vòng 96, thiếu budget giữ mốc/không strike, y logic và anchor legacy âm/ngoài ảnh/ô chặn.
- put-position 8, committed presence 13, server-transfer 12, movement-budget và actor-snapshot 10 nhóm đạt. Fixture 200,100 từng nằm trong ô chặn đã chuyển sang 120,100 đi được. Các ca spam/CAS dùng corridor đã kiểm thông, và ca spam nay đòi đúng 400 credit đã tiêu; không để terrain vô tình che lỗi budget.
- movement-geometry-runtime.mjs: 5 nhóm native sản phẩm/D1 đạt; thêm kiểm response nhipBo.vt và anchor legacy. Native committed presence 3 nhóm đạt, gồm observer chỉ nhận điểm đã commit, lỗi D1 không đổi receipt/hiện diện và recovery nhận EXP một lần. Cả hai dispose hoàn tất; cùng bundle SHA256 `dd7a71feba239dc09737523331bb20ea351ebe6b0614181a664bf550aac6cf9d`.
- Review code/JS đã sửa và tái kiểm lỗi phân loại anchor ngoài ảnh; không còn finding trong phạm vi F18.

## Chi phí và tải

geometry-cost-20261114.json là phép đo helper trong Node local, không phải CPU workerd/edge hoặc CCU. 1.000 call direct p95 khoảng 0,0032 ms; 1.000 detour p95 0,0177 ms. Ca tìm bị giới hạn 100 lần đều unknown, tối đa 1.962 nút/31.016 lần kiểm ô, p95 1,3442 ms. Đây chỉ là các mẫu đo, không bảo đảm worst-case mọi input hoặc production latency.

Profile HTTP/WS 100 người cuối `presence-load-6ad7d88e-b06f-4aaf-9358-40e2e77779b1.json` FAILED sau dispose: 8 vòng/62.960 ms, pulse p95 6.818,77 ms, WS p95 3.254,88 ms. Bundle có instrumentation SHA256 `e8ae2b513556cc15a2dc05068c2918cb1d7751a3f2d5b72126c76510b7f099a7`. Profile chỉ đứng tại một điểm, không mô phỏng tất cả người cùng tìm đường khó. Máy có soak/công việc song song; không quy chênh lệch so lượt trước chỉ cho geometry. Gate tải/cost vẫn mở.

## Hand-off và việc còn thiếu

Luồng staging lấy server-geometry.js, movement-budget.js, hunk nhip.js và đúng profile nguồn cùng nhau. Giữ hunk NPC/revive/UI của luồng kia khi hợp nhất. Bản kiểm xuất từ Git index sang E:/ALL JX/NEWEST/.audit-release/combat-2825d01, không gồm hunk ngoại chưa commit. Tên export là tên lịch sử, không phải commit cuối. Dựng artifact/version mới sau hợp nhất; phase này không thay remote.

Kiểm edge cùng bãi ở map có dữ liệu: đích ô chặn trả correction, đường vòng đủ budget được chấp nhận, thiếu chứng cứ giữ mốc không strike, credit không reset qua nhịp/nối lại và observer chỉ thấy commit. Không dùng bundle test/entry inspector để deploy. Reader actorView v2/cutover vẫn theo F15; schema 0017 vẫn theo F17.

Các gate chưa đóng:

1. Nhịp khác bãi hoặc thiếu mốc cũ vẫn đi nhánh bootstrap hiện có; chuyển bãi công khai/cổng chưa do server cấp đủ quyền. Không dùng việc đi qua nhánh đó làm chứng cứ đã kiểm tuyến.
2. Bãi thiếu profile vẫn dùng budget cũ, chưa có chứng cứ terrain. 45 profile không phải toàn bộ bản đồ.
3. Anchor legacy không đi được hiện bị giữ, chưa có sửa vị trí từ nguồn server. Không chữa bằng điểm client; cần hợp đồng phục hồi/điểm an toàn server trước cutover rộng.
4. Sống/chết, transfer/revoke nguyên tử với combat, AI quái bền, quyền skill/ý định/tầm đánh vẫn cần hoàn tất. Vị trí spawn không thay vị trí quái hiện tại.
5. Tải 100, outage/cost/retention/cutover và manifest artifact cuối giữ mở. Không lấy pure-helper coverage hoặc native vài ca để đóng toàn gate không gian.

Rollback riêng geometry cần khôi phục cả adapter nhip và movement-budget/helper tương thích; không hoàn tác cả nhánh hoặc xóa receipt/fence. Giữ các sửa actor/presence/transfer/schema trước đó. Goal tiếp tục active theo tài liệu gốc.
