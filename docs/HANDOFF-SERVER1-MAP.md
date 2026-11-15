# Bàn giao map và NPC server1

Bản staging mới nhất: **5506e256-e7d7-489b-96cd-9b71f6d7a88d**, code **f60db04**, ngày14/11/2026. URL: https://vltk-web-staging.khoa-vnd92.workers.dev/play . Bao gồm Dã Tẩu, ẩn NPC không chức năng, Ba Lăng, hồi sinh thành, loot bãi chung, hướng dẫn cấp map và tinh anh bãi chung theo tỉ lệ nguồn. Production chưa cập nhật.

## Bãi riêng đang chuẩn bị — chưa phát hành

Đã tạo sourcefactory cho38map và store40slot/zone với UUID, HP/source snapshot lưu bền, stream/seq/replay và kiểm owner.152snapshot nguồn và70script hiện có đạt;46file lịch sử thiếu. Đã thêm API/DO adapter có authD1/namespace/cid/map/mode/replay qua71test hiện có, nhưng flag vẫn tắt và chưa deploy. Combat/death/loot/client còn thiếu, không thay staging5506e256 và chưa giải quyết xong hệ đồ rơi private. [Bàn giao phần đang triển khai](HANDOFF-PRIVATE-FARM-WIP.md). Bước kế tiếp là transport có authD1 và death/tombstone/receipt nguyên tử; không coi shape/domaincheck là danh tính actor thật. Goal vẫnactive.

## Tinh anh bãi chung theo nguồn — 14/11/2026

Server tự quay AutoGoldenNpc/1000000 và GoldenType,45policy nguồn có cả map vô hiệu. Bãi chung đang mở319Lâm Du Quan dùng0,2%/type15/golden_lv70/16lượt; không tự bật thêm map. Ticket theo8slot lưu bền, xóa/sinh thường không được quay lại, tinh anh không bị client xóa, chỉ chết được máy chủ nhận mới mở lượt mới. Coldrestore/sourcecleanup/đổi chủ/queuefull giữslot, client hiệnta và tính ta vào cap. HP/EXP/AI vẫn mô hình web hiện tại, không tuyên bố nativefullstat.68script có thật đạt,46tệp lịch sử thiếu; fullgame319sinh tinh anh đúng cấp75/hệ0->rơi Hồng Anh Thoa->nhặt API đúng,0pageerror; hồi quy loot145đạt. Codef60db04, staging5506e256-e7d7-489b-96cd-9b71f6d7a88d. [Nguồn, kiểm tra và khôi phục tương thích](HANDOFF-QC-NATIVE-ELITES.md). Không rollback Worker cũ bỏ qua eliteSlots; giữ vòng đời ticket khi dừng producer. Goal tổng vẫnactive.

## Hướng dẫn luyện công đúng cấp — 14/11/2026

Đã sửa bảng Help từ46dòng/26map có lặp và cấp web cũ thành38bãi trực tiếp/38mã,36autoLevel+2regionrange, bổ sung12bãi trước bị thiếu. Desktop/mobile dùng map nguồn đã nạp như Xa phu, không tải danh mục cũ. Bỏ quảng cáo thưởng phần trăm bãi chung chưa có trong Worker; giữ công thức EXP/drop và gate.64script có thật đạt,46file lịch sử thiếu; fullgame mở lần đầu ở desktop/mobile đúng38map, clicktravel140cấp15 đạt,0pageerror. Code ded648f, staging2101ef80-58c3-4234-b521-81d6eb891f29,5asset parity đạt. [Bàn giao, nguồn và khôi phục](HANDOFF-TRAINING-GUIDE.md). Goal tổng vẫnactive; chưa tuyên bố38map là toàn bộ native server1.

## Đồ rơi nguồn cho quái bãi chung — 14/11/2026

Đã nối bảng rơi với level/hệ actor máy chủ, snapshot bất biến theo từng lần chết, một người nhận loot theo công sát thương; đồ trên đất riêng phải nhặt, bảo vệ danh tính/nhặt lặp. Đúng tên và số dòng khi hiển thị/lọc tự nhặt.62script backend hiện có đạt,46tệp lịch sử thiếu; fullgame Chromium nhận đồ đúng hệ/tên/dòng rồi nhặt qua API đạt,0pageerror. Code c28ae99, staging74a84df7-ce50-4594-94cc-de4ea945da5f. Xem [HANDOFF-QC-NATIVE-LOOT.md](HANDOFF-QC-NATIVE-LOOT.md) cho durable outbox, retry, atomic claim, giới hạn và rollback tương thích. Goal tiếp tục; private actor authority và phân đồ tổ đội/khoảng cách native chưa hoàn tất.

## Điểm hồi sinh nguồn tại32rương — 14/11/2026

API/mo-kho chỉ ghi map/ID nguồn khi đứng gần đúng rương bằng srv.vt, CAS và trường máy chủ giữ. Hồi sinh về đúng thành/điểm đã đăng ký, kể cảID0 và lúcauto; rương chiến trường giữ riêng.59script backend hiện có đạt; Chromium32lần mở/9lượt chết–OK–hồi sinh có sai lệch0, cùng hồi quy Dã Tẩu/Ba Lăng đạt. Commit9d5933a, staginge381c23c-044e-4d65-adee-b38584b387a2. NguồnELF/Lua/INI, tái tạo, kiểm tra, giới hạn map phái/login/Thổ Địa Phù và khôi phục: [HANDOFF-CITY-REVIVAL.md](HANDOFF-CITY-REVIVAL.md). Không coi goal tổng hoàn tất; chuyển tiếp sang drop gắn danh tính/hệ quái máy chủ.

## Dã Tẩu và ẩn NPC không chức năng — 14/11/2026

Giữ179/ẩn106điểm NPC trên14map sau bổ sung runtime Lễ quan. Dã Tẩu53/37 mở được menu nhận–giao–hủy nhóm1, lưu và khôi phục nhiệm vụ khi vào lại, kiểm đúng món/hệ, giao dịch thưởng nguyên tử. Nhóm2–6 chưa mở; không coi toàn bộ chuỗi Dã Tẩu PC hoàn tất. 57script backend đang có đạt,46file trong runner còn thiếu; Chromium fullgame và hồi quy Hươu đốm/chết/hồi sinh đạt. Deploy d9fcd33, phiên bản f0e8c5d0-5a55-4dce-8ccc-88c8f459e57e. Bàn giao đầy đủ, bảng map, tái tạo, giới hạn và khôi phục: [HANDOFF-DA-TAU-NPC-FUNCTIONS.md](HANDOFF-DA-TAU-NPC-FUNCTIONS.md). Sau khi bảng Dã Tẩu đã khởi tạo, không rollback nguyên Worker cũ có handler trả nhiệm vụ chưa kiểm vật phẩm; muốn rút UI phải giữ backend đã sửa.

## Năm boss theo prototype Lua — 14/11/2026

Commit73e7e82, staging8e301101-7e15-4ea9-a713-c62f5f402175. Nguồn script/missions/boss/makehelianpiao.lua (map19/tpl568/hệ2), makezhonglingxiu.lua (224/567/2), makegubo.lua (225/566/0), makeyelvpili.lua (226/563/3), makeduanmurui.lua (227/565/3). Chạy main thật với SubWorldID2Idx có/không map; kiểm AddNpcEx đủ9tham số, cấp95, tọa độ thuộc WOR. Chưa tìm được lịch gọi đang hoạt động: đây là prototype sinh nguồn, web vẫn giữ chu kỳ250kill, không khẳng định tái tạo lịch server1. Kim Miêu140/tpl31 vẫn chưa có producer xác minh.

Công bố docs/CHUAN-HOA/native-boss-spawns.json bằng tools/chuan-hoa/boss-map-nguon.mjs --sinh; sau đó tools/giai-ma-map/phat-hanh-he-quai-region.mjs. Cả hai có --kiem. NativeSpawn ưu tiên dynamic trước autoLevel/autoSeries, trả95/hệ script; opt.lvl/series của encounter riêng vẫn ưu tiên. API dùng95 cho ngân sách HP, bãi chung tự chọn nguồn, không nhận cấp/hệ client. Hash đổi dọn boss cũ, hoàn credit đúng một lần, giữ pendinggrants. HP/EXP và nhịp boss vẫn theo chính sách web hiện tại; không phải toàn bộ cân bằng native.

Kiểm native-boss-spawns:5World/5QC, HP, không random map override, encounter override, sourceartifact, boss không lọt roster thường, migration25/85 về95 và refund một lần. quai-chung-he/cap258cấu hình, quai-chung-migrate coldrestart/rollback, native-spawn-series131staticprofile, town-combat và chuanhoa60đạt. Fixture migration75 cũ dùng hệ template Thủy2 không hợp lệ với nguồn, sửa mob giữ lại sang Mộc1. Reviewer độc lập không có phát hiện cần sửa.

