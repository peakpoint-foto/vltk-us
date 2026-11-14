# Bàn giao đồ rơi bãi chung — 14/11/2026

Nhánh: phase/server1-map-npc-drop. RED:41d4d9b. Code:c28ae99. Staging:74a84df7-ce50-4594-94cc-de4ea945da5f. URL: https://vltk-web-staging.khoa-vnd92.workers.dev/play . Chỉ staging; không sửa server1 hoặc tài khoản chơi thật.

## Kết quả và phạm vi

Quái bãi chung có bảng rơi nguồn nay sinh đồ/tiền từ đúng level/hệ của actor máy chủ đang giữ. Trước đây bãi chung chỉ chia EXP; fallback hệ template có thể sai, ví dụ Tuyết Báo template Hỏa nhưng actor Mộc/Thủy. Series cố định trong dòng nguồn luôn ưu tiên hơn series kế thừa. Giữ trọng số dòng, phần dư không rơi, MoneyRate chọn tiền thay đồ và số lượt Treasure; không nhân tỉ lệ theo số người góp sát thương. Luồng private vẫn dùng fallback cũ vì k[4] là dữ liệu client, chưa đủ để làm danh tính quái thật.

Người góp sát thương cao nhất nhận một kết quả rơi; hòa giữ người được ghi nhận trước. Mỗi người vẫn nhận EXP theo công thức web hiện hành. Đây là chính sách cá nhân trong QC; chưa tuyên bố khớp toàn bộ tổ đội/khoảng cách của engine PC. Tiền tự cộng theo chính sách PvE web hiện có. Vật phẩm nằm trên đất riêng cho đúng nhân vật, chưa tự vào túi; phải nhặt, túi đầy thì đồ còn nguyên. Đồng thời sửa nhãn đồ dưới đất từ số lượng1 sang tên ItemDB và đếm đúng số thuộc tính native để bộ lọc tự nhặt đọc được.

Các map/script chưa có bảng thường đã xác minh, gồm337/338/339/464/480/853 và alias3360, không được ghép bảng giả. Không thêm nhiệm vụ mới. Dã Tẩu, NPC chức năng, hồi sinh thành và Ba Lăng giữ các bản sửa đã công bố trước đó.

## Nguồn và đối chiếu

Dữ liệu: backend/src/drops-source.json, drop-cap-do.json, trang-bi-native.json và các công cụ chuẩn hóa đang có. Source Treasure tối đa24 trong liên kết QC. KNpc::LoseSingleItem truyền CurrentSeries hiện tại vào gGenRandomItem, xem native-spawn-series-engine.txt/drop-generator-engine.txt. Disassembly mới docs/CHUAN-HOA/native-qc-loot-owner-engine.txt ghi CalcExp0x80b28c0, DoDeath0x809def0, DeathPunish0x8098140, cùng SHA256 ELF. CalcExp chỉ thay người dẫn khi sát thương lớn hơn; còn có nhánh khoảng cách/tổ đội mà web chưa thực hiện đầy đủ.

Generator được gieo bằng crypto ở máy chủ, materialize toàn bộ kết quả một lần; không khẳng định tái tạo từng vé của luồng RNG toàn cục PC. Codec giữ seed và snapshot để kiểm tra, không quay lại theo seed lúc retry. Source lookup chỉ khi tạo, không dùng source hiện tại để thay đổi snapshot đã kiếm được.

## Dữ liệu và giao dịch

1. Khi vào/làm mới socket, đọc id/data/ver từ D1, lấy luck máy chủ0..255 và phiên bản D1. Mỗi nạn nhân giữ contributor theo tài khoản với uid/slot/characterID; đổi nhân vật không được chuyển công đã đánh. Khi cần cập nhật luck, chỉ chọn snapshot mới nhất của đúng danh tính.
2. Trước đòn kết liễu, kiểm chỗ trống outbox rồi khả năng nhận EXP. Đầy thì không chấp nhận đòn kết liễu và không gieo đồ. Sau khi nhận mới draw một lần, ghi chết+EXP+drop qua qcEvent trước khi phát ra ngoài.
3. qcDrops chứa mỗi UUID một grant; storage qc:drop:UUID một dòng. Metadata tối đa64KiB, record72KiB,56pending deaths,24items; reservation56×72KiB dưới4MiB và dưới guard96KiB/dòng đang có. Không nhét loot vào dòng EXP theo tài khoản. Kết quả rỗng không cần grant.
4. qc-loot-receipts.js dùng ba D1 batch có giới hạn: đọc receipt/owner, INSERT có điều kiện hoặc quarantine, đọc lại xác minh toàn bộ id/uid/slot/character/map/exp0/payload byte. INSERT OR IGNORE không được coi là thành công nếu record khác. Mất phản hồi sau commit thì retry cùng snapshot. Chỉ xóa đúng captured grant, không xóa record mới khi D1 nhường lượt.
5. Receipt kind qcLoot cho phép exp0, tách qcKq. Claim ghi character CAS, ground_items, hero.dat và claimed trong cùng giao dịch. Giới hạn200ground items: thiếu chỗ thì hoãn cả tiền/đồ của receipt đó. Cursor máy chủ đi qua tối đa1000rows/nhịp,100claims,100rows/page để thưởng khác không bị kẹt sau hàng nghìn receipt chưa đủ chỗ; nhịp sau vòng lại. Dọn đồ hết hạn ở mọi map. Hero nhiệm vụ cũ không bị thêm dat/cursor rỗng không cần thiết.
6. Ground g=qc:<receiptUUID>:<index>, owner={uid,slot,characterId}. Cả nhánh nhặt từ hero.dat lẫn tra registry yêu cầu đúng owner và đúng JSON registry. Nhặt thành công xóa registry trong cùng giao dịch; item-data bỏ marker khi vào túi. Đoán mã món/đổi ô/gửi lại không tạo bản sao.
7. nhip bỏ qcLoot/qcKq tạm do room gửi, chỉ lấy receipt đã xác nhận. Trả đồ map hiện tại qua dat cho World.drop; đồ ở map khác vẫn lưu để lần vào sau nhận. Chỉ thông báo số đồ/tiền, không gửi snapshot loot làm event hiển thị.

