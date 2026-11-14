# Bàn giao tinh anh bãi chung theo nguồn — 14/11/2026

Nhánh phase/server1-map-npc-drop; RED81fbac0. GREENf60db04; staging5506e256-e7d7-489b-96cd-9b71f6d7a88d. Chỉ staging, không sửa server1 hoặc nhân vật thật. Phase trước đã nối loot bãi chung nhưng ta luôn0 và yêu cầu tinh anh bị từ chối, nên bảng rơi Hoàng Kim chưa có producer tự nhiên.

## Hành vi mới

Máy chủ tự quyết định tinh anh cho lượt sinh quái thường bằng đúng AutoGoldenNpc/GoldenType nguồn, không nhận cờ ta hoặc xác suất client khai. Catalog45profile QC giữ cả trường hợp vô hiệu. Lâm Du Quan319 đang được Worker bật bãi chung:2000/1000000=0,2%, GoldenType15, bảng golden_lv70.ini,16lượt Treasure. Không tự mở chế độ bãi chung ở các map khác chỉ vì có catalog.

| Rate nguồn | Xác suất | Map |
| ---: | ---: | --- |
| 0 | không tự sinh | 336,337,338,339,464,480,853,3360 |
| 1 | 0,0001% | 2,3 |
| 2000 | 0,2% | 7,19,21,41,43,70,74,90,92,122,140,145,167,179,193,195,224,225,226,227,319,320,321,322,340 |
| 3000 | 0,3% | 42,56,68,75,93,123,201,205 |
| 1000000 | 100% | 341,342 |

Đây là tỉ lệ trên lượt sinh mới của slot, không phải tỉ lệ rơi vật phẩm hay tỉ lệ mỗi giây. Quái cũ không bị biến thành tinh anh khi deploy. Tinh anh dùng đúng level/hệ actor máy chủ, rơi qua eliteDropRewards và bảng GoldenDropRate/Treasure tương ứng; kết quả bất biến/owner/ground/nhặt giữ cơ chế phase loot trước. Boss script/thủ lĩnh vẫn đường credit riêng, không được quay thêm thành tinh anh.

Giữ chính sách web hiện tại cho HP(baseline×GH.qc.heSoMau×2 cho ta, kẹp5triệu), công thức EXP theo góp sát thương(có nhánh ta×2 sẵn), AI/vị trí và combat. Không khẳng định chỉ số/chiêu/tổ đội/cadence boss trùng hoàn toàn PC. Đồ native được sinh từ hệ thật; không nhân toàn bộ droprate/tiền bằng một hệ số quảng cáo.

## Nguồn đã xác minh

KNpcGold::RandChangeGold0x80b4890: g_Random(1000000), so ticket<rate; dùng GoldenType hợp lệ. tools/chuan-hoa/native-elite-spawns.mjs đọc settings/maplist.ini, đối chiếu type-1 trong npc/npcgoldtemplate.txt và bảng elite nguồn đã có; bắt buộc Treasure/file/type khớp và bảng rơi tồn tại ở mọi rate>0. SHA256 từ hai tệp nguồn nằm trong native-elite-spawns.json. --sinh và --kiem tái tạo/kiểm đúng45policy.

Artifact native-elite-money-engine.txt có SHA256ELF, RandChangeGold và LoseMoney. GoldTemplate::Init(column2 Exp -> template+0) áp Exp tới NPC+0x14e4 ở0x80b4abb..0x80b4ad5. Template+8 là column4LifeReplenish, áp tới NPC+0x1180. LoseMoney0x8097780 dùng drop table+0x1660/MoneyScale+0x10 và NPC+0x1178, nên không được tự nhân tiền thêm GoldExp. Không sửa công thức tiền đang đúng. Init raw ở native-gold-template-init.txt giúp kiểm tên trường, tránh suy đoán theo thứ tự struct.

## Chống quay lại xác suất bằng xóa/sinh quái

Nếu quay lại mỗi qcSinh, chủ bãi có thể gửi qcBo rồi qcSinh liên tục để lấy toàn tinh anh. Nay q.eliteSlots có8slot, mỗi slotnull(chưa quay),0(thường),1(tinh anh); actor thường/tinh anh ghi eliteSlot. Kiểm template/role/tọa độ/cap và HP nguồn hữu hạn trước khi cấp ticket. Không có ticket từ packet client.

Xóa quái thường chỉ bỏ actor, giữ ticket0; lần sinh thay thế dùng ticket đó, không quay mới. Không nhận lệnh qcBo để xóa tinh anh. Nâng cấp dữ liệu/cấu hình dọn actor sai level/hệ vẫn giữ ticket slot, kể cả1. Chỉ đòn chết do máy chủ chấp nhận mới clear slot vềnull, cùng lúc ghi chết+EXP+loot bằng qcEvent. Hàng đợi loot/EXP đầy thì đòn kết liễu không được nhận: HP/slot/actor vẫn còn.

Khởi động lại và đổi chủ bãi không reset ticket. Load cold kiểm vector đúng8phần tử/null0/1, slot actor nguyên trong0..7, không trùng, ta phải0/1 và khớp ticket; trạng thái sai bị từ chối, không quay ngẫu nhiên để sửa. Dữ liệu legacy chưa có slot được gán theo các actor đang sống, giữ ta/HP/contribution, không quay bù; vượt cap thì fail-closed thay vì xóa quái. Không mở rộng GH.qc.cap mà thiếu migration vector.