Bộ tổng tools/chay-tat-ca-test.mjs không xanh toàn bộ: lần chạy đầu52đạt/50trượt;2test liên quan cấp/hệ đã sửa và chạy lại đạt;46test được liệt kê nhưng thiếu file, cùng2baseline phong/smoke thiếu hoặc lệch. Không dùng kết quả này tuyên bố toàn repo đạt. Fullgame localhost tools/kiem/ba-lang-combat.mjs kiểm lại Hươu đốm cấp4 chết HP0, người HP0 actdie, hộp trọng thương và clickOK hồi sinh53HP21;16thú+5dummy hữu hạn, không pageerror. Đây là hit có điều khiển trên fixture, chưa phải đăng nhập staging.

Deploy2asset thành công; remote maplist180632byte, native-spawn1595byte, world188476byte, main422472byte200/khớp local; HEAD/play200. Rollback về092497a1-17db-4263-8ba8-432cfe9debf7 giữ bản sửa Ba Lăng, không hoàn lại D1/DO hoặc boss đã dọn. Yêu cầu tiếp theo: sửa nhận nhiệm vụ Dã Tẩu và ẩn NPC không chức năng toàn map; không mở rộng chuỗi nhiệm vụ cốt truyện.

## Mã phu tại bảy thành — 14/11/2026

Deploy staging thành công: phiên bản **a1239fb6-3be9-44c7-8f8b-38880f431e21**, 2 asset cập nhật, Worker khởi động 7 ms. Sau deploy, npc-them.json (74.557 byte), cua-hang-nguon.json (86.725 byte), full/index.json (3.319.118 byte) và 4 icon ngựa đều HTTP200, khớp byte local. /play trả200; mua hàng chưa đăng nhập trả401. Chưa xác minh hành trình tài khoản thật trên staging.

Rollback về bản trước đợt Mã phu: `npx --yes wrangler rollback d48bdb5a-66c7-44eb-aac1-81ed2be2ae84 --config backend/wrangler.phase-deploy.toml`. Rollback Worker không khôi phục D1. Không triển khai production trong đợt này.

Bổ sung 7 điểm Mã phu từ region_s vào 6 thành; giữ điểm Biện Kinh có sẵn, tổng cộng 8 điểm. Không thêm nhiệm vụ. Vị trí nguồn được giữ trong sourceXY/scriptGoc; nếu nằm trên vật cản thì dịch tới ô đi được gần nhất, không thay lưới bản đồ.

| Thành/map | Sale nguồn | Điểm Mã phu | Tổng NPC hiện tại |
| --- | --- | --- | --- |
| Phượng Tường/1 | 49 | 1 | 16 |
| Thành Đô/11 | 47 | 1 | 12 |
| Biện Kinh/37 | 45 | 1, giữ điểm cũ | 89 |
| Tương Dương/78 | 46 | 1 | 28 |
| Dương Châu/80 | 44 | 1 | 10 |
| Đại Lý/162 | 48 | 1 | 9 |
| Lâm An/176 | 43 | 2 | 18 |

Mỗi Sale có 10 lựa chọn ngựa. Sale48 giữ goods573 và Sale49 giữ goods572 ở vị trí biến thể nguồn; không thay bằng hàng cùng loại nhưng khác hệ. Danh mục chung hiện 26 Sale, 614 dòng mặt hàng và 41 điểm mua bán. Ngựa không có thuộc tính độ bền nguồn thì không tự thêm ben=0; giá trị đó khiến web coi đồ đã hỏng và mất chỉ số.

Tái tạo: chuẩn bị npc-region.json cho map1/11/78/80/162/176 trong _giai-ma-map/ra, chạy `node tools/giai-ma-map/phat-hanh-ma-phu.mjs`, rồi `node tools/chuan-hoa/cua-hang-nguon.mjs --sinh`. Kiểm lại bằng --kiem của hai công cụ, cùng publisher ba thành/Lâm An. Publisher Mã phu đặt bản ghi riêng trước nhóm dịch vụ thành để các publisher tiếp tục chấp nhận cùng đầu ra; không xóa NPC độc lập.

Kiểm bằng `node --import ./backend/test/register.mjs backend/test/horse-vendors.mjs` (80 lượt mua qua Worker/D1 riêng, giá/hệ/goods/vị trí), shop-horse-stats.mjs (70 lựa chọn, đối chiếu chỉ số máy chủ và client), three-city-services.mjs, lam-an-services.mjs, dai-ly.mjs và duong-chau.mjs. Node trực tiếp thiếu register sẽ lỗi import JSON; đây là điều kiện chạy bộ test của repo.

Chromium: tools/kiem/cua-hang-thanh.mjs mở 34 cửa hàng, giải mã đủ 772 ảnh món và kiểm goods mua nhanh; hai Mã phu Lâm An được chọn riêng. tools/kiem/ba-thanh-dich-vu.mjs kiểm đủ hình NPC, đường đi của các dịch vụ đã chọn và bản đồ thật ở 8 map1/11/37/53/78/80/162/176. tools/kiem/thai-cong-cong.mjs kiểm hồi quy 18 hình NPC và 17 đường đi ở Lâm An. Không có pageerror. Reviewer độc lập không có phát hiện cần sửa.

Giới hạn: bằng chứng đường đi nằm trong vùng dịch vụ đã chọn, chưa chứng minh mọi lối cổng thành; các phép mua là local Worker/D1, chưa chạy hành trình người chơi đăng nhập staging. Không có migration, không sửa tài khoản thật. Chưa coi các NPC tiền trang/rương/chế tạo đã đủ chỉ vì cửa hàng hoạt động. Tiếp tục rà dịch vụ nguồn và bãi luyện; dừng phát triển nhiệm vụ theo ưu tiên mới.

## Ưu tiên mới theo yêu cầu người dùng 14/11/2026

### Sửa lỗi Hươu đốm bất tử và người chơi không chết ở Ba Lăng

Deploy staging **092497a1-17db-4263-8ba8-432cfe9debf7** từ **d4c86f1** thành công, upload3asset, Worker khởi động7ms. Sau deploy main.js422472byte, world.js188476byte và maplist.json179741byte đều200/khớp byte local; HEAD /play200. Fullgame đã kiểm bằng fixture localhost, chưa đăng nhập tài khoản staging trong lượt kiểm. Phiên người dùng đang mở cần Ctrl+F5 để dựng World mới, vì HPNaN đang nằm trong bộ nhớ cũ.

Rollback đợt lỗi: `npx --yes wrangler rollback 4fdce98a-0eac-4040-84c6-13e2f91e7e4b --config backend/wrangler.phase-deploy.toml`. Rollback sẽ đưa lại lỗi dựng quái Ba Lăng; chỉ dùng khi cần xử lý sự cố khác, không coi là phục hồi HP hợp lệ. Không migration hay sửa nhân vật thật.

Tái hiện đúng bằng game đầy đủ với nhân vật Hỏa cấp1 ở Ba Lăng53, không dùng Xa phu: diemQuai thêm lại roster31/43/42 sau bootstrap đã xóa roster thôn; zone53 không có lo/hi. World lấy cấpNaN, dẫn tới hpMax/hp/sát thương quáiNaN. Khi quái đánh, hp người chơi cũng thànhNaN; so sánh <=0 không thể kích hoạt chết. Đây là lỗi luồng dựng game, không phải quái nhiều máu hay mộc nhân.

Đối chiếu lại server1 cho thấy Ba Lăng loạiCountry có thú thật ngoài thôn: 782record gồm190Kim Miêu31 cấp6–10,290Hươu đốm42 cấp1–5,302Heo trắng43 cấp3–8; 30dummy413/414/415 để riêng. Đã công bố profile nguồn53 và marker townMobs[31,42,43]. diemQuai chỉ cho thú thôn khi có marker đã công bố; các thành/thôn khác không bị genericfallback bật quái. NativeSpawn chọn cặp cấp/hệ hợp lệ cho Ba Lăng; map thôn không cần khoảng cấp bãi giả. World không sinh quái có cấp không hợp lệ, và không cho sát thương không hữu hạn làm hỏng HP.

Runtime catalog hiện39map/131profile (38bãi thường cộng Ba Lăng), snapshot26.260kind0record gồm cả nhóm ngoài roster; không đổi hình học, nguồn điểm đặt782thú và năm mộc nhân web hiện có. Không sửa dữ liệu nhân vật người dùng. Chẩn đoán staging chỉ đọc các trường trạng thái/chỉ số game, không ghi tài khoản.

Kiểm town-combat.mjs: cachethành không bậtquái, Ba Lăng giữnguồn3loại, từchốiNaNlevel/damage, quái thật chết và HP0 gọi death/revive. Fullgame tools/kiem/ba-lang-combat.mjs mởgame.html, chọn nhân vật thật qua giao diện trên serveroffline localhost: có16thúHP/damagehữuhạn+5mộcnhân; Hươu đốm nguồn1–5 chết; quái bãi140 cũng chết; người0HP chuyểnactdie, hiện info2 “Bạn đã bị trọng thương!”, bấm nút hồi sinh thật trở về53HP21. Không pageerror. Ba ảnh ba-lang-combat-town/death/revive.png lưu cùng phase. Fixture chỉ cho phép localhost, dùng nhân vật thử, không tạo/sửa tài khoản staging. Source/publisher --kiem, manifest3test, native39map/131profile, map-native-record-levels, quai-chung-he và chuanhoa60/60đạt. Review JS/Python không có phát hiện cần sửa.

