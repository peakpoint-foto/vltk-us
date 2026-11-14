# E57 — Kim Hoàng: roll qua retry và bảo toàn số lượng

Baseline72077b5, RED8f8d076. Strict12cases ban đầu3PASS/9FAIL; production Worker/auth/D1 case mới cũng RED với actual200/expected409 trước sửa. Bản sửa chỉ ở backend/src/api/npckimhoang.js; không đổi client/protocol, catalog, công thức, phí hoặc server1. Chưa deploy production. Goal tổng thể và E09 còn OPEN.

## Lỗi đã xác nhận và sửa

1. capMonVang trong Kim Hoàng không dùng RNG cache của E50 (cache E50 chỉ thuộc route npc-vang). Nâng Càn Khôn, chế Càn Khôn và chế Vô Song có thể đổi thuộc tính giữa candidate đầu và candidate retry khi một writer chỉ đổi gold làm CAS conflict. Test dùng các dòng CK/VS thực sự có khoảng roll; không dùng Vô Danh cấp đầu có min=max để tạo bằng chứng giả.
2. Selected equipment node có n!=1 bị xoá cả node nhưng chỉ cấp một output/recipe reward. Legacy/malformed gold stack n2 có thể mất đơn vị trong nâng, cả hai loại chế và phân tách. Craft CK cũng có thể tiêu nguyên liệu đầu trong khi nguyên liệu thứ hai có số lượng bất thường. Quote hợp lệ không tự đảm bảo item count đúng; test cấp HMAC từ chính state này rồi gọi real handler.

Nay pin selection yêu cầu mỗi equipment node được chọn có n===1 trước mọi consumption. Dữ liệu bất thường trả409 với thông báo tài sản được giữ nguyên; không yêu cầu mở menu vô hạn như lỗi quote thay đổi, không tự tách/mint đơn vị hoặc đoán thuộc tính. Món thiếu/đã đổi vẫn giữ lỗi selection cũ. Không sửa inventory state hoặc tạo receipt khi từ chối. Legacy stack cần đối soát/repair riêng; phase này không tự khôi phục lịch sử đã mất.

RNG draws được giữ theo operation UUID trong requestMemo, draw index bắt đầu lại ở mỗi attempt. capVang inject draw function vào cả ba capMonVang call sites; retry dùng cùng draws, còn item/UID/placement được dựng trên hero vừa đọc. Không cache nguyên hero, bag hoặc UID output. Input fingerprint, item incarnation pin, HMAC/intent/receipt/CID/version guards vẫn chạy như trước. Nếu writer khác thay gold/equipment hoặc tăng maxUID, cập nhật của họ được giữ và output dùng UID mới.

Cache là request-local qua chayCoThu, không phải prepared outcome bền trước commit qua HTTP/restart. Khi đã commit, receipt E46 vẫn replay đúng outcome/canonical hero mà không trừ thêm vật liệu hoặc roll lại. Mất save trước commit giữ nguyên tài sản và cùng token vẫn có thể thử lại; không tuyên bố giữ outcome uncommitted qua HTTP mới.

## Đối chiếu server1 và balance

Read-only nguồn script/global/thorensieunhan.lua SHA256728abc713db17c138416076faaf29e5236bfec1517663b28429591fe990defe4: upgrade đòi một equipment index, kiểm đúng nguyên liệu ở bảng, RemoveGiveItems rồi một AddGoldItem; craft CK dùng hai VD cấp10 theo loại, craft VS dùng một CK cấp10+10LiênHoa+5NhấtThạch+1BànCổ. Các đoạn429–430/452–453/466–467/486–492 làm chuẩn cho một output và exact recipe.

script/global/npctachdo.lua SHA25635c20adaa6533dd0cfe26e608f0b4aa831444948f763177c4aea0d0bbdeac26b giữ luật phân tách đã audit ở E45. backend/src/do-vang.json SHA256e792f574be1c731bec80675b4d4e36ad721c5da4df7db3674c5b6620bd4a795d không đổi. Web gold receiver xem mỗi equipment là unstackable node; guard n1 bảo vệ invariant đó, không coi stack lỗi là nguồn để tự tạo thêm gear.

Giữ nguyên target IDs/attribute ranges và TS.buoc/TS.nl/TS.vs. RNG draws của successful uncontended request không đổi thứ tự/số lần. Cache chỉ ngăn unrelated CAS conflict thay kết quả; không đổi cơ chế roll catalog hoặc chứng nhận mọi chi tiết AddGoldItem/native item transaction đã parity hoàn toàn.

## Kiểm chứng

- kimhoang-retry.mjs12/12:3stochastic branches giữ full attributes qua retry,4count paths+second CK input, fresh UID quanh concurrent equip9000000, preserved gold, committed replay không RNG, exact ingredients/one output, save failure/retry. Real handler, chayCoThu/envNT, signed quote và declared SQLite schema; không TEST_MODE.
- Production Worker/auth/workerd/D1 runtime48/48. Case mới gửi4HTTP mutations bằng quote thật từ menu với equipment n2, tất cả409 và DB hero nguyên vẹn. Trước fix case đầu thực sự200, không chỉ mock validation. Các positive upgrade/craft/dismantle và restart/receipt suites liên quan vẫn đạt.
- Hồi quy SatThu8, remaining NPC38, NPC operation7, NPC asset35, inventory26, activity16, room reward14, durable client intent31, controller ownership48 đều đạt. Cộng strict/controller E57:235checks; cùng runtime48 là283checks.
- Existing Chromium10/10 đạt với production Net/outbox/Worker/auth/D1 ở loopback8797, gồm lost KimHoang upgrade ACK/reload/exact intent replay và các NPC liên quan. Helper exit0, browser cleanup và Get-NetTCPConnection xác nhận8797CLOSED. Không có browser code mới hoặc fixture còn chạy.
- JS reviewer tự chạy12strict+38regression+48runtime, duyệt count guards/cache/UID/receipt invariants. Reviewer thứ hai tự chạy12strict và duyệt test quality/negative cases/source coverage; không mở fixture trùng port. Không finding còn lại trong scope này.
- E09 probe vẫn OPEN: zone19/template11/level30 không actor/hit nhận195EXP+118lượng; zone319/template588/level200 không tái hiện. Probe exit0 xác nhận issue còn tồn tại. Logs current-e57-*.

## Hand-off

Không cần migration/client contract mới cho bản sửa này; giữ chung build với các phase receipt/outbox trước. Hiện chỉ commit local branch, chưa deploy. Khi audit writer khác, kiểm cả input unit counts và random outcomes qua CAS; cache random data/draws thay vì clone candidate hero, và luôn dùng current state để cấp UID/đặt lưới.

Các trường hợp gold stack lịch sử cần inventory reconciliation có chứng cứ, không tự nhân đôi attribute data. Native item generation/balance và xác thực vị trí NPC vẫn cần audit tiếp. E09 actor/attack/death/reward authority, callback bodies, AI/lifecycle/native loot và client positive gameplay vẫn mở; goal active, preview tắt. Không tuyên bố online hoàn chỉnh từ phase này.