Vector nằm trong qc:meta:zone, slotID trong qc:mob:zone:id, không thêm loại durable row hay bảng D1. Transaction hiện có và snapshot rollback giữ cặp này nguyên tử. Lỗi lưu chưa commit hoàn tác; mất phản hồi sau commit thì load lại authoritative storage trước thao tác tiếp, không đoán từ heap cũ.

Client nhận ta từ state và đặt dấu ta/dacBiet dù canBang.ta không có. Đếm mọi quái không phải boss/sát thủ vào cap8, bao gồm tinh anh, tránh yêu cầu sinh thêm mãi khi đủ8tinh anh. Bỏ producer tinh anh50kill cũ ở client QC; boss250kill vẫn giữ riêng. Không tác động spawn riêng/private trong World.

## Kiểm chứng

- qc-native-elites.mjs: đối chiếu45rate/type nguồn; biên0/rate-1/rate cho1/2000/3000/1000000; map0không quay;30lần xóa/sinh thường không đổi thành tinh anh; chết mới sinh lại được; qcBo tinh anh bị từ chối, state mang ta.
- qc-elite-durability.mjs: reject storage rollback, response lost sau commit/cold restore, source cleanup giữ ticket1, đổi chủ, lethalbackpressure, cap8kể cảta, host/cờ giả không RNG, corrupt vector/ta/trùng slot bị chặn. Thực thi boSung thật của client để kiểm đủ8ta không yêu cầu thêm.
- qc-combat/qc-authority/qc-permission/native level/series/migration/boss/drop/receipt và toàn68script đang có trong runner đạt.46file lịch sử vẫn thiếu và baseline phong/smoke chưa được coi xanh. qc-elite-backend-tests.json liệt kê phạm vi.
- Fixture cap/authority nay ép vé cao cho kiểm thường, riêng map341/342 vẫn luôn tinh anh theo nguồn; HP assertion bao gồm ta×2. Mock combat gán slot hợp lệ rõ ràng khi tự tạo actor ngoài producer. Không nới validator để cho fixture sai qua.
- Local fullgame tools/kiem/qc-loot.mjs http://localhost:3017 --elite: dùng config svInfo thật của Worker vì offline server không gửi cấu hình QC. QC.sinh thật tạo tpl588/cấp75/hệ0/ta1, client state dựng ta+dacBiet, HP360000hữu hạn; chết máy chủ, golden_lv70 snapshot, nhịp Worker/D1 thật trả đất, nhặt Hồng Anh Thoa đúng hệ/tên/1thuộc tính vào túi, xóa registry,0pageerror. Controlled slotroll/lootseed/arrival/combat chỉ localhost. Artifacts qc-elite-alive.png, qc-elite-loot-ground.png, qc-elite-loot-browser.json.
- Biến thể thường145/cấp32/hệ1 vẫn qua cùng tool, áo ăn mày nhặt đúng; cập nhật qc-loot-browser.json. Hai reviewer độc lập duyệt data/client/slots/durability và không còn finding áp dụng. Gameplay chưa dùng tài khoản thật trên staging.

## Vận hành và khôi phục

Theo dõi qc-elite-slots-invalid, qc-elite-slot-owner-invalid, qc-elite-legacy-capacity. Không xóa vector hoặc actor để làm lỗi biến mất; cần đối chiếu đúng saved metadata/mobs rồi vá migration giữ ticket/HP/rewards. Giữ alarm/outbox/receipt từ phase loot trước.

Không rollback nguyên backend về trước phase này khi đã tạo eliteSlots: Worker cũ bỏ qua vòng đời ticket, có thể giữ ticket1 sau khi quái chết hoặc xóa tinh anh, làm dữ liệu lệch và khi triển khai lại quay/sinh không đúng. Muốn dừng tinh anh, deploy bản vá tắt quay mới nhưng giữ reader/validator/slotrelease, publisher/claimer và pickup. Ticket đã cấp phải được hoàn tất đúng vòng đời, không reset kiếm lượt. Có thể khôi phục riêng giao diện bằng bản vá nhưng phải giữ backend tương thích. Không xóa earned pending loot/D1.

Goal tổng còn active: nguồn danh tính private, native party/distance, chỉ số/AI tinh anh và boss scheduler, producer encounter còn thiếu, NPC hỗ trợ và map chưa công bố cần tiếp tục. Không phát triển thêm NPC nhiệm vụ hoặc mở lại chuỗi đã đóng.

## Phát hành

Đã deploy f60db04 bằng backend/wrangler.phase-deploy.toml, version5506e256-e7d7-489b-96cd-9b71f6d7a88d, một static asset mới(src/game/quaichung.js), Worker startup8ms. URL https://vltk-web-staging.khoa-vnd92.workers.dev/play . Sau deploy, quaichung28321byte/main423618/world188632/maplist180632 đềuHTTP200/khớp byte local; HEAD/play200; POSTnhip/da-tau/mo-kho không phiên401. Artifact qc-elite-staging-check.json. Chưa kiểm gameplay bằng tài khoản thật staging; scope fullgame local đã ghi rõ. Production chưa cập nhật. Không dùng các lệnh rollback lịch sử trong handoff cũ mà bỏ qua vòng đời eliteSlots mới.