Tái tạo nguồn Ba Lăng bằng trich-he-quai-region.py rồi phat-hanh-he-quai-region.mjs như đợt hệ trước. Đã mở rộng bộ trích lấy map53 từ full.zones và publisher chỉ công bố3loài thú; có kiểm Country. Code src/ không nằm trong cache asset của serviceworker; phiên đang mở cần tải lại để dựng World mới, loại trạng tháiNaN trong bộ nhớ.

Đợt sửa lỗi ưu tiên theo báo cáo người dùng. Checkpoint RED87771d1 cho năm boss script cấp95 chưa có sửa production hoặc đăng ký vào runner; sẽ tiếp tục sau đợt lỗi này, không coi như đã hoàn tất boss. Mục tiêu map/NPC/drop vẫn hoạt động.

### Hệ quái theo region_s và NpcSeriesAuto — 38 bãi thường

Đã deploy staging **4fdce98a-0eac-4040-84c6-13e2f91e7e4b** từ **19c0be2**: upload3asset, Worker khởi động9ms. Sau deploy, maplist.json178851byte, native-spawn.js1390byte và world.js188379byte đều HTTP200 và khớp byte local; HEAD /play200, POST /api/nhip chưa đăng nhập401. Không migration hoặc ghi tài khoản thật; chưa xác minh hành trình tài khoản staging.

Rollback đợt hệ: `npx --yes wrangler rollback 4af1069f-fcf7-47d9-bf26-dec3bc80464b --config backend/wrangler.phase-deploy.toml`. Worker rollback không khôi phục D1/Durable Object hoặc quái bị dọn. Thưởng chờ nhận không bị xóa; việc tái tạo quái đã dọn cần quy trình vận hành riêng nếu quay lại cấu hình cũ.

Đã thay giả định hệ cố định theo template bằng dữ liệu cặp cấp/hệ của điểm đặt cho 128 profile trên38map. Nguồn đã đọc25.448record kind0 trước khi lọc roster web. Chọn một điểm của mẫu quái đã chọn theo số lượng record, rồi áp autoLevel và NpcSeriesAuto theo INI. Bố cục, số quái trên màn hình và cách chọn mẫu trong roster vẫn giữ dạng web gọn; không khẳng định tái tạo mật độ/vị trí hay tần suất xuất hiện từng mẫu của map native.

ELF cùng SHA đã đối chiếu ở phase cấp xác nhận: LoadServerNpc nhận byte hệ+57; với kind0 có thể ghi đè bằng GetNpcSeries; KNpcSet::Add ghi hệ hiện tại tại+0x28. GetNpcSeries bốc theo trọng số cộng dồn, tổng<=1 trả0. Bằng chứng native-spawn-series-engine.txt. Ví dụ Tuyết Báo145 chỉ Mộc20%/Thủy80%; Thục Cương92 Mộc80%/Hỏa20%; Linh Miêu Hoa Sơn giữ cặp15/Thủy2. Mô tả cũ coi mọi quái giữ Series của template đã được thay thế cho những profile này.

Nguồn map lấy đường từ server1/settings/maplist.ini. Đã đọc đủ map342 bằng 江南区\西山屿; probe ban đầu theo metadata client không tìm thấy WOR, không phải thiếu dữ liệu server1. Alias web3360 (bờ Bắc Phong Lăng, goc336) ghi riêng trong excludedZones; chưa công bố như một map nguồn độc lập. Nếu bãi thường mới thiếu INI/WOR, bộ trích ghi missingMaps và publisher dừng, không im lặng bỏ qua. Reviewer đã phát hiện và kiểm lại việc này bằng RED/GREEN của test manifest.

Sáu boss chưa tìm thấy trong static region_s vẫn nằm ở unsupported: map140/tpl31,225/566,226/563,227/565,19/568,224/567. Các producer ấy và các phòng/sự kiện chưa có profile giữ đường fallback trước đó, cần đối chiếu script sinh riêng. Không coi chúng là khớp nguồn vì vẫn sinh được hoặc vì template có dữ liệu.

World dùng cùng cặp native trước khi áp override opt.lvl/opt.series; producer Sát thủ/boss thế giới vẫn đi luồng riêng. Bãi chung tự bốc cặp bằng RNG máy chủ và bỏ cấp/hệ client khai. Stamp gồm hash profile; các quái lưu có cặp không hợp lệ bị dọn một lần, quyền sinh lại boss chưa hạ được hoàn, pending grants giữ nguyên. API nhịp chặn cặp ngoài miền nguồn cho quái thường/tinh anh trước ngân sách máu và thưởng. Đây là kiểm miền hợp lệ, chưa chứng minh danh tính một con quái riêng lẻ trong chế độ private.

Kiểm: native-spawn-series.mjs đối chiếu38map/128profile với snapshot/client/server, các khoảng record và biên20/80, cặp cấp/hệ/override/quirk tổng trọng số; quai-chung-he/cap kiểm258cấu hình nguồn hoặc fallback và dọn snapshot; qc-combat giữ kiểm ngân sách; map-native-record-levels và quai-sinh-nguon kiểm cấp/override/fallback cũ. chuanhoa.mjs60/60 gồm8case API đúng/sai hệ: sai cặp không EXP/tiền/drop, cặp đúng được nhận. Test Python npc_record_levels và native_spawn_manifest mỗi bộ3nhóm đều đạt; hai publisher/nguồn --kiem đạt. Drop-cap-do3600mẫu và trang-bi-native7920mẫu vẫn đạt. Reviewer JS/Python và bảo mật không còn phát hiện cần sửa trong phạm vi đợt này.

Chromium cap-quai-region.mjs dùng World/GameMap/NpcPack thật ở2/145/92/342, kiểm16hình, nền và cặp cấp/hệ; nhãn tên/cấp/hệ được chụp native-level-<map>-browser.png, đã xem ảnh145. Đây là fixture module/render, chưa phải hành trình tài khoản staging hoặc chứng minh AI/chiến đấu xuyên suốt38map.

Tái tạo: `python -X utf8 tools/giai-ma-map/trich-he-quai-region.py`, rồi `node tools/giai-ma-map/phat-hanh-he-quai-region.mjs`; cả hai có --kiem. Snapshot map-native-spawn-records.json; cấu hình runtime đồng bộ maplist.json.nativeSpawns và backend/src/native-spawns.json. Chạy parser/manifest bằng Python -X utf8; Node backend kèm --import ./backend/test/register.mjs.

**Việc tiếp theo về đồ rơi:** LoseSingleItem truyền hệ hiện tại của quái vào gGenRandomItem; khi Series của dòng/bảng đều âm, món cần kế thừa hệ đó. Đường roiTrangBiNguon hiện còn dùng hệ template. Chưa đổi sang hệ private client tự khai: cần gắn kết với danh tính/quái do máy chủ cấp hoặc producer có thẩm quyền trước khi dùng cho thuộc tính món. Trọng số bảng rơi vẫn giữ, chưa tuyên bố toàn bộ đồ rơi/hệ vật phẩm đã chuẩn. Tiếp tục goal với phần này, nguồn sinh sáu boss, các dịch vụ NPC và những mục còn mở.

### Cấp quái từ điểm đặt nguồn — Hoa Sơn2/Tuyết Báo145

Staging **4af1069f-fcf7-47d9-bf26-dec3bc80464b** từ **5888487**, upload4asset, Worker khởi động7ms. Sau deploy, maplist.json158485byte, world.js188181byte, map-levels.js554byte và spawn-levels.js358byte đều HTTP200 và khớp byte local. HEAD /play200, POST /api/nhip chưa đăng nhập401. Một lượt kiểm GET /play hết thời gian20giây; lượt kiểm độc lập sau đó xác nhận HEAD/API bình thường. Chưa kiểm hành trình đăng nhập trên staging. Không có migration hoặc ghi tài khoản thật.

Rollback đợt cấp: `npx --yes wrangler rollback caf75e74-1498-44d9-b01f-2fc964ea539d --config backend/wrangler.phase-deploy.toml`. Worker rollback không khôi phục D1 hay trạng thái Durable Object; quái cũ bị dọn không có thưởng, pending grants được giữ nguyên. Muốn trở lại cấu hình quái cũ cần xử lý trạng thái phòng theo quy trình vận hành, không suy ra rollback mã sẽ tái tạo quái đã dọn.

Đã xác nhận bằng ELF server1 (SHA256 0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900): LoadServerNpc đọc header NPC60byte, cấp là uint16 tại+48, kind là int16 tại+54. Với kind0, NpcAutoLevelFlag có thể ghi đè cấp; nếu không bật thì cấp từ điểm đặt đi vào KNpcSet::Add. Bằng chứng disassembly tại docs/CHUAN-HOA/npc-region-level-engine.txt. Hai map2/145 không bật tự động cấp nên không thể dùng một khoảng random chung cho mọi mẫu quái.