Không cần migration bảng mới: dùng room_rewards, room_reward_quarantine, ground_items hiện có/khởi tạo idempotent. Có loại storage row mới; xem khôi phục bên dưới. D1 batch SELECT trong shim được sửa trả results như API thật. Tham khảo giới hạn nền tảng: https://developers.cloudflare.com/d1/platform/limits/ ; chưa có đo tải toàn bộ request thực tế.

## Kiểm chứng và tái chạy

- node --import ./backend/test/register.mjs backend/test/qc-native-loot.mjs : actor Mộc/template Hỏa, fixed series override, seed snapshot, giới hạn dữ liệu.
- qc-loot-receipts.mjs : một người nhận loot/nhiều EXP, luck mới nhất, capacity trước RNG,60KB/dòng riêng, restart/alarm, source thay đổi sau khi lưu, lỗi claim rollback, mất phản hồi sau D1 commit, quarantine nhân vật thay thế, túi/đất đầy, hơn1000receipt bị hoãn, hết hạn map khác, chống trộm/nhặt lặp.
- qc-combat.mjs :10ca gồm budget spam/reconnect và cùng tài khoản đổi nhân vật không lấy công của nhân vật cũ.
- Tất cả62script có thật trong danh sách runner đã được chạy lại;46tệp lịch sử còn thiếu, cùng baseline phong/smoke không dùng để tuyên bố full runner xanh. Báo cáo qc-loot-backend-tests.json ghi rõ số và tên thiếu.
- tools/kiem/qc-loot.mjs chạy với register và server-offline cổng3017: full game Chromium, actor tpl3/lv32/series1 ở145, chết máy chủ -> publish -> nhịp thật -> World.drop -> clickDrop/update -> API nhặt -> túi. Đúng tên áo ăn mày,1thuộc tính, series1;0pageerror. Controlled seed/arrival/stats chỉ trong fixture localhost, không có chế độ này trên staging. Fixture phải nối cả drink-stream và nhip vào cùng Worker/D1 để giữ đúng character ID của giao thức thuốc.
- Artifact: qc-loot-browser.json, qc-loot-ground.png, native-qc-loot-owner-engine.txt. Hai lượt review độc lập không còn finding áp dụng; đã xác nhận lại guard danh tính và thêm regression.

## Vận hành, khôi phục và việc tiếp theo

Theo dõi lỗi qc-storage-drop*, qc-loot-receipt-mismatch, qc-loot-publication-not-confirmed, row-too-large và tăng pending/quarantine. Hàng đợi có alarm khi chỉ còn loot, phục hồi lạnh vẫn thử giao; không xóa pending earned loot để dẹp lỗi. Quarantine cần kiểm tra owner/character thật, không tự giao sang ô thay thế.

Không rollback toàn Worker về bản trước9d5933a hoặc trước phase này khi đã có qc:drop rows: loader cũ từ chối loại dòng mới, có thể làm phòng không tải được. Nếu cần dừng rơi, phát bản vá tắt producer nhưng giữ reader/publisher/claimer/pickup cho đến khi outbox và receipt đã xử lý hết. Giữ bảo vệ revival và API Dã Tẩu đã sửa. Không xóa receipt/ground để làm sạch; không đổi UUID khi retry. Staging rollback bằng bản vá tương thích phải được kiểm cold restart trước.

Goal tổng vẫn hoạt động. Còn thiếu danh tính quái private do máy chủ tạo, phân đồ theo tổ đội/khoảng cách native, producer drop của nhiệm vụ/encounter chưa xác minh, phạm vi NPC hỗ trợ và map/drop còn lại. Không mở rộng NPC nhiệm vụ hoặc hồi sinh chuỗi Vân Nhi đã kết thúc.

## Phát hành

Đã deploy c28ae99 bằng backend/wrangler.phase-deploy.toml tới vltk-web-staging, version74a84df7-ce50-4594-94cc-de4ea945da5f. Chỉ một static asset mới: src/game/world.js; backend mới đi cùng Worker. Sau triển khai so byte world.js/main.js/net.js/maplist.json với local, HEAD/play200, POST không phiên tại mo-kho/da-tau/nhip401. Artifact qc-loot-staging-check.json. Kiểm gameplay thực hiện ở local Worker+D1 fixture; chưa đăng nhập tài khoản thật trên staging để đánh/nhặt.62script hiện có đạt,46file lịch sử thiếu đã liệt kê; không tuyên bố toàn bộ runner đầy đủ. Goal tổng vẫn active.