Snapshot source map-native-record-levels.json giữ bảng số lượng theo từng cấp/mẫu. Client và máy chủ bãi chung chọn cấp theo số điểm đặt tương ứng, còn tọa độ/số lượng trên màn hình giữ bố cục gọn của web. Chỉ công bố các mẫu trong roster web đang có; chưa tự thêm các NPC/script khác trong nguồn.

| Map | Mẫu | Cấp nguồn được dùng |
| --- | --- | --- |
| Hoa Sơn2 | Heo rừng11 | 10–14,18,19; không có15–17 |
| Hoa Sơn2 | Nhím12 | 13–19 theo số điểm đặt |
| Hoa Sơn2 | Hoán hùng33 | 16–20 theo số điểm đặt |
| Hoa Sơn2 | Linh Miêu34 | 15 cố định |
| Hoa Sơn2 | Thác Nhĩ Hán543 | 90 cố định, trước đây lấy10–20/15 |
| Tuyết Báo145 | Kim Tiền báo3 | 31,32,33,39 |
| Tuyết Báo145 | Báo trắng4 | 34,35,36,39 |
| Tuyết Báo145 | Boss9 | 37,38,39 |

Menu cấp thường giữ Hoa Sơn10–20, sửa Tuyết Báo31–39. World vẫn giữ opt.lvl của encounter rõ ràng; map có autoLevel tiếp tục dùng autoLevel. Bãi chung bỏ cấp client khai, chọn bằng RNG máy chủ. NPC đã lưu có cấp không thuộc tập mới được dọn một lần theo stamp; quyền sinh boss chưa hạ được hoàn, không xóa thưởng đang chờ. API nhịp chuẩn hóa cấp khai về cấp nguồn gần nhất cho những mẫu này, dùng cấp thật cho ngân sách máu và bảng rơi; kind3+ vẫn theo producer encounter riêng.

Kiểm gồm RED6aa4bef (Linh Miêu ra10 thay15), map-native-record-levels (World/biên trọng số/client-server parity/normalization/bãi chung/dọn snapshot), map-cap-nguon, quai-chung-cap, quai-chung-he, qc-combat và parser Python3nhóm. chuanhoa.mjs đạt59/59: thực gọi Worker/D1 với Linh Miêu khai1/15/199 đều chuẩn hóa15, máu giả1 bị bỏ; các kiểm tiền/EXP Heo rừng dùng cấp14/19 thực có trong nguồn. Hai fixture mua bán cũ đã đổi sang Sale99/46 và goods/noStack chuẩn hiện tại. Chromium cap-quai-region.mjs dùng World.spawnMob/GameMap/NpcPack thật, nạp nền gọn và8hình quái, nhãn Linh Miêu15/Thác Nhĩ Hán90 đúng; ảnh native-level-2/145-browser.png. Các reviewer JS/Python và kiểm bảo mật không có phát hiện cần sửa trong logic cấp. Đây chưa phải hành trình tài khoản staging hay tuyên bố toàn suite.

Tái tạo: `python -X utf8 tools/giai-ma-map/trich-cap-quai-region.py`, rồi `node tools/giai-ma-map/phat-hanh-cap-quai-region.mjs`. Cả hai hỗ trợ --kiem. Parser test: `python -X utf8 tools/giai-ma-map/test_npc_record_levels.py`; các test Node backend chạy kèm --import ./backend/test/register.mjs. Publisher dừng nếu INI đổi sang autoLevel, đường map lệch hoặc roster thiếu cấp nguồn.

**Phát hiện cần xử lý tiếp:** cùng ELF cho thấy hệ tại byte+57 của record đi vào Add và được ghi vào hệ hiện tại; NpcSeriesAuto có thể ghi đè theo map. Những mô tả/kiểm lịch sử coi mọi quái thường luôn cố định theo Series của template chưa đủ để chứng minh đúng. Đợt cấp này chưa sửa mô hình hệ, sinh thuộc tính/drop theo hệ hay đưa NPC có script mới vào runtime. Cần mở rộng snapshot và đối chiếu đường sinh/hệ/thuộc tính rơi ở cả client, bãi chung và máy chủ trước khi tuyên bố các phần đó khớp nguồn.

### Công bố rương thành thị

Staging **caf75e74-1498-44d9-b01f-2fc964ea539d** từ commit **da898fb**: upload2asset, Worker khởi động7ms. Sau deploy, vat-ban-do.json9551byte, main.js422313byte và roi.json34073byte đều HTTP200 và khớp byte local; /play200, API chưa đăng nhập401. Không có migration hay ghi dữ liệu tài khoản thật. Rollback đợt rương: `npx --yes wrangler rollback a1239fb6-3be9-44c7-8f8b-38880f431e21 --config backend/wrangler.phase-deploy.toml`. Rollback Worker không khôi phục D1.

Đã bổ sung 27 điểm còn thiếu, tổng 32 rương tại map1/11/37/53/78/80/100/162/176 với số lượng 5/5/4/1/5/5/2/2/3. Các rương là object ID1 có script OpenBox trong mục object của region_s, không phải NPC tiền trang. Giữ script/ID/hướng và sourceXY. Chỉ rương Lâm An số2 dịch từ 54041/104922 sang 53936/104816 vì điểm tiếp cận gần nhất cách 111,9 đơn vị logic web, vượt tầm mở70. Các tọa độ khác giữ nguyên. Không sửa bản đồ/lưới vật cản.

Sửa lỗi cũ: HUD chỉ giữ kho mở cạnh rương đầu danh sách; nay kiểm mọi rương trong tầm220. Đây là sửa tương tác client, không đổi lưu kho/tiền/vật phẩm. 32 điểm đều qua kiểm đường nối tới ít nhất một NPC dịch vụ và có điểm tiếp cận trong70; không suy rộng thành kiểm mọi cổng/đường giữa các khu.

Giới hạn quan trọng: Lua nguồn còn gọi SetRevPos. Đợt này giữ giá trị vào nativeRevPos để đối chiếu, **chưa nối thay đổi điểm hồi sinh khi mở rương**. Chức năng mở kho dùng luồng web hiện có. Cần xử lý SetRevPos riêng trước khi tuyên bố rương có đủ hành vi native. Không gán rương vào NPC tiền trang.

Tái tạo theo thứ tự: `python -X utf8 tools/giai-ma-map/trich-ruong-thanh.py`, rồi `node tools/giai-ma-map/phat-hanh-ruong-thanh.mjs`. Cả hai có --kiem chỉ đọc. Bộ trích kiểm header/section/record/script, tọa độ region, ID và bản ghi trùng; snapshot tại docs/CHUAN-HOA/city-storage-region.json. Bộ công bố chạy Lua main để xác nhận đúng một OpenBox và lấy SetRevPos; khi nguồn đổi schema/số lượng thì dừng để rà.

Kiểm: `python -X utf8 tools/giai-ma-map/test_city_storage.py` (3 nhóm lỗi biên và payload); `node backend/test/city-storage.mjs` (32 script/vị trí/đường/tầm mở); `node backend/test/city-storage-ui.mjs` (mỗi điểm giữ kho mở, biên220/221 và map không rương); `node tools/kiem/ruong-thanh.mjs` (Chromium thật,32sprite giải mã/vẽ, zoneNpcs/main/OpenStore/guard thật trong fixture). Ảnh storage-<map>-browser.png lưu cùng phase; đã xem ảnh Lâm An. Đây là kiểm module/giao diện có thay khung cửa sổ tối giản, chưa phải hành trình đăng nhập/gửi-rút vật phẩm trên staging. Các kiểm native-town-prep/native-town-prep-ui và cú pháp main vẫn đạt. Review JS/Python độc lập: đã sửa phát hiện guard rương đầu, không còn phát hiện cần sửa.

Ưu tiên bản đồ chuẩn và đủ NPC dịch vụ hỗ trợ người chơi: di chuyển, mua bán, kho và các dịch vụ có trong nguồn. Bãi luyện tiếp tục bố cục gọn, tập trung đúng cấp/quái/drop. Không tiếp tục mở rộng NPC nhiệm vụ, encounter Tiểu Kỳ Nhi hay Ninh Tướng Quân trong giai đoạn này. Các mục bàn giao cũ về phát triển sâu nhiệm vụ được hoãn theo yêu cầu mới.

Tuyến Vân Nhi–Thái Công Công được kết thúc sớm bằng đoạn kết riêng cho web, do người dùng cho phép. Sau phần giao thư nguồn, tại Vân Nhi ở bước 30/40/50 hoặc Thái Công Công ở bước 30/50, đọc hết lời thoại rồi callback `ketThuc` ghi cờ máy chủ `taskPc.webXiepaiDone=1`. Thái bước 40 vẫn đọc thoại nguồn để sang 50 rồi có thể kết thúc. Cờ này không giả lập hoàn thành các chương native phía sau, không đổi bước 1003 và không phát EXP/tiền/đồ. Sau khi hoàn thành, cả hai NPC chỉ hiện lời chào kết tuyến và không mở nhiệm vụ mới. Phần này là kịch bản web, không phải bản sao Lua server1.

Đã kiểm callback, mở thoại không tự ghi, tranh chấp hai lần hoàn thành, replay, sai bước/sai map, không đổi thưởng và UI giữ NPC/bước khi gọi `ketThuc`. Không triển khai producer combat đã dự kiến trong mục lịch sử bên dưới.

## NPC dịch vụ Chu Tiên Trấn

Đã triển khai staging phiên bản **12aa6d03-ad7e-4f37-90d1-1b8d76983e4f** từ commit **04dd816**, gồm cả đoạn kết web ở **938ce47**. URL: https://vltk-web-staging.khoa-vnd92.workers.dev/play. Sau deploy, npc-them.json (45.289 byte) và cua-hang-nguon.json (42.070 byte) trả 200 và khớp byte local; xác nhận 8 NPC map100, Sale86 có18 hàng và Sale87 có33 hàng. /play trả200; callback ketThuc chưa đăng nhập trả401. Production chưa triển khai.

Rollback staging về bản ngay trước đợt này: `npx --yes wrangler rollback 78685e1d-a9ac-458a-8fcd-b928c3274ea5 --config backend/wrangler.phase-deploy.toml`. Rollback Worker không khôi phục dữ liệu D1, bao gồm cờ kết thúc web đã lưu cho nhân vật.

Đã bổ sung Thợ rèn 387 (Sale 86, 18 mặt hàng), Tạp hóa 215 (Sale 87, 33 mặt hàng) và Dược điếm 203 (Sale 99, 22 mặt hàng). Cả ba lấy vị trí, script và chức năng giao dịch từ dữ liệu region/server1. Tọa độ có thể dịch tới ô đi được gần nhất. Chu Tiên hiện có 8 NPC đã nối gồm 4 Xa phu, 3 NPC dịch vụ và Vân Nhi. Không thêm nhánh nhiệm vụ vào ba NPC dịch vụ này.

Danh mục phía máy chủ và trình duyệt dùng buysell/goods cùng item version004. Mã goods giữ các biến thể hệ, giá mua, chỉ số nền và độ bền; vị trí giao dịch được kiểm phía máy chủ trong bán kính 160. Toàn bộ 73 lượt mua của ba cửa hàng đã kiểm qua API với D1 riêng. Các kiểm cửa hàng cũ Đại Lý/Dương Châu vẫn đạt. Chromium dùng module thật NpcDialog, GameWindows, ItemDB để mở 7 cửa hàng, giải mã đủ 193 ảnh món và kiểm request mua nhanh. Map Chu Tiên tải đủ 8 hình NPC; cả 7 NPC còn lại đều có đường đi từ Vân Nhi, không có lỗi trình duyệt.

Sinh lại theo thứ tự: `node tools/giai-ma-map/phat-hanh-chu-tien.mjs`, rồi `node tools/chuan-hoa/cua-hang-nguon.mjs --sinh`. Kiểm bằng tùy chọn `--kiem` của hai công cụ, `backend/test/chu-tien-services.mjs`, `tools/kiem/chu-tien.mjs` và `tools/kiem/cua-hang-thanh.mjs`. Bộ test backend chạy kèm `node --import ./backend/test/register.mjs`. Có 43 định nghĩa món bổ sung, tham chiếu 27 ảnh icon được lưu cùng phase.

Việc tiếp theo: Lâm An còn lời thoại tạm ở thợ rèn và tiền trang; chưa có đầy đủ NPC mua bán. Đã trích lại 106 NPC có script từ region_s server1 vào `docs/CHUAN-HOA/lam-an-npc-region.json`. Nguồn xác nhận 3 thợ rèn dùng Sale1, 4 dược điếm dùng Sale99,1 và 1 tạp hóa dùng Sale2. Ưu tiên nối các dịch vụ này, kiểm đường đi và giao dịch, rồi rà các thành còn lại. Chỉ những chức năng hiện hữu trong nguồn mới được coi là đã đối chiếu; không suy ra đủ dịch vụ từ số NPC hoặc sự tồn tại của script.

## Bổ sung cửa hàng Lâm An

Staging hiện tại **5bb565d8-58e0-430b-9be2-359d05c9f762**, triển khai ngày14/11/2026 từ **a0836c0** (cửa hàng ở **9e09a04**). Upload3asset; Worker khởi động5ms. Đã kiểm sau deploy: npc-them.json47.443byte, cua-hang-nguon.json44.834byte, full/index.json3.319.047byte đều200vàkhớp byte local. Remote xác nhận16NPC LâmAn với3thợrèn/1tạphóa/4dượcđiếm; Sale1/2đúng16/44hàng. /play200; mua hàng chưa đăng nhập401. Chưa xác minh hành trình tài khoản staging; giao dịch đã kiểm bằng Worker/D1 riêng. Production chưa cập nhật.

Rollback về bản ngay trước: `npx --yes wrangler rollback 12aa6d03-ad7e-4f37-90d1-1b8d76983e4f --config backend/wrangler.phase-deploy.toml`. Worker rollback không khôi phục D1. Không có migration thủ công hoặc sửa dữ liệu tài khoản thật trong đợt này.

Đã nối đủ 8 điểm mua bán trong snapshot nguồn: 3 thợ rèn (Sale1, 16 hàng mỗi nơi), 4 dược điếm (Sale99, 22 hàng mỗi nơi), 1 tạp hóa (Sale2, 44 hàng). Giữ nguyên các NPC hiện có và chức năng sửa áo/nhận áo đã hỗ trợ. Tổng Lâm An hiện16NPC, gồm cả Thái Công Công do publisher riêng quản lý. Bản đồ554tile/14.131objects giữ dữ liệu và hình nguồn.

Thoại thợ rèn/tạp hóa lấy từ Lua. Say10855 của dược điếm được giải qua settings/stringresource.txt, không hiển thị số ID. Nhánh chế tạo Hỗn Nguyên Linh Lộ bị tắt bởi CFG_HONNGUYENLINHLO=0 trong server1; bộ kiểm yêu cầu rà lại chức năng nếu cấu hình này đổi. Không thêm nhiệm vụ mới vào các NPC dịch vụ.

Danh mục hiện9Sale với253lượt mặt hàng, 17 vị trí mua bán trên4map. Tất cả180lượt mua tại8NPC Lâm An đã kiểm qua Worker/D1 tạm: giá/hệ/độ bền, script Sale, tọa độ nguồn, sai map/sai khoảng cách và ưu tiên vị trí máy chủ. Các nhóm cửa hàng cũ, Chu Tiên và các luồng giữ nguyên đều đạt. Chromium mở10cửa hàng đại diện, giải mã275ảnh (Sale99 được kiểm tại2map), đúng mã goods khi mua nhanh. Toàn bộ16hình NPC tải được;15đường đi từ vị trí Thái Công Công tới các NPC còn lại đều tồn tại, không lỗi trình duyệt. Reviewer độc lập không có phát hiện cần sửa.

Sinh lại: chuẩn bị staging map176 bằng dung-lam-an.py và dung-nen-that.py như các phase bản đồ, chạy trich-lam-an-npc.py --city176, trich-npc-lua.py với Python -X utf8, rồi phat-hanh-lam-an.mjs và cua-hang-nguon.mjs --sinh. Nếu khôi phục staging từ bản đồ đã công bố, dùng metadata/jmo c176 trong full/index.json và chép nguyên assets/web/map/full/176 vào staging trước khi trích lại region nguồn. Kiểm publisher và danh mục bằng --kiem; API bằng backend/test/lam-an-services.mjs. Không cần tạo lại định nghĩa món hay icon mới cho Sale1/2 ngoài dữ liệu đang có.

Tiền trang Lâm An còn cần nối riêng. Nguồn dùng global/vn/gamebank_proc.lua để rút và xem Tiền đồng qua GetExtPoint(1), không phải API mở rương. Web chưa có mô hình ExtPoint tương ứng; không gán nhầm Xu hoặc rương cho dịch vụ này. Sau đó tiếp tục rà NPC dịch vụ các thành còn lại và bãi luyện.

Kiểm tái tạo phối hợp thêm bằng `node backend/test/lam-an-publishers.mjs`: publisher Lâm An và publisher NPC giữ lại đều phải chấp nhận cùng dữ liệu đã công bố. Đã sửa publisher Thái Công Công cập nhật tại vị trí bản ghi đang có thay vì tự đẩy NPC xuống cuối danh sách. Đây là sửa tính ổn định của công cụ, không mở rộng nhiệm vụ.

Rà tiếp xác nhận Phượng Tường1, Thành Đô11 và Tương Dương78 đã có bản đồ full (425/416/260tile) nhưng chưa có NPC dịch vụ thường được công bố trong mapnpcs/npc-them. Các NPC thêm hiện tại chủ yếu là sự kiện, dịch vụ đặc biệt và tuyến nhiệm vụ cũ. Ưu tiên trích region_s ba thành này và nối Xa phu/thợ rèn/dược điếm/tạp hóa theo script thật, rồi tiếp tục kiểm cấp/quái/drop bãi luyện. Tránh đánh đồng bản đồ có hình đầy đủ với việc đã đủ chức năng NPC.

## NPC dịch vụ Phượng Tường, Thành Đô và Tương Dương

Đã deploy phiên bản **5b6e1720-0918-4809-9a33-519fb79f8f5a**: 6 asset cập nhật, Worker khởi động 7 ms. Kiểm sau deploy xác nhận HTTP200 và byte giống local cho cua-hang-nguon.json62.669byte, npc-them.json56.772byte, full/index.json3.319.118byte, npc.json1.879.935byte và hai SPR1.868.092/1.078.649byte. Remote có15/11/27NPC ở1/11/78, các Sale mới đúng16/44hàng; map1/78giữ2vùng hoạt động. /play200, mua hàng chưa đăng nhập401. Không ghi dữ liệu tài khoản thật hoặc chạy migration thủ công.

Rollback về bản ngay trước: `npx --yes wrangler rollback 5bb565d8-58e0-430b-9be2-359d05c9f762 --config backend/wrangler.phase-deploy.toml`. Worker rollback không rollback D1.

Đã công bố thêm21NPC dịch vụ nguồn, mỗi thành4Xa phu/1thợ rèn/1tạp hóa/1dược điếm. Các NPC đặc biệt cũ được giữ lại. Tổng NPC công bố tại1/11/78 lần lượt15/11/27. Snapshot region_s có65/212/71NPC trong docs/CHUAN-HOA/three-city-npc-region.json.

| Thành | Thợ rèn | Tạp hóa | Dược điếm | Hàng mỗi cửa hàng |
| --- | --- | --- | --- | --- |
| Phượng Tường1 | Sale19 | Sale20 | Sale99,1 | 16/44/22 |
| Thành Đô11 | Sale13 | Sale14 | Sale99,1 | 16/44/22 |
| Tương Dương78 | Sale10 | Sale11 | Sale99,1 | 16/44/22 |

Thoại thương mại trích từ nhánh thường của Lua; không mở rộng nhánh nhiệm vụ lồng trong các script. Xa phu có những nơi đã đi qua, thành thị đã đi qua và trở lại điểm cũ. Mua bán dùng đúng goods/biến thể hệ/giá/chỉ số nền/độ bền nguồn; vị trí máy chủ được kiểm trước giao dịch. Danh mục chung hiện15Sale/433lượt hàng/26điểm mua bán ở7map. Có33định nghĩa món thêm và23icon được lưu cùng phase.

Đã sửa một lỗi vùng đi được của bản đồ full1/78: vùng ngoài thành lớn hơn khiến GameMap tự loại vùng phố trong thành. Publisher giữ thêm vùng chứa NPC dịch vụ gốc bằng metadata.giu, đồng thời giữ vùng ngoài thành đã đi được trước đó. Không đục đường mới hay sửa lưới vật cản. Bộ kiểm chứng minh7NPC dịch vụ mỗi thành có đường đi với nhau; không dùng bằng chứng này để khẳng định đã kiểm đường qua cổng giữa vùng ngoài và trong thành.

Hai NPC dịch vụ đặc biệt cũ ở Tương Dương thiếu kho hình: Hoàng Bảo Câu2535/hoangbaocau và Bậc Thầy Dị Dung2536/didung. Công cụ bo-sung-npc-dich-vu.mjs lấy loại/tệp/nhịp từ bảng resource Client_VLTK và công bố SPR nguyên byte, không thay hình. Đã đối chiếu96/144khung,8hướng,12/18khung mỗi hướng, nhịp60ms và tọa độ tâm từ header nguồn. Metadata có3động tác đứng; các động tác khác dùng fallback sẵn có của NpcPack. Hai file SPR được version cùng phase.

Kiểm246lượt mua qua Worker/D1 tạm cho9cửa hàng mới đạt, cùng các bộ kiểm cửa hàng cũ. Chromium nạp đủ53hình NPC trên3thành, kiểm21đường đi dịch vụ và mở19khung cửa hàng trên7map, đủ521ảnh hàng (bao gồm các lần lặp Sale99 ở nhiều thành), đúng mã goods mua nhanh, không pageerror. Các kiểm source extraction/walkability/sprite byte parity và generator --kiem đạt. JS/Python review độc lập không có phát hiện cần sửa. Chưa kiểm hành trình tài khoản staging.

Tái tạo nguồn: từ full/index.json chuẩn bị index-entry/jmo cho từng city1/11/78 và chép assets/web/map/full/<id> vào _giai-ma-map/ra/<id>; chạy python -X utf8 tools/giai-ma-map/trich-lam-an-npc.py --city <id>, cung cấp npc-lua.json như publisher chung; chạy node tools/giai-ma-map/phat-hanh-ba-thanh-dich-vu.mjs, node tools/giai-ma-map/bo-sung-npc-dich-vu.mjs --sinh, rồi node tools/chuan-hoa/cua-hang-nguon.mjs --sinh. Có --kiem cho ba công cụ Node. Kiểm đường/hình bằng tools/kiem/ba-thanh-dich-vu.mjs; kiểm cửa hàng bằng tools/kiem/cua-hang-thanh.mjs.

Tiếp tục rà mua bán nguồn tại Biện Kinh37 và Ba Lăng53, vì các điểm cũ còn đi qua danh mục cửa hàng chung. Các tiền trang dùng hệ Tiền đồng cần nối mô hình riêng như đã nêu; sau đó đối chiếu tiếp các bãi luyện còn thiếu. Không tiếp tục phát triển tuyến nhiệm vụ đã kết thúc.

Đã đọc trực tiếp callback yes của các script đang tham chiếu: Biện Kinh có2thợrèn Sale7,1dượcđiếm Sale99,1 và1tạphóa Sale8; Ba Lăng có1thợrèn Sale37,1dượcđiếm Sale99,1 và1tạphóa Sale38. Đây là bằng chứng chức năng của script, chưa thay thế bước trích vị trí NPC server1. Khi bổ sung phải xử lý các NPC đã nằm trong mapnpcs.json để tránh đặt trùng với npc-them.json.

## Chuẩn hóa Biện Kinh, Ba Lăng và Trợ Thủ mua hàng

Đã deploy **d48bdb5a-66c7-44eb-aac1-81ed2be2ae84**, upload5asset, Worker khởi động7ms. Kiểm sau deploy: HTTP200vàbytekhớplocal cho cua-hang-nguon.json71.598byte, npc-them.json70.062byte, npc.json1.880.740byte, SPRTiêuDaoTử466.436byte và main.js422.319byte. Remote có5cửa hàng gắn nguồn ở37 và3ở53, catalogngựa45đủ10món. /play200; actthanh chưa đăng nhập401. Chưa chạy hành trình tài khoản staging, giao dịch được kiểm bằng Worker/D1 tạm; không sửa tài khoản thật hoặc migration thủ công.

Rollback về bản trước: `npx --yes wrangler rollback 5b6e1720-0918-4809-9a33-519fb79f8f5a --config backend/wrangler.phase-deploy.toml`. Worker rollback không khôi phục D1 hoặc các giao dịch đã lưu.

Đã trích lại region_s và xác nhận 68 NPC Biện Kinh, 63 NPC Ba Lăng. Các NPC dịch vụ chọn trong đợt này trùng chính xác tpl/script/x/y với bản ghi đang hiển thị, nên không thêm hoặc di chuyển NPC. Publisher mới chỉ ghi đè hội thoại theo đường dẫn script gốc trong npc-them.json; giữ các nút/nhánh cũ của cửa hàng và thay callback giao dịch bằng Sale đọc trực tiếp từ Lua. Xa phu dùng ba mục di chuyển cơ bản đang hỗ trợ. Tổng NPC hiển thị vẫn 89/79 khi cộng NPC đặc biệt.

| Nơi | NPC giao dịch | Sale nguồn |
| --- | --- | --- |
| Biện Kinh | 2 thợ rèn | 7 |
| Biện Kinh | Dược điếm, tạp hóa, Mã phu | 99,1 / 8 / 45 |
| Ba Lăng | Thợ rèn, dược điếm, tạp hóa | 37 / 99,1 / 38 |

Sửa các sai lệch dữ liệu cũ: thợ rèn Biện Kinh từng mở Sale37, tạp hóa Sale38, dược điếm Sale39 và Mã phu Sale46. Nguồn server1 dùng 7/8/99/45. Mã phu bán 10 ngựa horse:21..30, hệ0, goods406..415. Thuộc tính phần trăm dạng20% trong bảng item được đọc thành số20, không nhầm thành NaN hoặc khoảng ngẫu nhiên. Trang bị chỉ nhận trường ben nếu nguồn có thuộc tính độ bền31; ngựa không có độ bền phải để ben vắng, vì ben0 được hệ chỉ số coi là hỏng. Bộ kiểm cả10ngựa chứng minh chỉ số máy chủ và chỉ số khi cưỡi phía client giữ được tác dụng.

Danh mục hiện20Sale/554lượt hàng/34điểm giao dịch trên9map. Luồng Trợ Thủ act=thanh nhận giá và vật phẩm từ NPC nguồn gần nhân vật, chỉ mua vật tư; trang bị vẫn yêu cầu goodsID qua mua trực tiếp. Vị trí srv được ưu tiên. Mua trực tiếp trong các map đã chuẩn hóa bắt buộc chọn shop, tránh đường mua theo hợp của các cửa hàng cũ. Khi về thành, client mua thuốc ở dược điếm rồi đi tới NPC bán townportal:1 để mua Thổ Địa Phù trước khi cất đồ/nghỉ. Tắt mua phù thì nghỉ sau dược điếm. Callback cũ không được đổi luồng chuẩn bị của nhân vật hoặc world mới.

Kiểm181lượt mua qua Worker/D1 riêng tại8NPC giao dịch, gồm ngựa; giữ nguyên vị trí và không trùng NPC. Kiểm Trợ Thủ tại9dược điếm, giá/noStack, sai NPC, sai vị trí máy chủ, mua phù ở tạp hóa và tranh chấp ghi dữ liệu. UI helper thực chạy qua VM kiểm dược điếm→đi tạp hóa→mua phù, nhánh tắt phù và callback cũ. Chromium mở27cửa hàng/702ảnh hàng, đúng mã goods; hai map có13đường đi tới NPC dịch vụ và đủ168hình NPC. Không phải hành trình đăng nhập staging; cần kiểm tiếp bằng tài khoản thử sau phát hành.

Đã bổ sung hình gốc Tiêu Dao Tử ở Ba Lăng: type tieudaotusocap,80khung,nhịp60ms,tâmheader. SPR gốc thiếu số hướng (header0); bảng resource nguồn khai8hướng nên metadata dùng8 và10khung/hướng. Không sửa byte ảnh. Công cụ bo-sung-npc-dich-vu.mjs và bộ kiểm sprite xác minh ba NPC đã bổ sung. Các bộ kiểm cửa hàng cũ, Sơ nhập giữ nguyên, và review JS/Python/kiểm giao dịch độc lập đều đạt sau khi sửa lỗi ben0 của ngựa.

Tái tạo: trich-lam-an-npc.py đã hỗ trợ --city37/53; tạo metadata staging từ full/index.json rồi trích region_s. Chạy node tools/giai-ma-map/phat-hanh-bien-kinh-ba-lang.mjs, node tools/giai-ma-map/bo-sung-npc-dich-vu.mjs --sinh, node tools/chuan-hoa/cua-hang-nguon.mjs --sinh. Cả ba có --kiem. Các test chính là legacy-city-services, native-town-prep, native-town-prep-ui, shop-horse-stats và city-service-sprites. Snapshot: docs/CHUAN-HOA/bien-kinh-ba-lang-npc-region.json. Chưa xác nhận toàn bộ chức năng khác của từng NPC; các tiền trang và dịch vụ nâng cao còn phải rà riêng.

Nhánh phase/server1-map-npc-drop. Hai thành Đại Lý 162 và Dương Châu 80 dùng bản đồ và NPC lấy từ dữ liệu gốc. Bãi luyện vẫn dùng bố cục gọn của web. Những map có cấp quái tự động cố định lấy cấp theo server1. Các profile chưa xác minh giữ cấu hình web. Chi tiết đối chiếu và danh sách kiểm tra từng phase nằm trong MAP-SERVER1-IMPLEMENTATION.md.

## Kiểm tra trong game

- Đại Lý. Kiểm tra Xa phu, Võ Lâm Truyền Nhân, Mạc Sầu nhận thư, thợ rèn, tạp hóa và dược điếm.
- Dương Châu. Kiểm tra Xa phu, Võ Lâm Truyền Nhân, thợ rèn, tạp hóa, dược điếm và lời thoại tiền trang. Script tiền trang có lời chào và mục kết thúc. Rương và đổi tiền chưa được gán cho NPC này.
- Dược điếm. Hai thành dùng Sale 99. Nhánh Xạ hương chỉ hiện tại Dương Châu khi task 10 là 10250 và chưa có vật phẩm 142. Mua tốn 500 lượng. Thuốc giải độc giảm lượng độc hiện tại.
- Cửa hàng. Kiểm tra Sale 4/5 ở Dương Châu và 16/17 ở Đại Lý. Món trùng tên có thể khác hệ theo mã hàng. Giá mua 1 và giá bán lại 3000 của thuốc đặc biệt đã được tái hiện trong engine server1.
- Bãi luyện. Đối chiếu cấp hiển thị, điều kiện vào bãi, hệ quái và bảng rơi với hồ sơ nguồn.

## Dựng lại và triển khai

README-CHECKPOINT.md ghi lệnh sinh bản đồ, công cụ công bố và kiểm tra. Chạy cả hai publisher với --kiem rồi kiểm catalog cửa hàng với --kiem. Chạy các test backend bằng node --import ./backend/test/register.mjs backend/test/<tên>.mjs. Dùng tools/kiem/cua-hang-thanh.mjs, tools/kiem/duoc-diem.mjs và hai công cụ kiểm map để kiểm trên Chromium.

Checkout cần tài nguyên nền từ bản web đầy đủ. Chép bổ sung các tệp còn thiếu trong assets và giữ các tệp đã có trên nhánh. Không dùng thư mục làm việc đang sửa dở để deploy trực tiếp. Cấu hình staging trỏ D1/R2/Worker riêng. Kiểm tên Worker, tài nguyên và binding trước khi chạy Wrangler. Tắt TEST_MODE và cổng QA trên bản phát hành. Không chạy migration từ cấu hình production khi kiểm staging.

Production kiểm tra lần cuối đang chạy bản baf4b1f9-728e-49c0-98b1-558b3e4850ff, triển khai ngày 14/11/2026 với thông điệp Restore game entry from committed audit checkout. Muốn đưa phase lên production cần đối chiếu và tích hợp các thay đổi chiến đấu của bản đang phục vụ trước khi thay Worker. Ghi phiên bản đang chạy bằng wrangler deployments status, chạy deploy --dry-run, sau đó mới deploy. Kiểm URL /play, catalog cửa hàng, dữ liệu NPC và ô bản đồ. Xác minh luồng đăng nhập và đổi map bằng tài khoản thử trên môi trường tương ứng. Nếu có lỗi phát hành, dùng wrangler rollback <version-id> trên đúng cấu hình Worker. Rollback Worker không hoàn tác dữ liệu D1.

## Các phần còn mở

Chu Tiên Trấn, Vân Nhi, các bước chiến đấu Mạc Sầu và Ninh Tướng Quân, thưởng tổ đội và kinh nghiệm chiêu 120, các NPC chưa nối, một số chức năng vật phẩm, thuế thành và nhánh rơi đặc biệt. Bản phase này chưa đạt toàn bộ mục tiêu.

## Kết quả phát hành phase

Ngày bàn giao 14/11/2026, múi giờ Asia/Bangkok.

- Mã nguồn phase được commit đến ed5a7c5. Tài liệu bàn giao được bổ sung bằng commit kế tiếp.
- Worker staging vltk-web-staging đã nhận phiên bản fe60c58a-94a3-4337-b953-4ae98b0bf830.
- URL https://vltk-web-staging.khoa-vnd92.workers.dev/play.
- D1 staging vltk-web-staging có ID cd2055f2-e56a-44ef-b6d4-a8a48ff16a36. R2 staging dùng vltk-media-staging.
- Wrangler báo upload thành công 2150 tài nguyên thay đổi. Tổng tài nguyên asset đã có trên đám mây là 24873.
- Kiểm tra HTTP /play đạt 200. Dữ liệu NPC, catalog cửa hàng, main.js và minimap hai thành trả 200, nội dung byte trùng bản local.
- Production được kiểm tra bằng deployments status. Bản phase hiện được phát hành ở staging. Cần tích hợp bản production đang chạy trước bước rollout production.
- Cấu hình tái deploy staging được lưu tại backend/wrangler.phase-deploy.toml. Chạy npx wrangler deploy --config backend/wrangler.phase-deploy.toml.
- Để quay về phiên bản staging trước đó, lấy ID từ npx wrangler deployments list --config backend/wrangler.phase-deploy.toml rồi chạy npx wrangler rollback VERSION --config backend/wrangler.phase-deploy.toml. Ghi lại phiên bản và kiểm HTTP sau rollback.

## Bản đồ và dữ liệu

| Hạng mục | Đại Lý | Dương Châu |
| --- | --- | --- |
| Map ID | 162 | 80 |
| NPC nguồn có script được trích | 75 | 79 |
| NPC đã nối trên phase | 8 | 9 |
| Tile nền | 231 | 208 |
| Đối tượng cảnh | 4574 | 4543 |
| Mã cửa hàng | 16,17,99 | 4,5,99 |

NPC đã nối gồm Xa phu, Võ Lâm Truyền Nhân, thợ rèn, tạp hóa và dược điếm. Đại Lý có Mạc Sầu giao thư task1001. Dương Châu có tiền trang tpl227 với chuỗi Talk sang Say đúng script. NPC khác trong snapshots vẫn cần triển khai chức năng.

Map nguồn có một frame RegionTileDefault.spr thiếu trong client. Bộ dựng dùng nền mặc định cho frame đó. NPC được điều chỉnh sang ô đi được gần nguồn khi cần. Độ chính xác vị trí phù hợp yêu cầu web.

## Thành phần mã nguồn cần đọc

| Tệp hoặc thư mục | Trách nhiệm |
| --- | --- |
| tools/giai-ma-map/phat-hanh-dai-ly.mjs | Chọn NPC và hội thoại Đại Lý |
| tools/giai-ma-map/phat-hanh-duong-chau.mjs | Chọn NPC và hội thoại Dương Châu |
| tools/giai-ma-map/thanh-publisher.mjs | Kiểm nguồn, ảnh, tọa độ và công bố |
| tools/chuan-hoa/cua-hang-nguon.mjs | Sinh stock, định nghĩa hàng và vị trí kiểm giao dịch |
| backend/src/gia-mua-nguon.js | Kiểm đúng shop, goods ID, vị trí và cấp món |
| backend/src/api/duocdiem.js | Nhánh Xạ hương |
| backend/src/api/longkhi.js | Giao thư Phó Nam Băng và Mạc Sầu |
| backend/src/drink.js | Xác nhận trừ thuốc và chống replay |
| src/game/world.js | Sinh quái và mô phỏng thuốc giải độc |
| docs/CHUAN-HOA | Corpus và bằng chứng engine native |

## Kiểm thử và giới hạn xác nhận

Các nhóm kiểm tập trung bao phủ cấp và hệ quái, dữ liệu drop, các nhánh Sơ nhập, nhập phái, thư, NPC thành, mua bán và thuốc. Kết quả từng phase được ghi trong MAP-SERVER1-IMPLEMENTATION.md.

Chromium đã chạy các module thật GameMap, ItemDB, NpcDialog và GameWindows. Bộ kiểm cửa hàng kiểm 120 ảnh qua tất cả trang, mã hàng biến thể và request mua. Bộ kiểm map xác nhận tải hình NPC và đường đi. Việc đăng nhập tài khoản staging, chơi liên tục và toàn bộ nhiệm vụ cuối tuyến cần kiểm tiếp. Các luồng API được kiểm với D1 tạm riêng. Toàn bộ suite chung còn phụ thuộc fixture của workspace audit.

## Thứ tự tiếp quản

1. Mở URL staging và xác minh đăng nhập, tạo nhân vật, đi tới hai thành bằng tài khoản thử.
2. Kiểm Xa phu, nhiệm vụ áo Sơ nhập và giao thư Mạc Sầu. Kiểm số tiền, ô túi, hệ và độ bền hàng mua.
3. Đối chiếu bản production hiện hành với commit phase trước rollout. Workspace audit còn sửa nhip.js, nv.js, npc-luck.js và main.js.
4. Triển khai phần encounter Ninh Tướng Quân theo catalog long-khi-quai.json, xác minh kill receipt, thưởng tổ đội và chiêu120.
5. Tiếp tục Chu Tiên Trấn, Vân Nhi và các NPC còn trong snapshot.
6. Đối chiếu từng map luyện chưa có autoLevel native và các nhánh drop đặc biệt.

## Bổ sung phát hành Chu Tiên Trấn và tuyến Vân Nhi

Staging được cập nhật ngày 14/11/2026 sang phiên bản 09656002-7ebe-411f-90e1-299dce994515. Mã nguồn gameplay thuộc commit d165c54, gồm map100 ở commit91a6ef7 và dữ liệu thoạiVânNhi178d5e5.

Chu Tiên Trấn có5NPC đã nối, gồmVânNhi352 và4XaPhu. Native45NPCscript đã được trích để tiếp tục bổ sung. Mapc100 có225tile và3735objects. LâmAn thêmTháiCôngCông714, sourceXY52096/102688.

Luồng cần kiểm khi tiếp quản gồm task1003=10 gặpVânNhi ởChuTiên, đọc hết10câunam hoặc8câunữ rồi1003->20 vàxóamộtthư506. TớiTháiCôngCông ởLâmAn,đọchết8câu rồi->30. TháiCôngCông cũngnhận trực tiếpstage10theoscriptnguồn. Stage40đọchết3câu thì->50vàhiệntinnhậncao, nguồnchỉghitiếnđộ. CombatTiểuKỳNhi30->40vàVânNhistage50cònđangtriểnkhai.

Đãkiểm HTTP200vàbytekhớplocal cho /assets/data/npc-them.json, /assets/web/map/full/index.json, /assets/web/map/full/100/mini.webp, /src/game/main.js, /src/game/net.js. /playtrả200, /api/van-nhi khichưađăngnhậptrả401. UIhelperthật đượcchạyquaVM bằngtools/kiem/van-nhi-ui.mjs, xácnhậnNPC/buocđúngvàbỏcallback/responsekhiđổinhânvật. APItestsD1tạm vàbrowserrenderfixturesghiởMAP-SERVER1-IMPLEMENTATION.md. Hànhtrìnhtàikhoảnstagingthựctếvẫncầnkiểmtiếp.

Rollbackstagingvềphasehai thànhtrước dùngfe60c58a-94a3-4337-b953-4ae98b0bf830 trênbackend/wrangler.phase-deploy.toml. RollbackWorkerkhôngkhôiphụcD1. Productiontiếptụcđượcquảnlýriêng trongbướcrollout đãnêu.

## Biên nhận hạ Tiểu Kỳ Nhi — nền tảng máy chủ

Catalog `backend/src/tieu-ky-nhi.json` đối chiếu autoexec và Lua OnDeath: mẫu 722, map 90, cấp 30, 5.000 máu, EXP 0 và không có bảng rơi thường. Callback nguồn chỉ đổi task 1003 từ 30 sang 40 và hiện tin nhận Túc Kim Phật Tượng; không tạo vật phẩm trong túi.

`backend/src/quest-room-reward.js` bổ sung loại biên nhận nội bộ `tieuKyNhi` có EXP bằng 0, map cố định và bước nhiệm vụ lấy từ catalog. Hàng đợi bắt buộc user ID, slot và character ID hợp lệ, không nhận metadata tùy chỉnh, không gộp các lần hạ. Publisher D1 và claim dùng chung giao dịch với phiên bản nhân vật; replay giữ nguyên ID biên nhận. Nhân vật bị thay thế sẽ đưa biên nhận vào quarantine. Bước nhiệm vụ không còn là 30 thì tiêu thụ biên nhận mà không đổi bước và không hiện tin thưởng.

Kiểm bằng `node --import ./backend/test/register.mjs backend/test/tieu-ky-nhi-receipt.mjs`: zero EXP, bước đúng/sai, replay sau D1 commit, tranh chấp phiên bản và rollback, nhân vật thay thế, lưu bền và cold restart, đặt/xóa alarm retry, thưởng EXP thường. Các nhóm qc-authority, qc-permission, qc-combat, quai-chung-migrate, quaicung và van-nhi-api cũng đạt.

Đây là phần nền tảng: **chưa có producer từ trận đánh, chưa sinh Tiểu Kỳ Nhi trong bản đồ chơi**. Producer tiếp theo phải xác nhận cái chết phía máy chủ và chốt danh sách thành viên đủ task 30 tại thời điểm hạ; không dùng client kill để phát biên nhận. Native không có điều kiện task của người kết liễu để chặn thành viên khác đủ bước. Phải nối kết quả claim ra nhịp và thông báo trình duyệt trước khi coi tuyến 30 → 40 chơi được.

Staging hiện tại: **78685e1d-a9ac-458a-8fcd-b928c3274ea5**, triển khai từ commit **bfe91c3**, ngày 14/11/2026. Lệnh: `npx --yes wrangler deploy --config backend/wrangler.phase-deploy.toml --message 'Persist native Tieu Ky Nhi zero-EXP quest receipts'`. Không có asset thay đổi; Worker tải 2680,08 KiB và khởi động 10 ms. Xác minh trực tiếp `/play` 200, `/assets/data/npc-them.json` 200 (43.838 byte), `/assets/web/map/full/100/mini.webp` 200 (68.176 byte), POST `/api/van-nhi` chưa đăng nhập trả 401. Các xác minh này không thay thế hành trình chơi bằng tài khoản staging.

Rollback về bản trước bằng `npx --yes wrangler rollback 09656002-7ebe-411f-90e1-299dce994515 --config backend/wrangler.phase-deploy.toml`. Rollback Worker không rollback D1. Bản này dùng bảng room_rewards hiện có, không chạy thay đổi dữ liệu nhân vật hoặc migration thủ công. Production chưa được triển khai trong bước này.
