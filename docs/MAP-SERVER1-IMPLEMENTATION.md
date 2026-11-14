# Hoàn thiện thành thị và luyện công theo server1

## Tinh anh nguồn ở bãi chung

Commitf60db04, staging5506e256-e7d7-489b-96cd-9b71f6d7a88d.45policy nguồn với AutoGoldenNpc/GoldenType, quay máy chủ theo Random(1000000)<rate; bãi319đang mở0,2%,type15,16lượt bảngHoàngKim.8slot lưu bền ngăn client xóa/sinh để quay lặp; load/migration/handoff/queuefull không reset, chỉ chết server nhận mới clear. Clientta/dacBiet và cap gồmta; bỏ50killclientproducer.68script hiện có và browserfullgame golden spawn75/hệ0/HP360000->death->loot->pickup đạt,0pageerror; normal145đạt. HANDOFF-QC-NATIVE-ELITES.md ghi giới hạnHP/EXP/AIweb, nguồn moneyExp1178/GoldExp14e4 và quy tắc rollback tương thích. Goal tổng tiếp tục.

## Hướng dẫn cấp map và thưởng bãi chung

Commitded648f, staging2101ef80-58c3-4234-b521-81d6eb891f29. Bảng Help đã dùng trainingMapGuide với cùng authority autoLevel/sourceLevelRange của Xa phu:38bãi trực tiếp không lặp, bổ sung12map trước bị bỏ; danh mục46dòng/26map cũ bị thay. Publisher sinh/kiểm đã phục hồi. Không còn nhãn hứa cộng phẳng EXP/ngân lượng ở QC khi Worker không áp hệ số đó.64script có thật và browser fullgame desktop/mobile firstopen+travel140cấp15 đạt,0pageerror. HANDOFF-TRAINING-GUIDE.md ghi source audit, retry/rollback liên quan phase trước và phần goal còn mở.

## Đồ rơi bãi chung theo actor máy chủ

Commitc28ae99, staging74a84df7-ce50-4594-94cc-de4ea945da5f. Đã tạo source loot từ level/hệ quái thật của QC, dùng outbox riêng từng lần chết và receipt/ground giao dịch nguyên tử; không đưa hệ client private làm authority. Một người nhận loot, EXP góp sát thương giữ công thức web; giới hạn và khác biệt party/distance ghi trong HANDOFF-QC-NATIVE-LOOT.md.62script có thật đạt,46file lịch sử thiếu; fullgame ground/name/lines/pickup đúng,0pageerror. Goal tổng còn tiếp tục.

## Điểm hồi sinh rương thành

Đã nối OpenBox/SetRevPos nguồn cho32rương ở9thành/thôn: API đứng gần bằng vị trí nhịp máy chủ, map/ID được bảo vệ, hồi sinh chọn đúng điểm đã lưu. Giữ kho chiến trường riêng và không đổi thành hướng dẫn NPC.59script backend hiện có và Chromium32mở/9chết–OK–hồi sinh đạt; không pageerror, sai lệch điểm kỳ vọng0. Commit9d5933a, staginge381c23c-044e-4d65-adee-b38584b387a2. Giới hạn map phái, vòng đời login và chính sách Thổ Địa Phù/auto ghi rõ trong HANDOFF-CITY-REVIVAL.md; goal tổng tiếp tục với hệ/droprate gắn quái máy chủ.

## Dã Tẩu và NPC có chức năng

Đã nối menu Dã Tẩu53/37 với API cloud, lưu/khôi phục nhiệm vụ, nhận/giao/hủy nhóm1 bằng đúng món và hệ nguồn; chặn thưởng thiếu vật và giao dịch lỗi. Ẩn106điểm NPC chưa có chức năng, giữ179trên14map, không xóa dữ liệu nguồn hay mở rộng nhiệm vụ cốt truyện. Fullgame menu/persist/reload và Ba Lăng combat đạt;57script backend đang có đạt,runner còn thiếu46file/baseline lịch sử. Commit d9fcd33, staging f0e8c5d0-5a55-4dce-8ccc-88c8f459e57e. Xem HANDOFF-DA-TAU-NPC-FUNCTIONS.md cho giới hạn nhóm nhiệm vụ và cách khôi phục giữ backend an toàn.

## Boss Lua cấp95 và hồi quy Ba Lăng

Năm prototype sinh boss19/224/225/226/227 giữ95/hệ riêng qua client, bãi chung và chuẩn hóa HP máy chủ; không bị autoLevel bãi thường thay đổi. Chưa xác minh lịch gọi Lua đang hoạt động, giữ cadence web; Kim Miêu140 vẫn chưa có producer nguồn. Ba Lăng53 đã có782điểm thú nguồn, chặn cấp/sát thươngNaN. Fullgame kiểm Hươu đốm chết, người chết và clickOK hồi sinh; chuanhoa60đạt. Commit73e7e82, staging8e301101-7e15-4ea9-a713-c62f5f402175. Bộ tổng thiếu nhiều filetest/baseline, không coi toàn repo xanh; chi tiết trong handoff.

## Hệ quái theo điểm đặt và cấu hình map

Trích25.448record ở38bãi bằng đường INI server1, công bố128profile cấp/hệ ghép. World/bãi chung áp record rồi autoLevel/NpcSeriesAuto, ví dụ Tuyết Báo Mộc20/Thủy80. API nhịp từ chối cặp sai cho quái thường/tinh anh. Bãi chung dọn trạng thái sai theo hash mà giữ pendinggrants. Sáu boss không có staticrecord và alias3360 vẫn để riêng, không tự suy đoán. Phần gán hệ cho món rơi còn phải nối với quái có danh tính máy chủ, hiện chưa sửa. 60kiểm Worker/D1,128profile,258cấu hình bãi chung và Chromium16hình trên4map đạt. Chi tiết nguồn/rebuild/giới hạn trong HANDOFF-SERVER1-MAP.md.

## Cấp từ region_s cho map2/145

Đối chiếu ELF xác nhận uint16 cấp tạiNPCrecord+48; khi map không bật NpcAutoLevel, phải giữ cấp từng điểm đặt. Bổ sung snapshot/bộ trích và bộ công bố cấp cho roster hiện có ở Hoa Sơn2/Tuyết Báo145. World và bãi chung chọn theo số điểm từng cấp, Linh Miêu15 cố định, Thác Nhĩ Hán90; API dùng cấp nguồn cho HP/drop và chuẩn hóa cấp tự khai. Khoảng menu thường Hoa Sơn10–20, Tuyết Báo31–39. Không đổi hình học/số quái hay thêm nhiệm vụ. chuanhoa59/59, kiểm cấp/HP/bãi chung/migration/biên trọng số và Chromium8hình đạt. Chi tiết nguồn/tái tạo/giới hạn ở HANDOFF-SERVER1-MAP.md.

Cùng bằng chứng chỉ ra giả định hệ cố định theo template trong các phase cũ cần sửa: engine nhận hệ từ record hoặc NpcSeriesAuto. Phần hệ và hệ của đồ rơi còn mở, không dùng các test cũ làm bằng chứng hoàn tất phần này.

## Dịch vụ bổ sung ngày 14/11/2026

Mã phu: 7 điểm mới tại Phượng Tường, Thành Đô, Tương Dương, Dương Châu, Đại Lý và Lâm An; cùng Biện Kinh có sẵn thành8điểm/7Sale43–49. Kiểm80lượt mua,70lựa chọn chỉ số ngựa,34cửa hàng/772ảnh trên Chromium. Commit a475470, staging a1239fb6-3be9-44c7-8f8b-38880f431e21 trước đợt rương. Không mở thêm nhiệm vụ.

Rương: bổ sung27điểm, tổng32ở9map1/11/37/53/78/80/100/162/176. Trích trực tiếp mục object region_s từ maps.pak, chạy Lua xác nhận OpenBox, giữ sourceXY/nativeRevPos. Chỉ dời một rương Lâm An quá xa tầm tiếp cận. Sửa HUD giữ kho mở gần mọi rương thay vì chỉ rương đầu. Kiểm32script/đường/tầm mở,32vị trí giữ kho,biên220/221và32hình/mởkho trên Chromium. Chưa nối hiệu ứng SetRevPos khi mở rương; chưa xác minh gửi/rút trên tài khoản staging. Chi tiết tái tạo, giới hạn và rollback ở HANDOFF-SERVER1-MAP.md.

## Điều chỉnh phạm vi ưu tiên 14/11/2026

Người dùng yêu cầu ưu tiên đủ NPC chức năng hỗ trợ người chơi và bản đồ chuẩn; không tập trung phát triển NPC nhiệm vụ. Hoàn tất tuyến đang làm bằng kịch bản kết thúc sớm được cho phép, rồi dừng phát triển sâu nhiệm vụ. Tuyến Vân Nhi–Thái Công Công có đoạn kết web riêng sau phần giao thư: callback CAS ghi `taskPc.webXiepaiDone=1`, giữ bước nguồn và không phát thưởng mới. Cả hai NPC dừng tại lời thoại kết thúc. Test RED ở 199a872; API và UI helper kiểm callback, replay, sai bước/map, không mở nhánh sau đều đạt; reviewer không có phát hiện cần sửa. Các mục lịch sử về dự kiến triển khai encounter và chương nhiệm vụ tiếp theo được hoãn theo ưu tiên mới.

Đã chuyển sang NPC dịch vụ Chu Tiên: Thợ rèn 387, Tạp hóa 215, Dược điếm 203. Sale nguồn 86/87/99, số hàng 18/33/22. RED 9303f4e; GREEN kiểm 73 lần mua đúng giá/hệ/độ bền/đúng vị trí và script Sale nguyên Lua. Danh mục mở rộng thành 193 hàng qua 7 Sale, có 43 định nghĩa món mới; đã lưu 27 icon tham chiếu. Browser dùng module thật mở 7 cửa hàng, đủ 193 ảnh và request mua; kiểm map8NPC có hình, các đường đi [18,12,16,14,9,15,2], 4 tile quanh khung hình, 3735 objects, không pageerror. Kiểm publisher và generator --kiem đạt, reviewer không có phát hiện cần sửa. Không mở rộng nhánh nhiệm vụ của các NPC mới.

Phát hành staging từ 04dd816: version12aa6d03-ad7e-4f37-90d1-1b8d76983e4f, upload2asset. Dữ liệu NPC/cửa hàng remote khớp byte local, map100có8NPC và stock86/87đúng18/33hàng; /play200, ketThuc unauth401. Handoff có version/rollback và giới hạn kiểm. Đã trích lại106NPCregionLâmAn để tiếp tục ưu tiên dịch vụ: 3thợrènSale1,4dượcđiếmSale99,1và1tạphóaSale2. Goal tiếp tục theo ưu tiên mới, chưa cập nhật production.

Tiếp nối NPC dịch vụ Lâm An: RED16640f2; thêm Sale1/2 vào danh mục nguồn,8vịtrí kiểm giao dịch và5NPC mới;3thợrèn cũ có nút giao dịch thật. Lời thuốcID10855 lấy đúng stringresource; cấu hình refine nguồn0. Kiểm180lượt mua trên8NPC, source Sale/tọađộ/giá/hệ/độbền và vịtrí srv;8nhóm regression đạt. Browser16sprites/15paths,10cửa hàng/275ảnh/mãgoodsđúng; publisher/danhmục --kiem đạt. Đã xác minh Sale1/2 không bị trùng với hành vi Sale khác trong npcdialog và npc-them hiện có. Không sửa nhiệm vụ. Tiền trang nguồn VN dùng ExtPoint, cần nối riêng và không được tự đồng nhất với Xu/rương.

REDaa31f1e tái hiện hai publisher Lâm An/Thái từ chối cùng output vì thứ tự bản ghi. Thay kiểu cập nhật NPC giữ lại thành cập nhật tại chỗ; kiểm lam-an-publishers chạy hai CLI --kiem đạt. Review độc lập không phát hiện cần sửa; không đổi gameplay.

Phát hành a0836c0 lên staging5bb565d8-58e0-430b-9be2-359d05c9f762:3asset,khởi động5ms. HTTP200vàbyteparity3JSON; remote16NPC LâmAn/3smith/1general/4pharmacy,Sale1/2đủ16/44hàng,/play200,muaunauth401. Handoff ghi rollback12aa6d03 và giới hạn kiểm. Rà thêm3thành1/11/78:fullmapđãcó425/416/260tile, chưa công bố NPC dịch vụ thường; ưu tiên bước tiếp theo là nguồnregion/chức năng hỗ trợ thay vì mở nhiệm vụ. Goal vẫn active, production chưa cập nhật.

## Bổ sung dịch vụ ba thành1/11/78

Đã trích sourceNPC65/212/71record; Pythonchoicessupport3city và test source đúng nhóm dịch vụ. REDacb2bab→GREENa30ee2a, Python review đạt. RED1ac9d5e→thêm21NPCdịch vụ và6Sale10/11/13/14/19/20 cùng99 dùng chung; 246lượt mua API/biến thể/giá/độbền/siteguardsđạt. Tổng433hàng/15Sale/26site/7map, giữNPCđặc biệt cũ. RED595e98a xác nhậnGameMap loại phố1/78; metadata.giu giữ cả phố và vùng ngoài cũ,7đườngdịchvụ/cityđạt, không sửaobs.

REDeeffdcc phát hiện2typeNPCdịchvụ cũ thiếuhình. Thêmgenbo-sung-npc-dich-vu lấybảngresourcevà2SPRnguyênbyte từClient_VLTK, khung96/144,hướng8,nhịp60ms,anchortâmheader. Browserđủ53sprite/21paths,19cửahàng521ảnh,goodsquickđúng;9nhómbackendregressionđạt,3publisher/catalog/sprite--kiemđạt. ReviewerJS/Pythonkhôngcópháthiệncầnsửa. HandoffgiảithíchgiớihạncổngthànhvàcácNPCdịchvụcònlại,khôngmởnhiệmvụ.

bb5d9b6 đã deploy staging **5b6e1720-0918-4809-9a33-519fb79f8f5a**, 6 asset, Worker7ms. Xác nhận6tệp remoteHTTP200vàbyteparity,15/11/27NPCcủa3thành,stock16/44và2vùngmap1/78; /play200/muaunauth401. Handoff ghi latest/rollback/giới hạn xác minh. Rà bước tiếp theo: source callbacks BiệnKinh7/8/99 vàBaLăng37/38/99 đã xác nhận, cần trích vị trí và tránh trùngNPCbase. Goal vẫn active, production chưa cập nhật.

## Biện Kinh, Ba Lăng và chuẩn bị vật tư đúng NPC

Nguồn region_s37/53 có68/63NPC,13NPCdịch vụ chọn khớp vị trí hiện có, không thêm trùng. Source extractor GREEN598f995 sau RED9c2b894. RED54f81b0 tái hiện thiếu7/8/37/38 và TrợThủ bị409 ởnativepharmacy; thêm publisher ghi đèscriptgốc, đúngSale vàsite nguồn. Mã phu nguồn45 khácclientcũ46; bổ sung10ngựahệ0. Parserattr%đọc số nguyên, không tạoNaN. RED238c2f1bắtngựabịgánben0vàmấtchỉsố; fixchỉgánbenkhinguồncóattr31, test10ngựa server/clientđạt.

TrợThủ dùnggiá/stock NPCvậttưgầnmình ở9map; mua taybắtbuộcshopID. REDfc85e6b thực thiUIcũbắtmuaTPtạipharmacy; clienttáchbướctạphóatrướccấtđồ/nghỉvàguardactor/world/workflow. Native-town-prep/UI gồm vịtrí,wrongstore,khôngmuatrangbị,noStack,TP,cạnhtranh,tắtphù/staleresponse đềuđạt. Tổng20Sale/554hàng/34site. 181mualượt mới,12nhómregressionđạt. Browser27cửahàng/702ảnh,89+79spritesvà13pathsđạt. ThêmSPRnguyênbyteTiêuDaoTử80frame,dirs8từresourcevìheader0. ReviewđộclậpJS/Python/giaodịchđạt,sửaP2ben0trướcpháthành. Handoffghiđủnguồn/lệnh/giớihạn,khôngmởnhiệmvụ.

763f0f4 được deploy staging **d48bdb5a-66c7-44eb-aac1-81ed2be2ae84**,5asset,7mskhởi động. HTTP200vàbyteparity5tệp gồm main.js/JSON/SPR,5+3nativevendordialogsở37/53,10ngựaSale45;/play200,actthanhunauth401. Handoffđãghi latest/rollback vàgiớihạnkiểm. Khôngcậpnhậtproduction,goalvẫnactivevớiphạmviNPCdịchvụ/bảnđồ/lvl/drop banđầu.

Nguồn chuẩn: `server clone/server1`. Client triển khai: `WEB VERSION`.

## Đối chiếu thực tế ngày 13/11/2026

Đã chạy lại các công cụ đối chiếu hiện có, không sửa server1:

- `node tools/chuan-hoa/npc.mjs --kiem`: 143 NPC trên bản đồ, 143 có script; 99,3% script tồn tại trong server1. 86 script thoại tồn tại nhưng chỉ 22,6% trong 456 dòng được tìm thấy theo phép so văn bản. Đây là cảnh báo cần đọc từng script, không phải bằng chứng 77,4% chức năng sai.
- `node tools/chuan-hoa/quai.mjs --kiem`: 339 mẫu, 4.388.068 phép so; 78 mẫu thuộc bãi luyện khớp thuộc tính trong phạm vi công cụ. 11 mẫu có sai lệch ngoài phạm vi bãi; không có thành sinh quái, không có bãi thiếu danh sách quái. Kết quả này không chứng minh đúng vị trí spawn, cấp từng actor hoặc kinh nghiệm runtime.
- `node tools/chuan-hoa/roi.mjs --kiem`: 42 bãi, 506 dòng xác suất món khớp công thức của công cụ; 5 sai lệch lượt Treasure. Công cụ và backend đều chưa đủ chứng minh tương đương engine: backend tung độc lập từng món, có nhân mult và hệ số 20 cho tinh anh.
- `node tools/chuan-hoa/cua-hang.mjs`: chỉ sinh 2 cửa hàng tại Biện Kinh. Cần kiểm liên kết thành khác, phép đổi tọa độ và handler NPC trước khi mở rộng.

Báo cáo chi tiết được cập nhật tại `docs/CHUAN-HOA/chi-tiet-{npc,quai,roi}.md`.

## Các điểm phải giải quyết tiếp

1. Đối chiếu nguồn NPC: mapnpcs.json hiện khai nguồn máy chủ jxser_8.1_vinh, khác server clone/server1. Script tồn tại không chứng minh NPC được đặt trong server1. Cần kiểm dữ liệu đặt NPC và callback nhiệm vụ.
2. Đọc script của từng NPC thành, truy các hàm Include và chức năng máy chủ. Không dùng tools/chuan-hoa/npc-thoai.mjs để lấp thiếu: công cụ đang tạo thoại theo tên, không triển khai nhiệm vụ.
3. Khoá bảng drop đang được map sử dụng, số lượt và cách bốc từ engine trước khi thay đường thưởng. Handoff runtime map19 xác nhận npcdroprate20.ini có thể ghi đè tên bảng riêng của NPC; không dùng riêng DropRateFile để kết luận.
4. Giữ bản đồ luyện công gọn; kiểm khu vào an toàn, đường quay thành, quái nhiệm vụ/boss, cấp actor và liên kết backend. Không tự sửa mật độ hoặc thời gian hồi sinh mà không ghi ảnh hưởng tiến trình.
5. Kiểm vòng nhận nhiệm vụ → đi bãi → hạ quái → nhận vật phẩm → trả nhiệm vụ; kiểm thưởng và điều kiện do máy chủ xác thực.

## Trạng thái

Đã hoàn thành đợt đối chiếu đầu tiên và cập nhật bằng chứng trên đĩa. Chưa thay gameplay, chưa phát hành, chưa hoàn thành mục tiêu. Không dùng các tỷ lệ khớp của công cụ làm tuyên bố hoàn thiện map/NPC/drop.

## Thay đổi gameplay đã triển khai: cửa hàng theo bản đồ full

Đã sửa tools/chuan-hoa/cua-hang.mjs để gộp metadata full sau metadata gốc, đúng thứ tự main.js mergeFullMaps. Đã sinh lại backend/src/cua-hang.json:

- Biện Kinh: dược điếm (16495,9822), tạp hóa (16770,9967). Bảng cũ dùng tọa độ kho bản đồ cắt, không trùng NPC trên bản đồ full đang hiển thị.
- Ba Lăng: tạp hóa (6918,3871), Ngô thần y (6875,4341). Bảng cũ bỏ sót cả hai.
- Loại nhận diện chung theo chuỗi shop: script jin_shop.lua/song_shop.lua là Quân Nhu quan với cửa hàng Tống Kim riêng, không được mở quyền mua bán hàng thường qua /api/do.

Xác minh: g0g3 (5 kiểm tra), kho và chuanhoa (48 kiểm tra) đều exit0. Bổ sung kiểm tra endpoint chấp nhận hai NPC Ba Lăng, từ chối tọa độ Biện Kinh cũ và không đưa Quân Nhu quan vào bảng thường. Kiểm riêng cả 4 tọa độ khớp phép biến đổi NPC client và nằm trong giới hạn map full. Review độc lập không còn phát hiện cần sửa trong phạm vi thay đổi này.

Đây là sửa lỗi chức năng mua bán và vị trí kiểm tương tác; chưa chứng minh đầy đủ danh sách NPC server1 hay hoàn thiện nhiệm vụ/drop. Chưa phát hành.

## Thay đổi cấp quái và thưởng theo bãi

Đối chiếu trực tiếp server1/settings/maplist.ini: map19 bật NpcAutoLevelFlag=1, Min=Max=25. Client trước đây spawn theo zone.lo/hi (20–30). Đã sửa world.js ưu tiên maplist autoLevel; opt.lvl vẫn giữ quyền đặt cấp riêng cho boss/nhiệm vụ.

Backend nhip.js trước đây kiểm HP theo cấp đã kẹp vào bãi nhưng tính EXP/tiền/cấp trang bị theo cấp client khai. Đã dùng cấp đã đối chiếu bãi cho quái thường và tinh anh (kind0/2), sau đó vẫn áp trần chênh cấp hiện có của web. Boss, boss nhiệm vụ và sự kiện giữ đường cấp riêng; chưa khẳng định toàn bộ công thức thưởng đã giống engine.

Kiểm chuanhoa: 49/49 đạt, thêm test endpoint map19 khai cấp1/25/100 đều được nhận kill và trả cùng EXP cấp25. g4g5:10/10; satthu-roi:3/3. Toàn bộ runner:48 bộ đạt,2 trượt. lichsu trượt409 tại fixture giao dịch không truyền id/rev trong khi handler hiện yêu cầu; smoke lệch baseline vì phản hồi có thêm trường dc. Không cập nhật baseline hoặc sửa chức năng giao dịch trong phạm vi này. Cần tiếp tục xử lý/xác minh trước khi phát hành.

Review phát hiện phiên bản đầu có thể hạ cấp thưởng boss Sát thủ; đã thu giới hạn map về kind0/2 để bảo toàn cấp riêng của boss.

## Bảo toàn số lượt Treasure bằng 0

Đã đọc npcs.txt của server1 và xác định năm cặp bãi/mẫu có Treasure=0 nhưng công cụ cũ dùng ||1 và moiCon max(1,...): (2,543), (3,552), (56,581), (93,542), (122,554). Đã sửa bộ sinh drops.json/drops-tb.json và tiLeTrangBi để giữ số0. Năm mẫu không còn được tự cấp một lượt bảng vật phẩm/trang bị. Không thay các callback sự kiện hoặc đường tiền vốn độc lập; chưa kết luận tổng khả năng nhận thưởng của năm mẫu là0.

Sinh lại42 bãi:491 dòng món; đối chiếu lại491/491 khớp công thức công cụ. Asset roi-dac-biet.json cũ vẫn còn5 dòng Treasure khác server1; asset này chưa được cập nhật, không được dùng làm chuẩn thưởng. Chưa giải quyết bốc trọng số thay cho các phép tung độc lập, hệ số tinh anh và công thức tiền.

Kiểm chuanhoa50/50 đạt, thêm hồi quy cả5 cặp và đối chứng quái có Treasure dương; trangbi-moi3/3 đạt.

## Đồng bộ client và kiểm bản đồ bằng trình duyệt

Bộ sinh roi.mjs --sinh hiện cập nhật cả q (số lượt và xác suất mỗi lượt) của roi-dac-biet.json từ server1; giữ nguyên ta, có metadata nguồn riêng để không tuyên bố bảng tinh anh được xác minh. Review kiểm độc lập138 dòng tra cứu quái thường khớp server1. Chạy --kiem lại:491/491 dòng backend khớp, lechLuot=0. chuanhoa50/50 đạt.

Sửa TOWN_KINDS trong main.js từ chữ thân sang thôn: danh sách Xa phu StationFun giờ nhận đúng phân loại thôn/huyện đã dùng trong dữ liệu map.

Kiểm NPC thêm: không ngoài khung, không ô chặn, không trùng. Kiểm hội thoại ban đầu báo7 act lạ nhưng main.js có handler tiền tố npcVang và npcSuKien thật. Đã sửa checker lấy tiền tố id.startsWith từ mã handler; hiện56 script/89 lựa chọn không lỗi tham chiếu. Kết quả này chỉ chứng minh liên kết menu, không chứng minh đúng nhiệm vụ server1.

Đã khởi động server kiểm cục bộ cổng3010 và chạy Chromium tools/kiem/kiem-ban-do.mjs: Tương Dương c78, Phượng Tường c1, Thành Đô c11 đều có lưới, vùng an toàn, tìm đường thành công;0 ô ảnh hỏng, không lỗi console. Ảnh tại docs/kiem/map-3-thanh.png. Harness chỉ tải số ít ô ảnh quanh khung nhìn, không chứng minh mọi ô ảnh toàn map hay chức năng NPC.

## Phạm vi vẫn chưa hoàn tất

Còn NPC thương nhân trang bị, ngoại hình, bảo câu và các nhánh nhiệm vụ Long Ngũ/Tiêu Dao Tử/Nội các chưa triển khai đủ. Đã đọc script npc_trangbi_dong.lua: đây là shop Tiền Đồng bán trang bị vàng theo GoldItem159–176,186–193, không phải trang bị cấp thấp như mô tả placeholder. Cần đưa nguồn này vào bảng hàng và xử lý nhận món/trừ tiền phía máy chủ, rồi nối NPC và kiểm luồng mua. Không được xem menu chuaMo hoặc thoại tự tạo là hoàn thành chức năng.

## Thương Nhân Trang Bị Tiền Đồng đã triển khai

Đọc trực tiếp script/global/nobitaxd/npc/npc_trangbi_dong.lua và cfg_server.lua của server1. Bộ sinh do-vang.mjs giờ lấy5 bộ (26 món) từ các lời gọi buy_set_by_coin, đơn giá từ PRICE_* và trạng thái CFG_NpcBanTrangBiDong. Món và thuộc tính lấy goldequip.txt/magicattrib_ge.txt qua bộ sinh hiện có; cập nhật cả catalog client, backend và kích thước ô túi.

Giá một món: Định Quốc200, An Bang1000, Nhu Tình500, Hiệp Cốt500, Thiên Hoàng100 Tiền Đồng. Backend dùng số dư hero.xu hiện có của web; không tự quy đổi từ ngân lượng. Chỉ giao dịch ở Tương Dương, kiểm món thuộc bộ server cho phép, không nhận giá do client gửi. Cấp từng món hoặc cả bộ và trừ tiền được ghi cùng một bản nhân vật với cơ chế kiểm phiên bản sẵn có. Túi không đủ chỗ cho cả bộ thì không ghi món dở dang/không trừ tiền.

NPC s1:npc_trangbi_dong đã bỏ menu chờ hệ và gọi npcVang|tien-dong. Client hiển thị5 bộ, danh sách món có chia trang và lựa chọn mua cả bộ, cập nhật túi/Xu từ kết quả server. Đồng thời sửa mô tả sai cũ (trang bị cấp thấp) thành shop trang bị bằng Tiền Đồng; công cụ sinh NPC đã có mapping mới.

Xác minh: npcvang23 ca đạt (mua đủ5 bộ, từ chối thiếu tiền/sai món/sai map, rollback khi túi chỉ đủ một phần bộ,2 yêu cầu đồng thời với tiền đủ1 lần chỉ cấp1 món), chuanhoa50, npckimhoang14, npctayluyen19 đều đạt. Kiểm menu bằng thực thi hàm dựng menu hiện tại và kiểm module trong Chromium đều đạt. Chưa kiểm nhấp chuột xuyên suốt game→NPC→mua với backend thật; chưa phát hành. Review độc lập không có phát hiện lỗi trong triển khai shop.

## Bảng rơi gốc để đối chiếu thuật toán engine

Bổ sung xuất backend/src/drops-source.json từ roi.mjs --sinh:42 bãi,138 liên kết mẫu quái→file bảng/số lượt Treasure,13 bảng,753 dòng trọng số. Giữ nguyên toàn bộ Main (RandRange/MoneyRate/MoneyScale/Count/...), thứ tự section và mã Genre/Detail/Particular, không lọc theo món web hỗ trợ hoặc chuẩn hóa tổng trọng số. Không kích hoạt trong runtime: chưa dùng dữ liệu này để tuyên bố drop đã khớp engine.

Đối chiếu độc lập với từng file ini/npcs.txt đã đạt. Phát hiện9 bảng có Count lớn hơn số section thực tế, tổng13 section thiếu (lưu null đúng chỉ số). Ví dụ npcdroprate20.ini Count54 nhưng thiếu53/54. Cần xác minh engine nạp các section thiếu trước khi thay cách bốc trọng số; không tự tạo món/trọng số hoặc đổi RandRange. Review độc lập xác nhận toàn bộ13 bảng khớp nguồn, chưa xác minh thuật toán runtime. chuanhoa50/50 vẫn đạt.

Đã đọc thêm branch_xiepaitasknpc.lua và OnDeath của enemy_ruanmingyuan.lua. Chuỗi dùng task1058/1059/1060 và1013, điều kiện cấp20–29/30–39/40–49, branchprize, dịch chuyển và chiến đấu nhiệm vụ. Nguyễn Minh Viễn chỉ cập nhật task1060 từ100→110 qua SetMemberTask và cấp60000 EXP/EXP kỹ năng khi điều kiện đúng. Các NPC tương ứng hiện vẫn chưa có chuỗi này trên web; chưa coi phần thoại placeholder là triển khai nhiệm vụ.

## Quái thường đã dùng lựa chọn trọng số thay cho tung độc lập

Đã đọc trực tiếp ELF /home/jxser/server1/jx_linux_y trong VLTK_Online_Clone; SHA256 khớp hoàn toàn file workspace server clone/server1/jx_linux_y:0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900. Bằng chứng disassembly lưu docs/CHUAN-HOA/drop-engine-evidence.txt.

- g_GenItemDropRate: RandRate tại0x080bacc1–0x080bace8 dùng GetInteger với mặc định0. Section thiếu có trọng số0.
- gGenRandomItem tại0x08094c85–0x08094d18 lấy1 vé trong RandRange, duyệt khoảng cộng dồn dạng lower<=ticket<upper; ra ngoài tổng thì không chọn món.
- g_Random tại0x08220470 trả phần dư của phép chia, miền0..n-1.

Bổ sung drop-weighted.js và nối nhip.js cho quái thường kind0 có bảng nguồn: mỗi lượt Treasure chọn tối đa1 dòng chung giữa vật phẩm và trang bị; không tung từng món độc lập, không nhân xác suất theo hệ số thưởng EXP. Treasure0 không gọi RNG; khoảng dư không rơi. Dòng trang bị được đưa riêng vào bộ dựng trang bị hiện có, tránh bốc thêm một lần độc lập. Các loại boss/tinh anh/sự kiện và bãi chưa có dữ liệu giữ đường hiện tại. Tiền vẫn có đường riêng chưa khớp engine; việc dựng mã/cấp/dòng xanh trang bị còn quy tắc web cũ, nên chưa tuyên bố toàn bộ drop chính xác.

Kiểm drop-weighted:743 dòng trọng số dương kiểm cả2 biên, khoảng dư và vé ngoài miền; kiểm Treasure0 và nguồn thiếu. Đã thêm vào runner. chuanhoa50 đạt sau sửa fixture lấy món có xác suất trong1 lượt;2 fixture cũ đồng thời được cập nhật theo hợp đồng bãi hiện tại (không khai z→lấy bãi lưu; khai z0 thì không suy map từ kill). Không sửa hoặc bỏ cơ chế xác thực bãi mới. Review không phát hiện lỗi mới trong lựa chọn trọng số.

Runner rộng lần này trước khi cập nhật2 fixture bãi:48 bộ đạt,3 trượt(chuanhoa,lichsu,smoke); sau sửa fixture chuanhoa50 và weighted đều đạt. Chưa chạy lại runner rộng hoặc xử lý2 mục lichsu/smoke; chưa phát hành.

## Nhánh tiền/vật phẩm của quái thường đã khớp công thức native được kiểm

Bằng chứng mới lưu docs/CHUAN-HOA/drop-money-evidence.txt (ELF đã đối chiếu hash ở mục trước):

- DeathPunish tại0x8098223: mỗi lượt Treasure lấy Random(100); MoneyRate lớn hơn vé thì LoseMoney, còn lại LoseSingleItem. Hai nhánh loại trừ nhau trong cùng lượt.
- LoadDataFromTemplate0x80a031f–0x80a0344: EXP mẫu được nhân global ExpRate/100, lấy phần nguyên, ghi vào cả m_Experience và m_CurrentExperience.
- LoseMoney0x809779d: số tiền = trunc(trunc(m_CurrentExperience*MoneyScale/100)*globalMoneyRate/100). Không có hệ số ngẫu nhiên0,5–1,5 trong nhánh này.
- Dấu vết complete sẵn có ở clone: map19,mẫu12,cấp25,EXP hiện tại251,MoneyScale50,globalMoneyRate95,vé4 với MoneyRate10→118 lượng; generator_calls0. Đây là bằng chứng runtime từ log cũ, không phải phiên chạy lấy mẫu mới. Clone đang có debugger khác (TracerPid407), không attach hoặc ngắt debugger đó.

Đã mở rộng drops-source.json bằng EXP pool/hệ của các quái được ánh xạ và ExpRate/MoneyRate từ gamesetting.ini (95/95). normalDropRewards dùng lựa chọn tiền/vật phẩm loại trừ theo từng lượt; nhip.js không chạy thêm nhánh tiền GH.roi cho các quái thường đã có bảng này. Giữ luật chọn dòng trọng số cho nhánh vật phẩm. Tiền hiện được cộng theo luồng gold của web; chưa đổi sang vật tiền nhặt dưới đất.

Kiểm mới: map19/mẫu12/cấp25 cho118, vé10 không rơi tiền khi MoneyRate10, Treasure0 không gọi RNG, tiền/vật phẩm loại trừ. chuanhoa50/50 đạt, trong đó quái15 dùng EXP145→137 theo ExpRate95, tiền64 sau2 phép chia nguyên. Review độc lập đạt. Runner toàn bộ:49 bộ đạt,2 trượt vẫn là lichsu/smoke; chưa phát hành.

Giới hạn: hệ số lấy cấu hình gốc, chưa có cơ chế theo thay đổi Lua runtime SetNpcExpRate; tinh anh/boss/sự kiện giữ đường cũ. Các tỷ lệ m trong drops.json và q ở asset vẫn mô tả phép chọn bảng vật phẩm có điều kiện, chưa bao gồm xác suất đi vào nhánh đồ(1-MoneyRate/100). Báo cáo công cụ khớp491 dòng không phải bằng chứng xác suất cuối cùng của mọi nguồn thưởng. Chưa hoàn tất nhiệm vụ NPC hay toàn bộ map.

## Tinh anh dùng bảng Hoàng Kim và số lượt gốc

Bổ sung raw.elites cho38 bãi theo maplist.ini GoldenType/GoldenDropRate và npcgoldtemplate.txt Treasure. GoldenType là1-based: ELF RandChangeGold0x80b48f5–0x80b491a trừ1 trước tra template;0x80b4d93–0x80b4da2 ghi Treasure trực tiếp vào m_CurrentTreasure. KNpc::Revive0x80a0fde–0x80a1000 lấy m_pBossDropRate của map gán vào m_pDropRate khi golden. Bằng chứng tại docs/CHUAN-HOA/drop-elite-evidence.txt. Đây là đối chiếu tĩnh, chưa có mẫu runtime tinh anh mới.

Backend eliteDropRewards dùng bảng và số lượt riêng; nhip.js chỉ chọn nhánh này khi kill gốc kind2 và vẫn được hạn mức đặc biệt chấp nhận. Không cộng bảng thường rồi tung thêm Golden×20. Dùng cùng lựa chọn tiền/vật phẩm theo mỗi lượt và khoảng trọng số. Map19 loại13 có9 lượt, MoneyRate25, MoneyScale100; map319 loại15 có16 lượt. Không tự gán loại golden cho337/338/339/3360 vì server1 không khai GoldenType cho các map đó. Boss/nhiệm vụ/sự kiện vẫn chưa được chuyển.

Đối chiếu độc lập38 map: đúng file, loại, số lượt, Main và toàn bộ dòng trọng số. Kiểm1539 dòng có trọng số dương qua biên, map19 ra9 món ms213 với RNG0,99;9 lượt tiền cho2142 lượng với RNG0. Endpoint kiểm map19 nhận đúng9 món213, không lẫn bảng thường. chuanhoa51 đạt. Runner rộng48 bộ đạt,3 trượt:lichsu/smoke như trước; luat mới báo thiếu khai báo6 tham sốqc.* trong danh mục luật (khác phạm vi elite, giữ các thay đổi đang có). Chưa phát hành.

Giới hạn: lớp cấp vật phẩm/trang bị vẫn dùng ánh xạ web hiện có; cập nhật hệ số/loại golden qua Lua runtime chưa đồng bộ. Chưa có xác nhận đủ mọi nhánh golden phát sinh đầu đời NPC hoặc mọi callback Lua, nên chưa xem toàn bộ drop tinh anh đã hoàn tất.

### Giới hạn vật phẩm tinh anh chưa có định nghĩa client

Review phát hiện bảng Hoàng Kim có dòng mới mà ItemDB chưa hỗ trợ (ví dụ ms12 ở13map, ms2311/ms2351 tại341 và63 dòng tại342). Đã bổ sung itemKeys theo hợp đầy đủ catalog client và dropItemKey; chỉ cấp vật phẩm client có định nghĩa. Dòng chưa hỗ trợ vẫn giữ trọng số gốc, tiêu lượt khi được chọn, không bốc lại hoặc chuẩn hóa. Không xem đây là hoàn thiện drop: cần bổ sung định nghĩa/chức năng những vật phẩm này từ server1 để trả đủ thưởng. Kiểm chặn ms12 và cho phép ms213 đạt; weighted và chuanhoa51 vẫn đạt. Không còn cấp vật phẩm vô hình qua nhánh mới.

## Bổ sung57 vật phẩm có trong drop tinh anh

Sửa mon-thieu.mjs để tự phát hiện các kết quả ms/qk có trọng số dương chưa có catalog từ drops-source.json. Chỉ đọc hai bảng chuẩn magicscript.txt/questkey.txt của server1 qua latin1→TCVN, tránh cách cũ quét cả bản sao và đọc sai UTF8. Lấy đúng tên/mô tả/kích thước ô, giữ nguồn bảng và script sử dụng gốc. Đã thêm57 định nghĩa vào ky-tran-cac.json và sinh lại itemKeys để các kết quả này được cấp qua dropItemKey. Không còn ms/qk có trọng số dương thiếu định nghĩa trong toàn bộ các bảng hiện đã xuất.

Có1 ảnh gốc đã tồn tại (Bàn Nhược Tâm Kinh),56 món dùng ảnh thay thế có thật vì server1 không chứa các tệp spr tương ứng; giữ đường dẫn spr gốc để bổ sung sau. Chưa triển khai công dụng item(dung=null), không giả lập thành công việc sử dụng vật phẩm. Thuộc tính chồng vật phẩm/giá chưa được đối chiếu riêng trong đợt này.

o-vat-pham.mjs giờ giữ cả các món/vật liệu do-vang để chạy lại bộ sinh không làm mất kích thước trang bị vàng; đã tái sinh bảng ô túi và bảng giá từ catalog hiện có. Kiểm mới drop-catalog đối chiếu57 tên/kích thước với bảng gốc, icon tồn tại và mọi ms/qk trong bảng rơi có định nghĩa; đã đưa vào runner. drop-weighted,chuanhoa51,npcvang23,kho17 đạt. Review độc lập kiểm1.802 mục catalog với kích thước backend, không thấy lỗi.

Đã kiểm ItemDB.load bằng Chromium trên trang gốc của server cục bộ: ms12,127,128,2311,2351 nạp đúng tên/kích thước/ảnh. Lần kiểm đầu tại trang harness bị404 do đường dẫn tương đối; chạy lại ở gốc phù hợp cách game thật dùng đã đạt. Chưa kiểm toàn bộ hành vi sử dụng57món, chưa phát hành và chưa hoàn thành mục tiêu NPC/nhiệm vụ/map.

## Tiến độ nhiệm vụ Sơ nhập: nhặt Thịt tươi

Đọc script/task/newtask/education/dragonfive.lua, jiaoyutasknpc.lua và script/item/collectmeat.lua. Task1000 quản lý Sơ nhập; nhận đầu chuỗi đặt10; Võ sư yêu cầu task1065>=3, trừ3 rồi dạy445–449 theo hệ và thưởng350 EXP. Đã xác định đây là bộ đếm ẩn từ callback nhặt, không phải tiêu3 món trong túi. Các bước giao/nhận/đối thoại của chuỗi vẫn chưa được triển khai trong đợt này.

Bổ sung task-pickup.js theo đúng collectmeat.lua: sau khi xác thực vật phẩm ms392 trên đất, tăng task1065 đúng1 và tiêu vật phẩm. Áp dụng cả vật rơi riêng và vật chung, dùng cùng cơ chế ghi/claim nguyên tử hiện có. Return taskPc trong tui khi có để client lưu trạng thái server. Bổ sung taskPc vào CHU_MAY của PUT /api/nv, không cho client tự sửa task1000/1065 hoặc xóa tiến độ.

Kiểm endpoint: nhặt3 mã hợp lệ cộng3, không thêm vào túi, xóa khỏi đất; mã trùng trong cùng yêu cầu và replay không cộng thêm; PUT giả task1000/1065 bị giữ nguyên dữ liệu server. Kiểm gianlan5,g0g3 5 và datchung9 đạt. Có lần chuanhoa gặp lỗi qcKq.kn trong phần quái chung đang thay đổi ngoài phạm vi này; lần chạy lại không còn báo lỗi và ca mới Thịt tươi đạt. Không sửa phần QC để né lỗi.

Đây là callback thật của nhiệm vụ, không phải nhiệm vụ mới tự tạo. Chưa hoàn thiện Long Ngũ/Võ sư và các giai đoạn tiếp theo, chưa phát hành.

## Nối NPC vào phần đầu Sơ nhập tại Ba Lăng

Thêm POST /api/so-nhap có đăng nhập và ghi nhân vật qua cơ chế kiểm phiên bản hiện có. Chỉ xử lý NPC Long Ngũ/Võ sư tại Ba Lăng53, không nhận trạng thái/EXP/kỹ năng do client gửi. Trạng thái task1000:0→10 khi nhận ở Long Ngũ;10/20/30→40 khi học Võ sư (ở10 phải có ít nhất3task1065 và trừ3);40/50→60 khi trở về Long Ngũ. Thưởng350 EXP tại Võ sư và350 khi về Long Ngũ, học445+ngũ hành cấp1, giữ kỹ năng đang cao hơn và ghi skMin để không tính nhầm thành điểm kỹ năng client tự cộng. Đây là ánh xạ các callback Uworld1000_find/end1/wuxing/high3 của server1, chưa phải cả chuỗi Sơ nhập.

Client Net.soNhap và soNhapGoi nhận menu/trạng thái từ máy chủ. Long Ngũ (script s1:â·èë_áúîå) đã bỏ chuaMo để gọi soNhapLongNgu; lựa chọn education_wushi ở hội thoại Võ sư được api.fn nối vào API thật, thay cho đoạn thoại tĩnh không tiến độ. Cập nhật mapping của công cụ sinh NPC. Các đoạn chỉ dẫn hiện tóm tắt nội dung gốc, không tái hiện toàn bộ chuỗi thoại dài hoặc hệ đồng hành.

Kiểm tích hợp API dùng vật trên đất được tạo trong fixture máy chủ: nhận→nhặt3→giao→học445→về Long Ngũ, tổng700EXP qua các cấp; thiếu thịt/sai map/replay bị từ chối;2 yêu cầu giao cùng lúc chỉ1 yêu cầu nhận thưởng. Không tự tạo thịt bằng request client. Kiểm dữ liệu thấy nguyên liệu thực có trong npcdroprate10.ini (bãi2/140/195), nhưng chưa kiểm một lượt đánh quái tự nhiên tới trả nhiệm vụ bằng trình duyệt.

chuanhoa có lượt53/53 đạt, noidung11,gianlan5 và kiểm liên kết56script/89lựa chọn đạt; cú pháp main/net và Chromium module harness đạt. Review độc lập ca Sơ nhập đạt, nhưng ghi nhận lỗi qcKq.kn ở ca quái chung của lần chạy rộng khác (ngoài thay đổi nhiệm vụ); chưa khẳng định mọi kiểm tra toàn hệ thống xanh. Chưa triển khai giai đoạn60 trở đi hoặc nhiệm vụ chính/phụ tuyến, chưa phát hành.

## Sơ nhập: tiếp nối cấp3 và ba cửa hàng Ba Lăng

Mở rộng /api/so-nhap theo dragonfive.lua Uworld1000_high4/high8 và jiaoyutasknpc.lua yboss/tboss/zboss/high5/high6/high7:

- Long Ngũ task60/70, cấp>=3 →80, thưởng350EXP.
- Dược điếm80/90→100, thưởng200EXP và3 thuốc (AddItem1/0/0/level2 ánh xạ potion2 Kim Sáng Dược trung theo potion.txt).
- Thợ rèn100/110→120, thưởng200EXP.
- Tạp hóa120/130→140, thưởng200EXP,2 Thổ Địa Phù và giày. Đối chiếu boot.txt root/004:particular1,level1 là dòng11 Ngưu Bì ngoa;particular3,level1 là dòng31 Lộc Bì ngoa. Nam nhận boot11, nữ boot31, hệ1 như script, cấp1. Thuộc tính ngẫu nhiên từ tham số native luck20 chưa ánh xạ; đây vẫn là khoảng thiếu độ trung thực của phần thưởng giày, không coi là hoàn tất.
- Long Ngũ140/150→160, không thêmEXP.

Client truyền buoc của menu đang mở; thao tác thay đổi chỉ nhận nếu khớp bước hiện tại. Điều này tránh replay lời gọi Long40→60 tự chạy tiếp60→80 khi nhân vật đủcấp3. Trạng thái vẫn do server quyết, không nhận bước đích hay thưởng client khai. Phần thưởng nhiều món chỉ ghi sau khi đủ chỗ cho toàn bộ; túi chỉ đủ giày mà không đủphù sẽ không ghi dở dang và có thể nhận lại.

Nối yboss/tboss/zboss vào soNhapGoi; bổ sung lựa chọn Sơ nhập cho hội thoại Thợ rèn/Tạp hóa Ba Lăng đang thiếu. Review tìm thấy menu Võ sư hiện ở NPC cửa hàng khi task10; đã sửa giới hạn đúngNPC và thêm kiểm hồi quy.

chuanhoa54/54 đạt: cấp3, thứtự,950EXP của đoạn mới,thuốc/phù,giày theo giới,rollback túi,menu đúngNPC và replay; noidung11,kho17,hội thoại56script/89lựa chọn và Chromium module harness đạt. Review độc lập54/54 đạt. Chưa kiểm nhấp chuột xuyên suốt, chưa triển khai bước160+ hoặc chính/phụ tuyến; chưa phát hành.

## Nhiệm vụ bán thịt tươi của Võ sư

Đã nối education_collectmeat ở menu Võ sư vào /api/so-nhap npc thittuoi. Nguồn: script/global/各派接引弟子/轻功_武师模板.lua, các hàm education_givemeat/havemeat. Nhận số lượng ngẫu nhiên5..20 ở task1066, chỉ nhận mới khi chưa có nhiệm vụ. Giao đủ trừ1065, xóa1066, thưởng10EXP và20lượng mỗi miếng. Danh vọng+1 theo1068/1069: ba lượt đủđiều kiện, sau lượt thứba đặt mốc GetGameTime()+43200 rồi reset bộđếm về0; trong thời gian chờ vẫn nhậnEXP/tiền nhưng không nhận danh vọng.

Đã truy binding GetGameTime trong ELF thay vì đoán43200 là giây. Chuỗi tại0x8254f1f, cặp con trỏ ở.data0x82b2ea0 trỏ LuaGetTotalTimeInGame0x81374c0. Hàm đọc KPlayer.m_dwPlayGameTime(offset8c), nhân20 rồi chia18. Theo nhịp18frame/giây,43200đơn vị tương đương2160giây chơi. Bằng chứng lưu meat-task-clock-evidence.txt. Web quy đổi từ srv.totalOnlineSeconds*20; bộđếm này tích lũy qua ngày, chỉ tăng trong ghiNhip từ thời gian máy chủ đã kẹp tối đa10giây/nhịp. Chính sách heartbeat có thể tính thiếu so với thời gian online liên tục native khi mạng gián đoạn; chưa coi đồng hồ hai hệ là tương đương tuyệt đối.

taskPc/repute/srv đều do server giữ, PUT không sửa được. Mỗi nhiệm vụ có meatSeq để menu cũ không trả nhầm một nhiệm vụ mới, ngoài kiểm buoc của Sơ nhập. Toàn bộ trừ thịt/cấpEXP/vàng/danhvọng và đóng nhiệm vụ ghi trong một bảnnhânvật có kiểm phiên bản.

Kiểm chuanhoa55: nhận5/20, chặn nhậntrùng, giao/replay, thưởng qua5nhiệm vụ, ba danhvọng đầu, tạm ngưng rồi nhận lại sau2160giây online, thiếu20thịt không ghi thayđổi, chặnPUT giả. tienich8,thuongonline8,hội thoại56script/89lựa chọn đạt. Review độc lập đạt; chưa kiểm browserE2E toàn vòng chơi.

Bước Sơ nhập cấp5 chưa được mở tiếp trong đợt này vì AddVerItem(4,3,...) cần khóa đúng cách ánh xạ tạo kiếm và thuộc tính; đã xác định LuaAddVerItem thêm genre0 ở vị trí3 trước _lua_NewItem nhưng chưa đủ để kết luận toàn bộ tham số/phầnthưởng. Không thay bằng món đoán. Mục tiêu map/NPC/nhiệm vụ/drop đầy đủ vẫn còn việc, chưa phát hành.

## Quyền pháp Võ sư: dữ liệu và sử dụng trong web (14/11/2026)

Phát hiện bước giao3thịt đã trao445..449 trong nhân vật nhưng assets/web/skill/skills.json, vocong.json và bảng giới hạn backend đều thiếu các mã này. Nhân vật vô môn phái còn bị chặn ở vcOpen, skillPick, quickPick và _skillList; khi đã nhập phái, fixLooks có thể loại bỏ quyền pháp đã học.

Đã thêm công cụ tools/chuan-hoa/so-nhap-ky-nang.mjs --sinh, chỉ sinh10chiêu445..449/534..538 từ server1/settings/skills.txt và GetSkillLevelData trong hai script wuxinggongji.lua, không thay chiêu môn phái. Dữ liệu theo cấp1..41 giữ MaxLevel40 như nguồn. Đóng gói cấu hình chiến đấu và đạn203 từ missles.txt; BaseSkill1 nên ChildSkillId203 là đạn, không phải chiêu con. Đạn gốc không có hình/âmthanh. Chưa đóng gói tiếng vung tay sound_k002.wav; đang dùng âm mặc định của web. Bộ tài nguyên rời Client_VLTK thiếu5icon_sk_ty_*.spr: dùng5SVG nhãn Kim/Mộc/Thủy/Hỏa/Thổ cho cả10chiêu để không hiện ô trống; đây là hình thay thế, không phải icon gốc.

Đã hiện quyền pháp thực sự đã học trong danh sách võ công không phụ thuộc môn phái, cho nhân vật vô môn phái mở bảng chọn và sử dụng chiêu, giữ quyền pháp khi fixLooks lọc chiêu của nhân vật có môn phái. Chiêu534..538 có IsExpSkill1 được nhận diện là chiêu luyện ở client và backend. Chặn /api/do act:nang tự học cả10chiêu khi chưa được trao, và chặn cộng điểm vào534..538;445..449 đã học vẫn nâng bằng điểm được.

Kiểm backend/test/so-nhap-skill.mjs: khớp toàn bộ10địnhnghĩa/bảng theo cấp/cấu hình đạn với dữ liệu nguồn; không tự hiện chiêu chưa học; vô môn phái/có môn phái đều thấy chiêu đã học; phân loại điểm client/server nhấtquán; chặn học lách nhiệm vụ và nângchiêu luyện bằng điểm; skCan/fire phát đạn203 và misHit/skDamage thực sự gây sát thương hữu hạn dương cho cả10chiêu. Đã đăng ký vào runner. Chromium tải trang game thật, lấy P.skillDb/P.vc và GameWindows._skillList: vô môn phái học445 trả[445], biểu tượng tải40x40, có chiêu/đạn, không pageerror. Harness8module và kiểm cú pháp main/windows/generator đạt. Đây chưa phải thao tác chuột xuyên suốt nhận nhiệm vụ→gắnchiêu→giếtquái.

Toàn suite:50nhóm đạt,3nhóm trượt. Chuanhoa55/55 đạt. Các lỗi còn hiện tại: lichsu giao dịch trả409 thay200; luat-danh-muc thiếu6tham số qc.donMucGiay/donMucBung/donTongGiay/donTongBung/nguoiToiDa/nganSachMs; smoke lệch baseline out_v19 với trường dc/gd, xác thực zone và kếtquả EXP. Không cập nhật baseline hoặc nới kiểmtracác luồng này để làm xanh. Review phát hiện lỗhổng học qua nút cộngđiểm và thiếuicon; đã sửa, review lại APPROVE.

Khoảng thiếu vẫn còn: backend giới hạn20 trong khi nguồn quyềnpháp40 và client capChieu theo max40; cơ chế độluyện hiện dùng soLan của web thay bảng EXP native; âmthanh/icon chưa gốc; bướcSơnhập160+ chưa triểnkhai; chưa chứng minh fidelity các phầnthưởng giày/kiếm/dây chuyền. Không coi10chiêu đã hoàn toàn khớp native và không coi mục tiêu toànbộmap/NPC/drop đã hoànthành.

## Đồng bộ trần quyền pháp và nối Long Ngũ cấp5 (14/11/2026)

Đã xử lý chênh lệch trần20/40 ghi ở mục trước: công cụ skill-gioi-han giữ MaxLevel40 cho445..449/534..538, các chiêu khác tiếp tục có giới hạn riêng<=20. nangChieu, congLuyen, kiemNhanVat sử dụng g.max đã sinh cho từng chiêu; không áp lại LIMIT.maxChieu20 làm mất ngoại lệ. Client capChieu vốn đã đọc max40. Không thay quy tắc quỹ điểm hoặc cơ chế độ luyện trong đợt này.

Bổ sung kiểm biên: nâng quyền pháp20->21 khi có đủđiểm, chặn khi thiếuđiểm/cấpnhânvật,39->40, chặn40->41, đường congLuyen lên40 và dừng ở40, xácnhận mọi chiêu ngoài10quyềnpháp giữ trần20. Đây là đồngbộ giới hạn, không chứng minh thuật toán EXP luyện đã khớp native.

Đoạn dragonfive.lua iwantdotask49..51 + Uworld1000_high9 249..257 được triểnkhai: task1000=160/170 và lvl>=5 ->180, +800EXP. Long không thu5thịt, chỉ hướngdẫn mang tới Võsư. Chặn gọi ởlvl4, saiNPC/map và lặp cảbước160 lẫnbước180; tiếp tục được170 đangdở. Bước180/190 giao thịt, pháttrangbị và đổiquyềnpháp vẫn chưa triểnkhai, không coi tuyếncấp5 hoànthành.

Kiểm chuanhoa56/56,so-nhap-skill,gianlan5,gioihan8,noidung11,hộithoại56script/89lựachọn0lỗi đềuđạt. Review độc lập chạy lại hai test chính, không phát hiện lỗi và APPROVE. Chưa chạy lại toàn suite vì lượttrước đã50đạt/3lỗi ngoàiphạmsửa; không khẳngđịnh toàn suite xanh.

Bằngchứng mới từ ELF chỉđọc (không attach process): docs/CHUAN-HOA/starter-skill-exp-evidence.txt. KNpc::ReceiveDamage tại0x80a22cf gọi g_Random(100), kếtquả>59 bỏqua cộngEXP; tại0x80a232c gọi KSkillList::AddSkillExp. Hàm AddSkillExp tại0x80fde6a đọc ngưỡng từ skillobj+0x118 rồi soEXP tíchlũy ở0x80fdeb6. Chưa khóa đủ ýnghĩa các cờ KMagicAttrib, loại mục tiêu, resetEXP và bảo vệ xácnhận lượttrúng để thay cơchế web một cáchđầyđủ. Script skill/npc/wuxinggongji.lua có skill_skillexp_v=6000*1.25^(level-1), không thể coi soLan120*(cap+1) hiện tại là đúng native. Đây là việc tiếp theo, cùng cấp thưởng trangbị/giao5thịt và toàn bộ NPC/map chưa kiểmchứng.

## Võ sư nhận5thịt, thưởng native và Long Ngũ tới cấp10 (14/11/2026)

Đã khóa cách sinh trang bị thưởng bằng cách chạy bộ sinh của chính ELF server1 trong một inferior GDB riêng, dừng ở main, chỉ dựng KItemGenerator và gọi Init(4)/Gen_Equipment; không attach hoặc tiếp tục main của server đang chạy. CWD là /tmp/jx-item-probe để tách log; g_SetRootPath trỏ tới dữ liệu server1 chỉ đọc. Tiến trình này tự thoát sau thử. Phiên bản4 cũng là giá trị mặc định m_nGameVersion của KSubWorldSet (constructor0x8110988); _AddItem chèn giá trị này trước khi gọi _lua_NewItem.

Bằng chứng tái lập: docs/CHUAN-HOA/starter-equipment-probe.gdb và starter-equipment-native.txt. Corpus240mẫu gồm3món (vũ khí0/0, amulet4/0, amulet4/1),5hệ,16seed. Tất cả đối chiếu đúng loại/cấp/hệ và toàn bộ2thuộc tính gồm cả3tham số. SHA256 ELF0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900; magicattrib004 d034553c306d6d8844ea0ecfe946722f3e84a46289d2332a18583e91ad9e77ee; meleeweapon004 e5800a0b6d00986156fb57888b6b97fef011557296a55852e94bc5e1392cca65; amulet004 e1ad76e7b5890b150400ecd2adf410b7763637f520a6bb6d6aeddd010abd160f; magicattrib_limit004 7dbdcfb73e77d2fee03fd1d09981e333677a5e87e3417b9cff18ca689d551193. Bốn bảng và ELF đều trùng giữa WSL và bản Windows nguồn.

Thêm tools/chuan-hoa/so-nhap-trang-bi.mjs --sinh -> backend/src/so-nhap-trang-bi.json (3món,49dòng áp dụng). backend/src/so-nhap-trang-bi.js tái hiện LCG unsigned32(seed*0xf25+0x7385),7lượt gieo base kể cả ô trống, ngưỡng phiênbản4 trunc(random(1e6)*100/(100+luck*10)), ứng viên có cấp<=cấp dòng và đúngpre/hệ/loại, chọn đều sau khi lọc; không dùng trọng số web thaythế. Loại trùng thuộc tính, gieo đủ3tham số; không có ứng viên thì kết thúc các ô còn lại. Kiểm magicattrib_limit theo strictbounds và thử lại tốiđa21lần như engine. Giới hạn API nội bộ vào3món, cấp1 và2ô thuộc tính mức1/2; chưa mở cho toàn bộ trangbị rơi.

Nguồn jiaoyutasknpc.lua education_wushi/high9: task180 cần5task1065,190 tiếp tục không thu thêm. Đã nối trảthịt ->200, +800EXP, vũkhí meleeweapon1 (native detail0/part0/lvl1),seed3/version4/luck50/magicLevels[1,2]; dây chuyền namamulet11/nữamulet1,luck60/magicLevels[2,2]. Hệ vũkhí theo nhânvật0..4 là[3,2,4,1,1], dây chuyền[1,0,3,2,2]. Khớp240mẫu native; thực tế seed3/hệHỏa có thể chỉ1dòng manamax_v6 dù lờithoại nói có thuộc tính ẩn, không ép thêm dòng theo lờithoại. Metadata pcReward giữ seedđầu/levels/luck và toàn bộ3tham số để có thể kiểm lại; d hiện theo quyước thuộc tính của web.

Khi1067<10, thay chiêu445..449 đầu tiên đã học bằng534..538cấp1, hoàn đúng sốcấp cũ như AddMagicPoint. Trong môhình điểm dẫn xuất của web, việc xóa chiêu đã tự trả phầnđiểm đã dùng; chỉ thêm vào mt phần cấp đã được cho miễnphí (skMin, tốiđa cấpchiêu) để tổng hoàn đúngoldLevel, tránh hoàn2lần. Đổi cả oChieu,nhanh[].s,auto.danh.chieu/noi.id vàauto.pk.chieu từchiêucũ sangchiêumới; các lựa chọnkhác đượcgiữ. Chỉ trả cấu hình này khi thực sự đổi chiêu. Client cập nhật chỉsố và cả2HUD sau response. Túi chỉ đủ vũkhí mà thiếu chỗ dây chuyền sẽ rollback toàn bộ, không mấtthịt/EXP/đổi chiêu/nhận dởdang. Bước vàghi optimistic ngăn2yêucầu song song nhậntrùng.

Nối tiếp dragonfive.lua:200/210->220+400EXP;220/230 yêu cầu cấp10 ->240+3000EXP và chỉ dẫn Đệ tử tiếp dẫn. Bước240 trở đi chưa hoànthiện.

Kiểm so-nhap-trang-bi240/240; chuanhoa58/58 gồm10tổhợp giới/hệ,2món/thuộctính,hoàn3điểm,đổi ô đánh,thiếuthịt,túi đầy,resume190,replay,2lệnhđồngthời,400/3000EXP vàcấp10. Chromium trangthật nhận diện cảvũkhí/dâychuyền và dữliệugốc,không pageerror; moduleharness8 vàhộithoại56script/89lựachọn0lỗi đạt. Chưa kiểm nhấpchuột xuyênsuốt tuyến nhiệmvụ thật. Review độc lập240/58đạt, tìmthấy bindingchiêucũ; đãsửa vàgửi reviewlại.

Toàn suite lần này49nhómđạt,5nhómtrượt: lichsu,luat,viemde,phong,smoke. viemde/phong hiện có phòng bị đánh dấu hetGio trong fixture và các kiểm sátthương/boss thấtbại; đã táihiện riêng. Không sửa các phần đó hay thay baseline để làm xanh. Không khẳngđịnh toàn suite đạt.

Phần tiếp cần ưu tiên: npcApi.join hiện vẫn sửa hero.fac ởclient rồi savePUT, trong khi backend/api/nv.js đã bảo vệ fac/facKey. Chưa có API nhập phái riêng tìm thấy trong khảo sát; cần đối chiếu10script tiếp dẫn và triểnkhai đường ghi máy chủ, nối task240->260. Cơchế độluyện quyềnpháp534..538 vẫn khácnative; bộ sinh trangbị/drop tổngquát vẫn chưa áp dụng thuật toán native mới. Toànbộmap/NPC/nhánhchính-phụ còn cần kiểmchứng, mục tiêu giữmở.

Review lại sau sửa binding: reviewer độc lập chạy chuanhoa58 đạt, không còn finding, APPROVE cho phạm vi đợt này.

## Nhập môn qua10NPC tiếp dẫn và Long Ngũ tới cấp20 (14/11/2026)

Khảo sát xác nhận npcApi.join cũ chỉ đổi hero.fac/facKey tại client rồi savePUT, trong khi fac/facKey/camp/rank đã được backend giữ. Luồng này có thể hiện đãnhập ở client nhưng không lưu được. Đã thay bằng POST /api/nhap-phai trong dispatcher có phiên và ghi optimistic như các API nhânvật.

Nguồn sinh: tools/chuan-hoa/nhap-phai.mjs chạy trực tiếp hàm go/yes trong cả10script server1/script/global/各派接引弟子 và skills_table.lua bằng trìnhLua sẵn có; không lấy thayđổi từ bảng hội thoại cũ. Thu đúng task riêng của phái=10*256,task137,phe/curCamp,rank,lastFaction,revive/arrival và từng chiêu/cấp mà AddMagic thực sự đượcgọi. CFG_SkillNhapMon hiện=1 nên native trao chiêu của phái tới70 ở cấp1; không dùng learn10 của npcdialog.json cũ. Côngcụ dừng nếu cấu hình khác0/1 để không lặnglẽ sinh sai. Dữliệu backend/src/nhap-phai.json gồm10phái, cùng mốc khai mở202204161000. Nguồn NPC đặt cả10tiếp dẫn ởmap53.

API kiểm map đãlưu (srv.vt ưu tiên), cấp>=10, đúnghệ,chưa phái/camp0,task75!=255,hai task nhập môn cùnghệ<5*256, riêng ThiếuLâm chưa cóchiêu29. Không tin giátrị phái/camp/rank/chiêu client tựkhai. Đã làthànhviên cùngphái vàtask240/250 thì chỉ xácnhận ->260, không cấpchiêu lần nữa; trườnghợp khác không nhập chồngphái. Nhập lầnđầu ghi tasks/camp/rank/skills/skMin/servermetadata cùngmộtbản nhânvật. Họcchiêu native cho không đặt skMin1 nên không tiêu quỹ điểm. Kiểm PUT giờ giữ cấp được server trao (giống capChieu phía client), không báo vượt trần chỉ vì ReqLevel cao hơn cấpnhânvật; không nhận skMin do client sửa. curCamp/lastFaction/factionRevPos/factionArrival đã thêm vào CHU_MAY.

Đã đối chiếu điều kiện giới tính thay vì áp quy tắc game khác: cả10script tiếp dẫn không kiểm GetSex; KPlayer::AddFaction truyền series vào KPlayerFaction::AddFaction(int,int), tại0x80d9a10..0x80d9a58 chỉ kiểm series0..4 và cặp mãphái, không có tham số giới. Bằngchứng disassembly docs/CHUAN-HOA/faction-engine-evidence.txt. Bỏ SEX_ONLY của màn tạo nhânvật để không chặn namhệThủy hoặc hiện hạnchế không cótrong server1 này. Thử đủ cảhaigiới cho10phái. Không suy rộng sang các phiênbảnJXkhác.

Client NpcDialog chờ API thànhcông trước khi chạy lời chào. Không chạy lại SetFaction/Camp/CurCamp/Rank/learn/RevPos bằng PUT, không phát thôngbáo thànhcông khi request bịtừchối. Bấm lặp trong khiđợi không tạo yêu cầu thứhai. Đổi/đóngNPC trong khiđợi không mở lại hội thoại cũ. Mở NPC cùngphái ởtask240/250 sẽ gọi xácnhận nhiệm vụ máy chủ. Sau nhập cập nhật trạngthái võcông/điểm/HUD ngay.

Hai quyước web còn khác native cần giữ rõ: danh sách chiêu trongUI tiếp tục lọc theo mốc cấp đã có dù server lưu đủ chiêu đãđược trao; nhập môn vẫn đứng tại BaLăng theo hànhvi web trướcđó. factionRevPos/factionArrival mới chỉ lưu đầyđủ nguồn, chưa thay hệthống hồi sinh/di chuyển để vềmapmônphái; không coi chức năng vềphái/hồi sinh ởphái đã hoànthiện.

Nối dragonfive.lua:260/270->280+3000EXP;280/290 khi cấp>=20 ->300+5000EXP. NhánhNPCtiếp theo dùng LastFaction đúng nt_getCamp: chínhphái0/4/6/8 tới LiễuNamVân LâmAn; trunglập1/2/5/9 tới NgạoVânTông PhụngTượng; tàphái3/7 tới ThácBạtHoàiXuyên BiệnKinh. Chưa triểnkhai các bước sau300.

Kiểm mới backend/test/nhapphai.mjs: dữliệu sinh khớp chạy nguồn,10phái*2giới đúngtasks/phe/rank/chiêu,nhập vàlưu bền,hiểntheo mốc,PUT giảphái/task/skills/min/revive bịgiữ,thiếucấp/saihe/map/camp/nhiệmvụ/chặn29,bấm lặp,cạnhtranh2phái chỉ1thànhcông,đã làthànhviên xácnhận,nhiệmvụ cácbước0/160khôngbịnhảybước,250->260 và3nhánh LongNgũ3000/5000EXP/cấp20/replay. npc-join-ui kiểm pending/success/failure/đổiNPC. Cảhaitestđạt; chuanhoa58/noidung11/moduleChromium8/hộithoại56script89lựachọn0lỗi đạt. Reviewer độc lập chạyhai testmới, không tìmthấy lỗi và APPROVE.

Toàn suite hiện50nhómđạt/6trượt: gioihan,lichsu,luat,viemde,phong,smoke. Lỗi gioihan ởfixture phòngViêmĐế null, viemde/phong vẫn có phòng hếtgiờ/khôngtạođược, cùngcác lỗi giao dịch/danhmục/baseline đãghi. Không sửa baseline hoặc nới luật để làmxanh. Chưa kiểm chuột xuyênsuốt giaoNPC thật→nhập→đăngnhậplại; không coi toànbộmap/NPC/drop đãhoànthành.

## Lâm An176 và nhiệm vụ Sơ nhập300–380 (14/11/2026)

Đợt trước đã ghi nhầm hướng dẫn hai nhóm môn phái. Đối chiếu lại newtask_head.lua nt_getCamp, dragonfive.lua Uworld1000_high13 và điều kiện task_* của ba NPC: phái0/4/6/8 thuộc camp0 -> Ngạo Vân Tông tại Phụng Tượng/map1; phái1/2/5/9 thuộc camp1 -> Liễu Nam Vân tại Lâm An/map176; phái3/7 thuộc camp2 -> Thác Bạt Hoài Xuyên tại Biện Kinh/map37. Đã sửa cả hướng dẫn Long Ngũ và kiểm phe tiếp nhận. Ghi chú trước đó về hai nhóm đầu không còn đúng. Test mới chạy chính hàm nhận nhiệm vụ native cho đủ10phái ở cả3NPC để bắt việc đảo phe, không chỉ gọi callback thưởng.

Lâm An là176, Tương Dương là78. tools/giai-ma-map/dung-lam-an.py dựng nguồn client 江南区/临安/临安, WOR rect[54,70,122,116], kích thước26496x18048,554tile WebP768, mini2208x1504,14131instance vật thể/1149ảnh riêng. Staging _giai-ma-map/ra/176. Hai sprite frame thiếu ở lần dựng đầu; chưa coi bộ hình ảnh100%đủ nguồn. Đã kiểm giải mã toàn bộ tile/mini/ảnh vật thể qua Pillow, đúng kích thước và tham chiếu. Resume kiểm metadata trước khi ghi, không nhận ảnh hỏng, metadata kết quả replace nguyên tử. Vật cản sinh từ region client; khu an toàn vẫn theo công cụ sinh-jmo hiện có, chưa đối chiếu toàn bộ trap thành native.

tools/giai-ma-map/trich-lam-an-npc.py lấy106NPC có script từ region_s server1/maps.pak; đây vẫn là parser dò record có ràng buộc template/toạ độ, không tuyên bố toàn bộ định dạng đã được giải mã. tools/giai-ma-map/phat-hanh-lam-an.mjs phát hành assets cùng maps.c176/jmo.c176/zone176 mà giữ map khác. Chọn7NPC có chức năng vừa nối:1Liễu Nam Vân từ Lua,1Võ Lâm Truyền Nhân,1Chủ tiền trang và4Xa phu từ region. Các NPC khác chưa đưa vào danh sách chơi được. Dùng NpcResType của npcs.txt để lấy đúng ảnh; vị trí nguồn giữ ở sourceXY, vị trí web kéo sang ô thuộc vùng liên thông thực sự client giữ nếu cần. Xa phu dùng danh sách thành/bãi của web có sẵn; không khẳng định đã tái tạo phí/đường đi station native. Chủ tiền trang mới có nhiệm vụ; dịch vụ tiền trang thường chưa làm, menu ghi rõ và không thay bằng đổi Xu của NPC web khác. Nhà thuốc native Sale99/currency1 chưa có bảng web tương ứng nên không mở nhầm shop khác.

POST /api/so-nhap phân map theo từng NPC từ vị trí đã lưu, srv.vt ưu tiên;3NPC phe kiểm LastFactionNumber theo nt_getCamp, không theo curCamp PK.300/310->320+1000EXP;320/330->340+1000EXP. Truyền nhân ở các map đã cóNPC37/176:340/350->360+5000EXP. Chủ tiền trang chỉ Lâm An176:360/370->380+5000EXP. Không có vật phẩm mới ở các bước này. Stage và update optimistic hiện có chặn replay/race; không ghi tài khoản thật để kiểm. Các callback thưởng được chạy trực tiếp từ Lua nguồn để đối chiếu. Đã sửa nhận diện tên script Võ Lâm Truyền Nhân bị ký tự hỏng ở onTalk; bước340/350 ưu tiên nhiệm vụ, còn lại mở chức năng Phúc Duyên có sẵn.

Bằng chứng: backend/test/so-nhap-thanh.mjs đạt đủ10phái*3NPC,4stage/resume mỗi nhánh, thưởng native, sai map/phe, srv.vt, replay và hai yêu cầu đồng thời chỉ1lần thưởng; đã đưa vào runner toàn suite. nhapphai/chuanhoa58 đạt. Hội thoại59script/96lựa chọn0lỗi;8module Chromium đạt. tools/kiem/lam-an.mjs mở trang thật không đăng nhập: zone176 đã merge,909776ô đi được,7NPC trong cùng vùng, đường guide->bank10điểm,4tile trong khung nhìn tải thành công/0hỏng,mini đúng kích thước,0pageerror. Ảnh docs/CHUAN-HOA/lam-an176.png kiểm nền/vật thể và điểm NPC (nhãn đánh dấu kiểm thử, không phải ảnh nhân vật NPC). Chưa kiểm nhấp chuột xuyênsuốt chuỗi nhiệm vụ bằng nhân vật thật. Publisher --kiem đạt, chạy lại không lệch dữ liệu. Hai review độc lập đã tìm và sửa lỗi đảo phe và kiểm resume ảnh, sau sửa APPROVE.

Toàn suite mới53nhóm đạt/4trượt: lichsu,luat,phong,smoke; gioihan vàviemde hiện đã đạt trong workspace có người khác cùng sửa. Không đổi baseline hay nới kiểm tra. Chưa khẳng định cảsuite đạt.

Tiếp theo: hoàn thiện thợ rèn380/390->400 (áo nam/nữ, thuộc tính native mức7, durability14),400/410->420 (trạng thái441/64800frame,+2000EXP), thưởng túi thư420/430 và các nhánh tiếp; hoàn thiện các chức năng/NPC thành còn thiếu, map80/162, toàn tuyến luyện cấp và kiểm chứng drop/trang bị tổng quát. Map luyện công vẫn giữ mục tiêu thu gọn đúng dữ liệu nguồn. Mục tiêu tổng thể còn mở.

## Áo giáp thưởng Sơ nhập và thợ rèn Lâm An (14/11/2026)

Đã nối Uworld1000_repair từ jiaoyutasknpc.lua: role thoren/map176,380/390->400, không EXP; namarmor:1(detail2/part0/lvl1), nữarmor:91(detail2/part9/lvl1), hệ theo nhân vật[2,3,1,4,0],luck255,magicLevels[7], độ bền hiện tại14 đúng SetCurDurability. Bộ sinh trang bị mở đúng hai áo này, không nới cho mọi mức/loại vật phẩm. Công cụ so-nhap-trang-bi.mjs lấy trọng số armor từ cột14, hàng mức<=7, giữ vũ khí/dây chuyền ở mức<=2; tổng5món/108hàng. Vẫn gieo7base roll trước khi gieo dòng, giữ giới hạn thuộc tính/21lượt native. Thuộc tính đầy đủ3tham số giữ pcReward, d dùng tham số thứnhất theoquyước hiện có củaweb.

Nguồn kiểm độc lập: docs/CHUAN-HOA/starter-armor-probe.gdb và starter-armor-native.txt,320mẫu (2giới*5hệ*32seed), dùng GDB inferior riêng dừng tại main tại /tmp/jx-item-probe, chỉ khởi tạo KItemGenerator, không attach hay chạy vòng game của server đang hoạt động. Cả320mẫu khớp JS ở loại/cấp/hệ/thuộc tính và cả3tham số. Corpus240mẫu vũ khí/dây chuyền cũ vẫn đạt. SHA256 armor004=3d5a2d0a938151f5c1aa9fc0f4537f5d416d746262750808f483268b987df657; magicattrib004=d034553c306d6d8844ea0ecfe946722f3e84a46289d2332a18583e91ad9e77ee; ELF=0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900. Tất cả trùng Windows nguồn và WSL tại thời điểm kiểm.

Publisher phat-hanh-lam-an.mjs thêm3thợrèn từ region_s, đúng NpcResType:template199 và2NPCtemplate197. Tổng10NPC đã nối ở LâmAn; không tự mở shop1 hoặc shopkhác khi chưa kiểm xong bảng bán/điều kiện. Menu thợrèn chỉ mở nhiệm vụ và ghi cửa hàng còn đang làm. Ba NPC nằm trong vùng liên thông client; browser kiểm10NPC đạt. Chức năng sửa đồ web thực tế bị tắt trong windows._sua() và backend/thanh.js, nên đã sửa lời thoại: có thể nhận áo nhưng không hứa thao tác sửa đã hoạt động. Chưa thay quyết định G0 về hao mòn/repair toàn cục; muốn hoàn thiện cần đối chiếu GetRepairPrice native và giữ độ bền do server quản lý. Có symbols KItem::GetRepairPrice và Script_GetRepairPrice trong ELF, đây là điểm khảo sát tiếp theo.

Mở rộng backend/test/so-nhap-thanh.mjs chạy callback Lua Uworld1000_repair cho10tổhợp giới/hệ, đối chiếu AddItem arguments/SetCurDurability và stage400 ở cả380/390; túi đầy không ghi bất kỳ phần thưởng/trạng thái nào; replay và2request đồng thời chỉ1áo. Thêm so-nhap-ao vào runner,320mẫu đạt;240mẫu cũ/chuanhoa58 đạt. Hội thoại60script98lựa chọn0lỗi, publisher--kiem đạt, Chromium10NPC cùng vùng/4tile0hỏng/0pageerror đạt. ReviewJS và code độc lập đạt, finding lời hứa sửa đồ chưa có đã sửa trước bàn giao.

Toàn suite54nhómđạt/4trượt:lichsu,luat,phong,smoke, không đổi baseline. Bước400/410->420 và trạng thái441/64800frame vẫn chưa nối; không trao trạng thái hình thức khi chưa có cơ chế may mắn/drop tương ứng. Sau đó cần420/430túi thư, các NPC/thành còn thiếu, và tiếp tục mục tiêu map luyện công thu gọn/cấp quái/drop toàn tuyến. Mục tiêu tổng thể giữ mở.

## Sửa áo Sơ nhập tại thợ rèn Lâm An (14/11/2026)

Khảo sát tiếp KItem::GetRepairPrice(0x806f0a0) cho thấy engine ưu tiên Script_GetRepairPrice(0x806ef10), trỏ tới script/item/repairitem.lua hàm get_repair_price; không dùng công thức dự phòng trong disassembly để thay thế Lua. Chất lượng0 tính price*ItemPriceScale/100*(max-current)/max*(MagicPriceScale+sumMagic)/MagicPriceScale, các phép chia số thực, chuyển int ở cuối. abraderate.ini hiện50/16. GetTotalMagicLevel cộng6mức đầu vào, khác số dòng xanh thực tế và khác mức của dòng được chọn. Lưu disassembly/chỉ dẫn chuỗi ở docs/CHUAN-HOA/starter-repair-engine.txt.

Mở rộng probe áo với ARMORMETA320dòng: GetPrice=100 cho cả2áo, tổng cấp magic=7, độ bền gốc/tốiđa=15nam/20nữ. Giá100 khác giá50 từ bảng client cũ nên không lấy ItemDB.base.price để tính tiền tại NPC. so-nhap-trang-bi.mjs giờ sinh price004 và cấu hình repair50/16. backend/src/so-nhap-sua-ao.js chỉ tính cho armor:1/91 có pcReward version4/luck255/levels[7], độ bền nguyên hợp lệ và chưa đầy. Dùng max cố định từ base type31. Chưa mở công thức suy đoán cho các đồ khác, vàng, tím hoặc đồ đã giảm max durability.

Nối dịch vụ thực vào rolethoren/map176, viec=sua:<UID> qua API Sơ nhập hiện có. NPC đọc áo đang trong túi hoặc đang mặc của bản nhân vật server; không lấy vật phẩm, giá, độ bền, số tiền từ request. Kiểm bước hiện tại và map srv.vt ưu tiên như nhiệm vụ; trừ đúng lượng và phục hồi max15/20 trong cùng update optimistic. Không tăng EXP hay tiến task1000. Áo đã đầy từ chối, gọi lại không trừ thêm,2request chỉ1thànhcông. Response trả equip nếu sửa áo đang mặc. Menu NPC có nút Sửa áo Sơ nhập, hiển thị rõ độ bền/phí cho từng món. Sửa áo nam14->15 giá4lượng; nữ14->20 giá21lượng theo Lua thực. Các dịch vụ sửa toàn bộ trang bị và hao mòn toàn cục vẫn chưa mở; lời thoại ghi rõ phạm vi áo Sơ nhập.

Bằng chứng: backend/test/so-nhap-sua-ao.mjs chạy chính get_repair_price Lua với metadataELF cho320áo*mọi mức độbền hiện tại0..max-1=5600giá; cả5600khớp. Kiểm đủđộbền, sai loại, mấtmetadata, sailevels, độbền âm/lẻ/khôngcó đều từchối. Cityintegration so-nhap-thanh kiểm nam/nữ*túi/đangmặc,menu khôngghi DB,tiềntrừđúng,maxđúng,task/EXPkhôngđổi,thiếutiền,saimap/srvmap/NPC/UID,replay,race đạt.320mẫuáo và240mẫu trangbị cũ vẫn đạt. Hai reviewer độc lập sourcefidelity/JSsecurity đều APPROVE. Chromium10NPC điđược/4tile0hỏng,8module0pageerror đạt. Publisher--kiem vàhộithoại60script99lựa chọn0lỗi đạt sau thêmnút dịch vụ.

Toàn suite54nhómđạt/5trượt:lichsu,luat,sannhim,phong,smoke. sannhim chạyriêng táihiện sn-quota-required rồi fixture thiếuquái; khu vực sănnhím không sửa trong milestone này, workspace vẫn có công việc khác song song. Không nới điều kiện hay cập nhật baseline để làmxanh. Không coi toàn suite đạt.

Tiếp theo giữ nguyên:400/410->420 cần trạng thái441 thực sự có tác dụng maymắn/drop,420/430túi thư,các NPC và thành còn thiếu,bộ sinh/đối chiếu drop tổngquát và toàn tuyến map luyệncông thu gọn. Mục tiêu chưa hoànthành.

## Cấp và loại phụ trang bị rơi theo native (14/11/2026)

Khảo sát để nối trạng thái may mắn441 phát hiện đường rơi trang bị thường/tinh anh còn dùng chonMon lấy cấp yêu cầu gần cấp quái và tự bốc Particular, đồng thời C.xanh15%/soDong1..3. Không trao441 hình thức khi đường gieo thuộc tính còn khácnative. Đợt này sửa phần cấp và Particular trước, giữ nhiệm vụ400/410 chưa tiến420.

Nguồn disassembly docs/CHUAN-HOA/drop-generator-engine.txt, gGenRandomItem0x8094c40. Cấp món: nếu dòng có min/maxkhôngâm thì chọn đều trong khoảng dòng; nếu không, từ(level-1)/MinItemLevelScale+1 và(level-1)/MaxItemLevelScale+1, chia nguyên, sắp hai đầu, kẹpMinItemLevel/MaxItemLevel của bảng, chọn đều bao gồm hai đầu; kết quả cuối kẹp1..10. Tham số cấp là KNpc.m_Level: LoseSingleItem đọc this+0x20 rồi truyền thẳng vào gGenRandomItem; gdb &((KNpc*)0)->m_Level xác nhận0x20. Lưu caller ở drop-lose-item-engine.txt.

Bằng chứng độc lập docs/CHUAN-HOA/drop-level-probe.gdb/drop-level-native.txt:2400mẫu gồm cấpquái1..150*8seed*2mode (scale20/10/bounds1..10 và override3..8). Inferior riêng dừng main; patch bộ nhớ riêng để trả kết quả ngay sau clampnative, không tạo vật phẩm/world và không attach tiến trình server sống. Lần thử breakpoint trong callGDB thất bại, không dùng kết quả đó; corpus cuối2400dòng từ earlyreturn hợp lệ và tất cả so khớp JS. Không sửa file ELF trên đĩa.

tools/chuan-hoa/drop-cap-do.mjs --sinh lấy660dòng trang bị004 vào catalog(detail,particular,itemlevel)->keyclient, đồng thời giữquality/min/maxoverride của23bảng nguồn. Không suy đoán Particular bằng chọn ngẫu nhiên trong cùng loại. backend/src/drop-cap-do.js tính cấp và chọn đúngkey; chỉ nhận tham chiếu dòng thuộc bảng gốc vừa đượcweightedchọn, chỉquality0, không bốc lại khi thiếu client/loại. backend/trangbi roiTrangBiNguon nối vào nhip nhánhweighted quái thường vàtinh anh. Nhánhfallback boss/nhiệmvụ vẫn giữ hànhvi cũ, chưa tuyên bố đồng bộ. Gieo dòng xanh trong roiTrangBiNguon vẫn dùngC.xanh/gieoDong cũ; số dòng/thuộc tính/hệ/trangbị tím-vàng còn cần native, không coi tất cả trangbị/drop đã chuẩn.

Review tìm thấy chỗ gọi banđầu dùng mobLvl bị kẹp theo cấp nhân vật+10 (phục vụ EXP) thay vì lvThatcấpquái đãxácthực. Đã sửađầu vào generator thànhlvThat; metadata m củađồ hiện vẫn theoquyước cũ đểkhônggộp thayđổi. Thêm regression qua API thật trong chuanhoa:hero60hạquái75, végradecao nhất phải ra meleeweapon:8 (range4..8); nếu dùnglevel70cũ chỉ ra7(range4..7). Testđã REDtrướcfix/GREENsaufix. Tỉ lệ chọn dòng/khôngrơi/tiền khôngđổi; không bốc lại thêm để bù dòng không hỗtrợ.

Kiểm backend/test/drop-cap-do.mjs2400native samples+toànbộcatalog/override so lại nguồn+giữParticular/saimap/dònglạ/badscale đạt; chuanhoa58đạt gồm regression callsite vànhặttrangbị. Toàn suite trước fix callsite56nhómđạt/4trượt:lichsu,luat,phong,smoke; sannhim hiện đã đạt trong workspace cùng sửa. Saufix đã chạy lạichuanhoa58/native2400đạt, không cần chạy lạitoànsuite chỉ vì lỗiđầu vào đã có regression cụ thể. Hai reviewer độc lập APPROVE saufix. Mục tiêu toàn bộmap/NPC/cấpquái/drop vẫn cònmở.

## Bộ sinh thuộc tính thường v4 cho đồ rơi (14/11/2026)

Đã thay C.xanh15%/gieoDong của nhánh quái thường và tinh anh có bảng nguồn bằng Gen_Equipment/Gen_MagicAttrib v4. tools/chuan-hoa/trang-bi-native.mjs sinh660mẫu thuộc10loại,292hàng có trọng số dùng được và bảng giới hạn từ settings/item/004. Cả660mẫu có7base slot cố định (không có khoảng base thay đổi), nhưng vẫn phải tiêu thụ đủ7lượt RNG trước thuộc tính. Backend/trang-bi-native.js giữ LCGunsigned32, ngưỡngtrunc(Random(1m)*100/(100+luck*10)), lọc pre/series/cấp/trọngsố, chọn đều ứng viên, khôngtrùngtype, gieo đủ3tham số, kiểm strictbounds vàthửlại21lượt/random100. Type139 bị magicattrib_limit0..0 cấm hoàn toàn: giữ hàng trong quátrình chọn/reroll, chỉ dùng key nội bộ native139, không bỏ hàng để làm lệch RNG và không xuất vào vật phẩm hợp lệ.

Bằng chứng đầy đủ docs/CHUAN-HOA/equipment-native-probe.gdb và equipment-native-output.txt:7920mẫu=660món*3mức luck0/10/50*4seed, ngũhành luânphiên0..4,4/5/6magic inputslot. Chạy inferior riêng dừng main trong /tmp/jx-item-probe, không attach hoặc tiếp tục game loop server sống. Toàn bộ7920mẫu khớp từngtype và3tham số của mọi dòng. 12bảng004 (10loại +magicattrib +limit) đều trùng SHA256 giữa Windows nguồn và WSL, lưu equipment-source-hashes-windows.txt/linux.txt. Fixture tạm từngphần đãxoá sau khi corpus hoàn tất. Các corpus240Sơnhập/320áo vẫn được runner kiểm riêng.

GGenRandomItem default sinh ô phép bằng random(4)+3 rồi gán cho slotindex<=vé: số ô đầu vào4,5,6,6; đây chưa phải số dòng thực tế chắc chắn xuất hiện, vì chọn thuộc tính có thể dừng sớm/ra trắng. Đã kiểm1200packet mẫu (level1..150*8seed) bằng drop-magic-slots-probe.gdb/drop-magic-slots-native.txt, patch bộnhớ inferior riêng ngay trước KItemSet::Add để trả mã của slot3/4/5, không tạoitemworld. Testdrop-cap-do chạy cả1200ô và2400cấp mẫu native. Không dùng MagicRate1 để đoán thành15%đồ xanh. Các dòng hiện tại của normalquality0 không có overrideMagicLevel; nonzeroEnchasableRate của normal nếu xuất hiện sẽ làm côngcụ sinh dừng thay vì nhận như đồ thường.

Phát hiện quantrọng khi review: ban đầu truyền k[4] của client vào core, cho phép client chọn hệ món rơi. Đã bỏ tham số đó khỏi roiTrangBiNguon; nguồn hệ template được trích từ npcs.txt vào drop-cap-do.json,94template hiện đều cố định:40Kim/14Mộc/16Thủy/11Hỏa/13Thổ, không có template-1 trong phạmvi này. Món lấy overrideSeries của dòng nếu có, nếu không lấy template nguồn. ChonMonNguon còn kiểm map/moblink trước khi đọc bảng tinhanh. Không chấp nhận k[4] để quyết định hệ/phần thưởng. Regression qua API thay riêng claim588 từ0thành4, đồ vẫn hệKim0; đã REDtrước/GREENsaufix. Nếu sau này thêm template ngẫu nhiên, nhánh server tựgieo chứ không lấyclient; cần hệ thống spawn authoritative để giữ tươngquan với quái hiển thị, chưa tuyên bố phần đó đã làm.

Nhip truyền lvThat (đã xác thực cấp map) vào generator; Metadata m hiển thị vẫn theo quyước kẹp cũ. ThemDat giữ s vàpcNative gồm version/seed/luck/mức6ô cùng toàn bộ3tham số; nhanMon giữ nguyên khi nhặt. Chuanhoa58 kiểm đầy đủ ground->bag và không giả hệ bằng request. Có thể ra trắng hợp lệ. Core cấp660mẫu là nguồn004; biểu diễn/áp dụng thuộc tính trong client vẫn theo quyước d=[key,v1] cũ, cácv2/v3 có giữ metadata để tiếp tục hoànthiện tácdụng chi tiết, không khẳngđịnh toàn bộcombat đãnative.

Luck hiện truyền0 ở nhánh rơi, chưa cấp441 hoặc tiến400/410->420 khi chưa xác minh vòng đời và cách giữ trạng thái native. Các nhánh fallback boss/nhiệmvụ/Sátthủ còn dùng hàm cũ, vàng/tím/khảm và thưởng đặc biệt chưa coi là đồng bộ hết. Không thay trọng số chọn dòng/tiền/khôngrơi. Hai reviewer độc lập APPROVE sau sửa đầu vào hệ client. Toàn suite57nhómđạt/4trượt(lichsu,luat,phong,smoke); log native-equip-suite.txt. Mục tiêu tổng thể mapthành/NPC/chuỗi nhiệm vụ/toàn tuyến luyệncông vẫn mở.

## May mắn441, bước400–420 và checkpoint nhánh riêng (14/11/2026)

Đã nối thợrèn400/410->420,+2000EXP và trạngthái441cấp1,+10maymắn/64800frame=3600giây online. Testchạy trực tiếp Uworld1000_luck2 và skill/special/tianshanyulu.lua đểđối chiếu thưởng/thuộctính; không tin giátrị/luck client tự khai. Lưu npcStates441.untilOnline theo srv.totalOnlineSeconds; nhip dùng cùngphần tăng đồnghồ đượcghiNhip kẹp10giây khi xétđãhếthạn tại thờiđiểm kill. Offline không trừ thêm giờ. nvPUT giữ npcStates/srv, bỏ npcOnlineSeconds (bản tóm tắtUI) khỏi dữliệulưu. Tạo nhânvật production không nhậntrạngthái giả; đường TEST_MODE nạp fixture vẫn theo thiết kế riêng.

Bằngchứng lifecycle: LuaAddSkillState4tham số có tham sốthứ5mặcđịnh0; g_AddSkillState mode1 ghi thời gianthuộctính/timer và save mode1; SavePlayerStateList mode1 lưu frame còn lại, mode2 mới đổi thành epoch. Lưu luck-state-engine.txt/luck-add-state-engine.txt/luck-state-effect-engine.txt. Ràsoát thêmDoRevive: gọi ClearStateSkillEffect(0,1,0,1); nodetrạngthái+0x16c giữ cờ cuối cùng của SetStateSkillEffect, cờ này từ tham số Lua thứ5(default0). Vì vậy441không được giữ khi hồi sinh. Đã gọi clearNpcLuck chỉxóa441 trong nhánh hồi sinh nhip; testchết/hồi sinh đạt. Lưu luck-death-engine.txt/luck-revive-engine.txt; không suy luận giữ qua chết chỉ từ cờ save.

DropLuck cộng hiệuứng441 và lucky_v trên đồ đangmặc theo cùngsoKich/coTacDung dùng ởclient, bỏ đồ hỏng; hệ tươngsinh mới kích dòngẩnmaymắn. Không lấy state.value của client để tính+10. Nhánh rơi thường/tinhanh dùng giátrị này thật khi gọi Gen_Equipment v4; testAPI cho thấy pcNative.luck10 lúc còn hiệu lực và0khi đãhếthạn. Các nguồnmaymắn khác/buffconsumable/đồngđội vẫn còn cần ràsoát tổngthể, khôngtuyênbố đủmọinguồn như native. UI hiển thịsốgiâycòn lại và chỉsố luck+10; dùng iconvậtphẩm ms72ThiênSơnBảoLộ cósẵn, không lấy ds67 vì bảngUIđangđánhkey67 làCửuThiênCuồngLôi dùStateSpecialId nguồn là67. Chromium xácnhậnhelperactive3600/expirednull; iconnguồn tồn tại vàmodule8khôngpageerror. Chưa kiểm chuột xuyênsuốt tuyến bằngtài khoản thật.

Kiểm npc-luck source/clock/expiry/activehiddenluck/UIhelper đạt; so-nhap-thanh reward2000/resume400/410/replay/race/realcreation/PUTgiả trạngthái/clock đạt; chuanhoa58 gồm dropactive/expired/mintedmetadata/forgedseries vàclearrevive đạt. Corpus7920trangbị,2400cấp/1200ô vẫnđạt. Hai reviewer độc lập APPROVE, gồm ràsoát lifecyclecờrevive. Toàn suite cuối58nhómđạt/4trượt(lichsu,luat,phong,smoke), lognpc-luck-suite.txt. Trong lúc làm có4kiểmthuốc báo thuoc-phien ởworkspaceđangsửasongsong; lầnchạycuối chuanhoa58 đã đạt, không nới kiểmphiên thuốc.

Người dùng yêu cầu chốtphase trênmộtnhánh riêng rồi tiếptụcgoal. Khi kiểmđầu thưmục chưaGit; côngviệcaudit songsong sauđó đãkhởitạo sourcebaselineea220a0 trênnhánhaudit/sn-mcv-combat-budget. Đãgiữ nguyênnhánh/edits đang làm của audit, tạo worktree E:/ALL JX/NEWEST/.codex-worktrees/server1-map-npc-drop trênnhánhphase/server1-map-npc-drop từbaselineđó. Nhánhphase chỉchép mã goal/JSONcatalog/côngcụ/testtậptrung/bằngchứng cầnthiết, không chépcácsửa combatbudget đangdở. Bitmapmedia2.2GB,tàikhoản,credentials,SQLite vàcache khôngđưa vàoGit; xemREADME-CHECKPOINT.md. Nămkiểmđãchạylại ngaytrongworktree mới: npc-luck,cityquest,native7920,drop2400/1200 vàchuanhoa58 đềuđạt. Mụctiêutổngthể vẫn mở, tiếptheo túithư420/430 vàcácmap/NPC/nhánhdropcònthiếu.
## Túi và thư Long Ngũ, kết thúc Sơ nhập (14/11/2026)

Triển khai trên worktree nhánh phase/server1-map-npc-drop, tiếp sau checkpoint9c9e9d7; không sửa nhánh audit đang chạy trong WEB VERSION. Ba hướng dẫn viên ở đúng map/phe nhận trả420/430 khi main1001/1002/1003<10: cấp ms131,20000EXP,progress183/186/189=10,task1000=440. Nhận lại khi440,main<10 và không còn túi chỉ cấp túi/progress10, không thêmEXP. Replay và hành trang đầy giữ nguyên dữ liệu.

Mở túi chạy theo thứ tự pack.lua:183 trước186 trước189, không đoán theo phe. Nhận ms132+qk455,ms133+qk456 hoặc ms134+qk506; progress20; chỉ440 mới chuyển task1000=1000. Đọc ms132/133/134 luôn tiêu một thư theo return0 của Lua; chỉprogress20 mới chuyển30 và nâng main tối thiểu10, hiện nguyên văn thư đã giải mã với tên nhân vật. Qk giữ trong túi cho bước giao thư. Bằng chứng engine ăn vật phẩm/script: item-use-engine.txt,item-script-use-engine.txt,item-script-core-engine.txt. Không cho bán7món nhiệm vụ để tránh giá fallback20 của web và vòng nhận lại túi.

Đã sửa tình huống UID túi bị tái dùng cho thư mới: không tái dùng UID vừa tiêu và yêu cầu khóa món khớp request khi sử dụng7món này. Hai request mở đồng thời chỉ một thành công; không biến request mở cũ thành đọc thư mới. UI gửi khóa món, chỉ cập nhật/hiện thư nếu vẫn đúng nhân vật ban đầu. Công cụ so-nhap-thu.mjs sinh catalog7món và nội dung3thư trực tiếp từ settings004 + Lua nguồn; giữ kích thước, icon, mô tả và công dụng. Ba PNG taskobj075/090/091 được giải mã frame0 từ SPR client gốc qua gamefs/Spr, lần lượt24x24,22x23,23x24; version riêng3icon nhỏ cần cho phase, không đưa media lớn vàoGit.

Kiểm14nhóm tập trung trong worktree đều đạt: npc-luck,so-nhap-thanh,so-nhap-thu,so-nhap-skill,so-nhap-trang-bi,so-nhap-ao,so-nhap-sua-ao,nhapphai,npc-join-ui,drop-weighted,drop-cap-do,drop-catalog,trang-bi-native,chuanhoa(58kiểm). Chromium nạp ItemDB từ chính worktree qua route chỉ đọc:7món hiện đúng,7icon decode được,4món có hành động dùng. Kiểm ranh giới59ô->60ô và60ô rollback; thư ngoài progress20 vẫn tiêu nhưng không đổi task/hiện nội dung. Hai reviewer JS và nguồn native APPROVE, không còn finding. Không tuyên bố toàn suite hoặc tuyến người chơi thật đã chạy ở phase này.

Còn mở: nhánh legacy guide main>10 tại420 chưa nối; tiếp nhận thư ở Mạc Sầu/Đại Lý, Phó Nam Băng/Biện Kinh, Vân Nhi/Chu Tiên Trấn và nhiệm vụ tiếp theo chưa hoàn thiện. Toàn mục tiêu map thành/NPC/map luyện gọn/cấp quái/droprate tiếp tục hoạt động.
## Phó Nam Băng nhận thư ở Biện Kinh (14/11/2026)

Tiếp tục sau commit7d6b6cb. Thêm /api/long-khi cho bước giao thư1002 của Phó Nam Băng, chỉ phạm vi10/20->20 khi mở đối thoại và callback20->30. Công cụ long-khi.mjs thực thi funanbing/middlefinish1 trong master/zhongli/zhonglitasknpc.lua để sinh nguyên văn hội thoại, callback, mãqk456,5000EXP và thông báo lên La Tiêu Sơn đánh Ninh Tướng Quân. Callback nguồn không đòi camp hay kiểm còn thư, nên web cũng không tự thêm điều kiện ấy; có thư thì xóa1, không có vẫn đúng tiến độ callback. Chỉ cho bước20 với buoc20 và đúngmap37; vị trí srv ưu tiên hơn viTri; CAS giữ thưởng đúng1lần khi request đồng thời. Task1000 không đổi.

Bản ghi NPC nguồn được đọc trực tiếp server1/pak/maps.pak, region106/98:tpl376,x54467,y101087,script汴京_路人11傅南冰对话.lua, trùng mapnpcs; bằng chứng funanbing-region.json. UI chỉ can thiệp Phó Nam Băng ởmap37 và1002=10/20/30, các nhánh sau vẫn ngoài phạmvi này. Giữ bước20 khi đóng cửa sổ, mở lại có thể giao tiếp; task30 chỉ nhắc mục tiêu tiếp theo, chưa tuyên bố Ninh Tướng Quân đã hoạt động.

Review bắt được2lỗi làm UI chưa tới API dù testbackend đạt:zoneNpcs bỏtpl và tênflushhelper không tồn tại. Đã sửa nhận diện đúngscript NPC được giữ qua conversion và dùng Net.flush hiện có. Thêm long-khi-ui.mjs thực thi chính zoneNpcs/hook/longKhiGoi trong VM: NPC chuyển đổi không cótpl vẫn tớiAPI, callback dùng bước20, không nhận response sau đổi nhân vật, mapkhác không mở. APItest kiểmresume10/20,5000EXP,xóa1thư,replay/race,saimap,srvmap, không tự thêm camp/itemgate. Támnhóm tập trung chạy sau sửa đều đạt (long-khi,long-khi-ui,so-nhap-thanh,so-nhap-thu,npc-luck,nhapphai,npc-join-ui,chuanhoa58), các moduleJS đổi đều qua kiểm cú pháp. Hai reviewer xác nhận sửa lỗi và APPROVE. Không coi VM là kiểm thử chuột toàn tuyến bằng tài khoản thật.

Còn tiếp tục: quái Ninh Tướng Quân và bước chiến đấu40/50, Mạc Sầu/mapĐạiLý162, Vân Nhi/ChuTiênTrấn, thànhDươngChâu80, cácNPCchức năng và nhánhdropđặcbiệt. Mapluyện vẫn ưu tiên hình học thu gọn, đúng cấp/map/quái/drop; mục tiêu tổng thể vẫn hoạt động.
## Ninh Tướng Quân: dữ liệu nguồn trước khi nối encounter (14/11/2026)

Lượt goal trước đã tạo thay đổi thực tế và commit7555974 cho Phó Nam Băng; phân loại là progress. Lượt này đối chiếu phần tiếp nối, không thu hẹp mục tiêu tổng thể thành một nhiệm vụ riêng.

Thêm công cụ long-khi-quai.mjs và catalog backend/src/long-khi-quai.json làm đầu vào encounter. Đọc đúng bản ghi autoexec.lua bằng Lua table:template678,cấp30,map179 La Tiêu sơn,sourceXY65056/88160,script enemy_ningjiangjun.lua. Cấp quái thường của map179 là25 nhưng NPC nhiệm vụ có cấp30 riêng, không được kẹp xuống25. Template hệThủy2,camp5,enemy017. GetNpcKeyData task_goldennpc.lua trả máu5000,EXP0,chínhxác270,né330,sátthương34–34; hồi30,kháng[80,14,-12,14,14],trần95. Bốn ô chiêu165,cấp[10,18,18,18]. Treasure0 và DropRateFile trống: không dùng fallback rơi đồ/EXP của quái thường cho NPC này. Catalog chưa đăng ký678 vào đường kill hiện tại để tránh mở một mã quái mới mà vẫn đi nhầm thưởng bãi.

Chạy nguyên OnDeath + master/lib_setmembertask.lua + task_award_extend.lua bằng Lua: người giết phải có1002=30 mới gọi xét tổ đội; solo chuyển30->40,20000EXP; tổ đội xét từng người, chỉ task30 mới chuyển40/nhận thưởng, không thêm điều kiện map/khoảng cách mà nguồn không có. Trường hợp người giết ở20 thì thành viên30 cũng không được hưởng. PlayerIndex khôi phục sau vòng thành viên. AddExp_Skill_Extend(20000) gọi Add120SkillExp(floor(20000/2))=10000, không phải cộng20000 vào độ luyện thường. Test long-khi-quai.mjs bao phủ các nhánh này và đối chiếu stats/cấp/skill nguồn. REDcommitd0cc60b ghi kiểm thất bại do chưa có generator; sau sinh catalog kiểm GREEN. Ba kiểm long-khi-quai,long-khi,long-khi-ui và cú pháp generator đều đạt; hai reviewer dữ liệu/JS APPROVE.

Đọc thêm engine ELF offline, bằng chứng add120-skill-exp-engine.txt và lua-addnpc-engine.txt. AddNpc arg6 ghi bool vào offset0x1738, không được hiểu nhầm thành hệ0 theo cột7 của bảng autoexec; không gán ý nghĩa cờ khi chưa xác minh tên trường. KPlayer::Add120SkillExp kiểm task2463 là mã chiêu hợp lệ1..1999, task2464/2465 là bộ đếm/ngày; có giới hạn trong g_SkillManager rồi gọi KSkillList::AddSkillExp với magicattrib73. Vì vậy không được tự đổi10000 thành số lần luyện GH.luyen của web. Chưa hoàn tất chuyển hàm này hoặc thử native corpus, không tuyên bố đã áp dụng EXPchiêu120 thực tế.

Phần tiếp theo còn bắt buộc: sinh encounter678 trên web với cấp/chỉ số nguồn và vị trí phù hợp map gọn; máy chủ xác minh damage/death theo instance; ghi tiến độ/thưởng solo và tổ đội đúng một lần; nối EXPchiêu120 theo engine; tiếp tục thoại40/50 và thưởng prize1/state509 theo nguồn. Catalog và corpus ở đây mới là bước chuẩn bị, chưa có boss hoạt động để người chơi đánh. Các map thành/NPC/chức năng còn thiếu cùng các nhánh drop đặc biệt của mục tiêu tổng thể vẫn mở.
## Hệ quái sinh phía client theo template server1 (14/11/2026)

Lượt trước có progress thực tế:666b07a thêm catalog/corpus Ninh Tướng Quân. Tiếp tục kiểm encounter đã xác minh offset0x1738 của KNpc là m_bRemoveWhenDeath qua debugtype ELF; AddNpc arg6=0 giữ NPC để hồi sinh, template678 ReviveFrame270=15giây ở18FPS. Chưa nối boss vào gameplay hoặc thưởng120, không có tuyên bố hoàn tất encounter.

Trong đường sinh dùng chung phát hiện World.spawnMob luôn lấy mapSeries ngẫu nhiên, dù94template quái thường nguồn đều có hệ cố định và generator trang bị rơi máy chủ đã dùng hệ template. Đã sửa mặc định lấy P.mobstats.mobs[id].series khi0..4; -1 hoặc thiếu metadata mới rơi về mapSeries, opt.series của encounter/trạng thái máy chủ vẫn ưu tiên. Không đổi lựa chọn template/cấp/bảng rơi. Testquai-sinh-nguon chạy chính World.spawnMob cho94template*2thường/tinhanh=188case; đối chiếu hệ với npcs.txt và npcSeries nguồn; ép random4 để RED chắc chắn chứ không kiểm may rủi. Có kiểm map179 autoLevel25, overridecấp30/hệ2 và nguồn-1random. REDcommit6ac652f, GREEN188case và cú phápWorld đạt. Hai reviewer JS/native APPROVE. Bãi chung hiện còn nhánh server sinh hệ ngẫu nhiên, tiếp tục sửa riêng để cả hai loại bãi khớp nguồn.
## Hệ quái bãi chung theo nguồn (14/11/2026)

Đã nối QUAI_CHUNG.sinh với npc-series.json sinh từ settings/npcs.txt. Catalog2550template có Series0..4/-1 rõ ràng, lưu SHA256 nguồn; bỏ ôtrống vàSeries5 thay vì đoán thành một hệ chiến đấu. Tất cả190template đang được45profile bãi chung dùng đều cố định0..4. Server bỏ hệ client khai, lấy hệ template; chỉ nguồn-1 mới random, thiếu/khônghợplệ từ chối sinh. Không đổiHP/EXP/drop/giới hạn/số lượng ở phase này. REDa4eae36 bắt map2/template12 hệ3 sai nguồn2; GREEN258cấu hình quái thường/thủ lĩnh đều khớp hệ và không lấy cấp199client giả.

Hai reviewer APPROVE. Kiểm188spawnclient và258spawnserver/catalognative đạt. Mượn nguyên bản4fixture qc-authority,qc-permission,qc-combat,quaicung từ workspace chung vào worktree để chạy với backend nhánh này (không thay fixture, không stage chúng): quyền chủbãi, chống template/HP/cấp giả, creditboss, spam/elapsed budget, chiaEXP và thưởng1lần đều đạt. Đây là kiểm tập trung, không thay cho toàn suite. Các bản test mượn vẫn là tài sản ngoài checkpoint nhưREADME đã nêu.

Rà tiếp level của45profile phát hiện15map có profile.level theo dải web cũ khác autoLevel server1, ví dụ map75=125 so với95, map140=5 so với15, map205=195 so với85. Bảng bai-cap.json phía backend và maplist.json phía client đã cùng giá trị native; cần đưa bãi chung dùng nguồn này thay vì profile.level. Đây là việc tiếp theo của goal, chưa coi cấp bãi chung đã đồng bộ hết ở commit hệ.
## Cấp bãi chung, nhãn map và chuyển dữ liệu cũ về nguồn (14/11/2026)

Đã dùng bai-cap.json (cùng autoLevel maplist phía trình duyệt) cho QUAI_CHUNG.sinh thay vì profile.level cũ. Corpus đọc trực tiếp settings/maplist.ini mụcList, các khóa NpcAutoLevelFlag/Min/Max:36/45profile có cấp native cố định.15map sai đã sửa:75 125->95;93 115->95;123 85->75;140 5->15;201 185->85;205 195->85;224 75->85;226 105->95;227 135->95;321 145->95;322 155->95;336 165->95;340 175->95;341 65->95;342 65->95.9profile không có autoLevel nguồn giữ cấu hình web hiện tại, chưa tuyên bố native toàn bộ nhóm này. Máu quái mới lấy bảng máu theo cấp đã sửa, vẫn giữ hệ số riêng của chế độ bãi chung; không tự đổi các hệ số đó thành chỉ số native tuyệt đối.

Bổ sung alignZoneLevels sau mergeFullMaps, trước dùng kho map: chỉ cập nhật lo/hi của bãi chính/phụ từ maplist.autoLevel. Do vậy tên cấp, nhóm luyện công, cổng cấp và lựa chọn bãi của Xa phu/Trợ Thủ cùng dùng cấp thật của bộ sinh. Không sửa ảnh/lưới/vị trí, loại map, danh sách template hoặc thành/thôn. Testmap-cap-nguon đọcINI36map và chạy chính xaPhuFn/capVao/moBai từmain:map205 hiện85–85, thuộc nhóm85 và vào được ở100, không còn nhãn/gate185–195; map140 thực sự15 nên không mở sớm ở10 khi thieuCap0.

Dữ liệu quái bãi chung đã lưu cũng cần sửa: QUAI_CHUNG.lay đối chiếu stampSHAnguồn+bounds. Chỉ dọn template thuộc profile nếu sai cấp nguồn hoặc sai hệ cố định; giữ quái hợp lệ cùngHP/sát thương đã đánh. Không trả thưởng cho lần dọn; không sửa qcCho đã kiếm được. Thủ lĩnh chưa bị hạ được hoàn credit để sinh lại đúng một lần, seq tăng tránh tái dùng mã quái; stamp lưu cùng metadata qc-storage hiện có. Corpusmigration kiểm dọn, giữHP, giữthưởng, refund1lần. Cold-storage chạy qcEvent thật với storage giả có transaction: lỗi lưu rollback và không gửiWS sớm; retry xóa đúng hàng quái cũ; khởi động lại không hồi quái sai/không nhân credit/không mấtHP, contribution hoặc thưởng.

REDeb3a6d4 bắtmap75/template155 cấp125sai95; RED06e74dd bắtstatecũ không được dọn; REDcd14cdd cho đườngUIcấp nguồn. Sau sửa,258spawn45map khớp cấp từngmap cónguồn vàmáu theo cấp;258hệserver/188hệclient vẫnđạt. Chromium thực thi World.spawnMob từworktree xác nhậnLaTiêu25/hệKimtemplate vàoverride30/hệThủy, không pageerror. Đây là kiểmmodule, chưaphải toàn tuyến người chơi thật.

Hai reviewer JS/native APPROVE cảserverlevel,migration vàUI; coldtestđã chạy sauđó, khôngđổiimplementation. Kiểmcuối18nhóm đềuđạt:quai-sinh-nguon,quai-chung-he,quai-chung-cap,quai-chung-migrate,map-cap-nguon,qc-authority,qc-permission,qc-combat,quaicung,long-khi,long-khi-ui,long-khi-quai,so-nhap-thanh,so-nhap-thu,npc-luck,drop-cap-do,drop-weighted,chuanhoa58.4fixtureQCcũ là bảnmượn khôngsửa/khôngstage nhưmục trước; khôngtuyênbốtoànsuite.

Goal tiếp tục: encounter Ninh Tướng Quân và thưởng solo/tổđội/chiêu120 chưa nối; mapĐạiLý162/DươngChâu80/ChuTiênTrấn, chức năngNPC cònthiếu và nhánhdropđặcbiệt vẫn cần hoànthiện. Các sửa dùngchung vềhệ/cấp ởlượt này không thay thế các phần cònmở đó.
## Đại Lý162 và Mạc Sầu nhận thư (14/11/2026)

Lượt goal trước883fef5 là progress: đã sửa cấp/hệ vàUI map. Lượt này bổ sung thành còn thiếu, không thu hẹp mục tiêu tổng thể. Mở rộng builder mặc địnhLâmAn bằng --city162/80, giữ hành vi176; đườngmap162 lấy đúng nguồn đã đối chiếu serverMapList và clientWOR:西南南区\大理\大理府, khác tên thư mục scriptNPC là大理府\大理府. Dựng rect[74,89,117,112],16896x9216,879region códữliệu,231tile768,4574objects,633ảnhobject; lưới704x768. Một frameground system/spr/RegionTileDefault.spr không có trong client, renderer để nền mặc định ở phần đó; không ảnh hưởng NPC/đườngđi đã kiểm, không tuyên bố pixel tuyệt đối.

Đã trích75NPC cóscript từmaps.pak server1 và12bản ghiLua map162; snapshotsdai-ly-npc-region.json/dai-ly-npc-lua.json để tiếp tục bổsung đầyđủ. Phase hiện chỉ phát hành5NPC đã nối chức năng:3XaPhu(region tpl393/236/237),VõLâmTruyềnNhân308 vàMạcSầu646(enemy173,autoexec1469/3168*32). Giữ sourceXY/scriptGoc;2XaPhu trênôchặn được dời vài chục điểm native sangôđi được gầnnhất. Không inventNPC tiềntrang hoặc dùng thuốc shop39 thaySale99 của ĐạiLý. Các cửa hàng/sourceNPC khác chưa nối, chưa coi thành đã hoàn thiện toàn bộ.

Publisher phat-hanh-dai-ly.mjs kiểm đúmmap/rect/lưới/ảnh/scriptnguồn vàpathcontainment trước copy; --kiem đối chiếu JSON và từngfile đã phát hành. Chỉ thay bản ghi do publisher quản lý, giữ map/NPC khác. Metadata fullindex thêm c162/kindthành nên vào danh sáchXaPhu hiện có; thành không sinhquái thường. Station dùng title native và3chức năngWayPointFun/StationFun/TownPortalFun hiện có. VLTN dùng scriptglobal cũ, mởthêm map162 choSơnhập340/350->360 đúngNPCsource và kiểmAPI. Hành vi du lịch chung củaweb giữtheocấu hình hiện tại, không tuyên bố mọi mục sựkiện mới củastation.lua đã được hỗ trợ.

MạcSầu: sourceHandoff thực thi mochou/Uworld1001_finish1 từ master/zhengpai/zhengpaitasknpc.lua, lấy nguyênvăn Describe,callback,DelItem455,+5000EXP,task1001=30. Mở10/20->20,đóng cửa sổ vẫnresume được; serverchỉnhậncallbackbuoc20 vàđúngmap162,srv.vt ưu tiên;CASraces chỉthưởng1lần. Nguồn không thêm điều kiệncamp/haveitem nên web không tự thêm. PhóNamBăng giữhànhvivàmap37;idleText lấyriêng từnguồn từngNPC để không dùng nhầm câu củaPhóNamBăng choMạcSầu. UIgenericlongKhiGoi mang đúngnpc/task1001 hoặc1002,cóguardđổinhânvật,VM kiểm từzoneNpcs qua hook tớiAPI vàcallbackMC.

Backendchain kiểm aoyunzong420 nhận20000EXP+túi, mởms131->ms132/qk455,đọcms132->main1001=10,đổi fixture vịtrí tới162 rồigiaoMạcSầu->30:+5000EXP,xóa455,tổng25000EXP,task1000vẫn1000. Đây là integrationAPI với vịtrí fixture, chưa là đi bộ/đăng nhập tàikhoản thật trọn tuyến. Nhiệm vụ chiến đấuMạcSầu647,bước40+ và NinhTướngQuân vẫn chưa nối ởphase này.

Chromium đọc chínhworktree, không tàikhoản:GameMap.load c162,5SPR NPC decodeđược,MạcSầu vẽ đúng;đườngtới3XaPhu có7/6/7waypoint,4574objects nạpđược,4tile khungnhìn nạpđược,khôngpageerror. Ảnhdai-ly-browser.png đã xem trực quan, cócây/nhà/đường/nữNPC đúngnguồn. 11SPR cần cho5NPC được khôi phục từmedia baseline cósẵn, không đưa media baseline lớn vàoGit. Riêng866file mapĐạiLýmới(46,729,764byte) gồm231tile/633ảnhobject/objectsJSON/mini được versiontrongphase để checkout cóđủ tàisản mới;README ghi cách rebuild. Khôngstagecache/tàikhoản/credentials hay2.2GBmedia cũ.

REDd8db6a7 yêu cầumapĐạiLý,RED7c3658f yêu cầuMạcSầuAPI. Sau triểnkhai:23nhóm tập trung đềuđạt(dai-ly,long-khi-dai-ly,long-khi,long-khi-ui,so-nhap-thanh,so-nhap-thu,npc-luck,nhapphai,npc-join-ui,chuanhoa58,quai-sinh-nguon,quai-chung-he,quai-chung-cap,quai-chung-migrate,map-cap-nguon,drop-cap-do,drop-weighted,drop-catalog,trang-bi-native,so-nhap-skill,so-nhap-ao,so-nhap-sua-ao,so-nhap-trang-bi). Python AST/compile vàJSsyntax đạt, publisher--kiem đạt. Pythonreviewer và2reviewerJS/native APPROVE;JSreview bổsungidleText/browsertool cũng khôngfinding. Khôngtuyênbốtoànsuiteđãđạt.

Goaltiếptục:cửa hàngĐạiLý(Sale99 thuốc/16thợrèn/17tạphóa theo nguồn mới),cácNPCcònthiếu,DươngChâu80/ChuTiênTrấn,tuyếnchiếnđấuMạcSầu/NinhTướngQuân,tổđội/EXPchiêu120,cácnhánhdropđặcbiệt. Mapluyệngiữ hìnhhọc gọn,ưu tiêncấp/template/droprate;không chuyển sangphụctạotoàn bộhìnhhọc bãiluyện.

## Dương Châu80 và Sơ nhập tại thợ rèn (14/11/2026)

Dựng map80 từ đường native 中原南区\扬州, rect[82,86,127,109],17664x9216,771region,208tile,5277ground overlays,4543objects,lưới736x768. Còn1frame RegionTileDefault.spr thiếu nhưĐạiLý; không tuyên bố pixel tuyệt đối. Version 903file mapmới,48364263byte; mediaNPCbaseline khôi phục riêng,khôngstage. Snapshot79NPCscript từmaps.pak vàLuaautoexec đãlưu để bổsung tiếp.

Phát hành6NPC:4XaPhu,VõLâmTruyềnNhân308,thợrèn387 đúngscript nguồn (khôngnhầm họcviệc201). Station lấytitle native,3chức năng đi lại hiện có. Thợrèn main gọi global tiejiang_city có education_tiejiang: mở Sơnhập380/390 thưởngáo, sửaáo và400/410 thưởngluck441 ởmap80 giống176. Khônggán giáo dục cho tiềntrang80 vì root main_proc nguồn khôngcó nhánh đó. Sale4/99 vàcác dịchvụrènkhác chưa nối; chưa coi đủ79NPC/chức năng.

Tách publisher dùngchung thanh-publisher.mjs, giữ nguyên đầu raĐạiLý; upsertzone tại chỗ để chạy2publisher không đổi thứtự lẫnnhau. --kiem cả2 đối chiếuJSON vàmọifilemedia đềuđạt. soNhapGoi chụp actor trướcrequest, chặnresponse/callback/error cũ sau đổinhânvật; testUI RED8cf42a8 rồiGREEN. RED159b215 yêu cầumap/NPC80.

Chromium đọc worktree khôngtàikhoản:6SPR decode, thợrèn vẽđược,4đường tớiXaPhu có11/12/7/6waypoint,4543objects,2tilekhungnhìn,khôngpageerror; ảnhduong-chau-browser.png đãxem. Chạy lạiĐạiLý5SPR/3đường vẫnđạt.25nhóm tập trung đềuGREEN:dai-ly,long-khi-dai-ly,long-khi,long-khi-ui,so-nhap-thanh,so-nhap-thu,npc-luck,nhapphai,npc-join-ui,chuanhoa,quai-sinh-nguon,quai-chung-he,quai-chung-cap,quai-chung-migrate,map-cap-nguon,drop-cap-do,drop-weighted,drop-catalog,trang-bi-native,so-nhap-skill,so-nhap-ao,so-nhap-sua-ao,so-nhap-trang-bi,duong-chau,so-nhap-ui.2reviewerJS/native APPROVE, reviewbrowsertool khôngfinding. Đây chưa phải kiểmtoànsuite hoặc hànhtrình tàikhoản thật.

Goal tiếp tục:cửa hàngSale99/4/16/17 đúngstock/giá; sourceSale99,1 dùng ngânlượng và22goods theoID1-based. Giáshop khácgiávậtphẩm (potion41 giá1,ms159 giá5000), phảiđối chiếu enginebuy/sell để không tự tạoarbitrage bằnggiábán web. Khôngthay bằngshop39. CácNPCthànhcònthiếu,ChuTiênTrấn,VânNhi,chiếnđấuMạcSầu/NinhTướngQuân,thưởngtổđội/chiêu120 vàdropđặcbiệt vẫn mở.

## Bảng hàng99 và giá bán vật phẩm theo engine (14/11/2026)

Lượt trước có progress: commit2ec753a phát hành Dương Châu và Sơ nhập thợ rèn. Tiếp tục goal bằng đối chiếu cửa hàng, chưa coi thành đã đủ NPC. Thêm cua-hang-nguon.mjs sinh catalog22goods Sale99 theo buysell dòng99, goodsID1-based và bảng vật phẩm phiên bản004; lưu hash nguồn. Cờ hiệu dùng ms:159 theo Particular, ở dòng160 magicscript; goods21–25 là potion21–25 thuốc giải độc, không phải thuốc thể lực16–20.

Chạy Gen_Item thật của ELF trong tiến trình thử riêng dừng ởmain, không gắn server đang chạy.22mẫu native xác nhận ID/giá gốc. Giá gốc potion5/10/15 của004 bằng0 (khác bảng item/potion gốc); giáshop vẫn2000/2000/3000. ms159 giáshop5000/giágốc100. potion41 giáshop1/giágốc12000. Disassembly Sell lấy GetPrice chia4 và bỏ phần lẻ, cho phép0; AddGoodsToPlayer sao chép vật phẩm, ghi currency/GUID riêng. Cờ cấm bán/bind của22món vừa sinh bằng0; chưa chạy trọn purchasecallback với người chơi nên không tuyên bố đã chứng minh exploit mua1/bán3000. Không tự sửa bảng giá nguồn hoặc mở mua99 trước khi kiểm đủ giao dịch.

Catalog test RED thiếu file, sau sinhGREEN so22món với nguồn và corpusnative. ReviewJS/native APPROVE. Tiếp theo testgiá bán RED(ms159web20 khácnative25), rồi nối giaBan với22giá catalog gồm0. Không còn fallback20 cho những món này. svInfo gửi cùng bảng giaBanMon cho UI; cửa sổ bán hiện đúng tiền1món mà endpoint thực sự trừ, không nhân với cảstack. Test chạy chính giaBan/svInfo, chính hàmpriceUI trongVM và22request /api/do thật trênD1tạm: mỗi lần trừ1trongstack2, vàng tăng đúngnative, giá0 được giữ0. Không dùng tài khoản/save thật.2reviewer APPROVE runtimegiábán.

27nhóm tập trung (25nhóm phaseDươngChâu cùngcua-hang-nguon/cua-hang-gia) đềuGREEN; cácJS thayđổi qua syntax. Đây không phải kiểmtoànsuite. Evidence shop*-engine.txt vàshop99-item-probe.gdb/native.txt được lưu; công cụ táisinh node tools/chuan-hoa/cua-hang-nguon.mjs --sinh, kiểm --kiem.

Goal vẫn mở: nối dượcđiếm ĐạiLý/DươngChâu vào giao dịchSale99 cóđịnhdanhshop, đúng vịtrí, đủđịnhnghĩa22món và hiệuứng giảiđộc; kiểm callback mua và trườnghợp giáđặcbiệt. CácSale4/16/17,NPCthànhcònthiếu,ChuTiênTrấn,VânNhi,encounterMạcSầu/NinhTướngQuân,tổđội/chiêu120 vàdropđặcbiệt tiếp tục sauphasegiábán.

## Dược điếm Đại Lý/Dương Châu và giao dịch Sale99 (14/11/2026)

Lượt trước5da664a là progress giá bán. Phase này phát hành thêm dượcđiếm đúng bản ghi region/script của2thành; ĐạiLý hiện6NPC, DươngChâu7NPC. Tiêu đề thoại lấy bằng chạy main Lua nguồn, nhánhyes thật gọiSale99,1. Menu hiện mới giao dịch thường; Xạhương NgũĐộc task10=10250/HaveItem142=0, cất rượu và HỗnNguyênLinhLộ chưa nối, không tuyên bố đầyđủ chức năng dượcđiếm.

Tạo assets/data/cua-hang-nguon.json với22địnhnghĩa món/stock/giá shop riêng và backend cua-hang-vi-tri.json từ vịtrí NPC đã phát hành. API mua nhận shop99, kiểm đúng allowlist và vịtrí máy chủ trong160điểm; srv.vt có thờiđiểm ưu tiên vịtrí web. Không nhận giáclient,giữCAS. Không gộpNPCmới vào quyền mua hợp của shop cũ. Client truyềnshop99 ở cảmuangay vàkhung sốlượng; giữ giá mặđịnh của thuốc cũ ởshop39 dùgiágốc native0. Nối banThuocThat nhận cả stockobject vàstring để nhận biết dượcđiếm mới.

Catalog thêm thuộc tính native153/154/109. HP/MP dùng quyước time/10 của webhiệncó, không tuyên bố native timer18FPS. Thuốc41 nối qua bộ uống cónonce/sequence/CAS hiệncó, hồiHP/MP vàchặnreplay. Thuốcgiảiđộc21–25 có đúngmã/tên/icon/thuộctính109 nhưng chưa có hiệuứng server, thao tácuống giữvậtphẩm. Cờhiệu159 cũngchưaporteduseflagitem, dùnggiữvậtphẩm. Cácphần này tiếp tục tronggoal.

Review phát hiện vòngmua potion41giá1/bán3000. Đã khôngđổi giá/ẩn hàng để vượtcheck; thựcnghiệm native bằngKGoodsctor+Gen_Item004, ItemSet.Add copy, ItemList.Add, KCurrency_T1.BuyGoods, Pay, Sell, Earn vàremove: BEFORE1, PURCHASE1/money0/item1, BOUGHT_ITEM price12000/bind0/forbid0/currency1, SOLD1/money3000. Chỉstub SendData vìkhôngpeer vàcallbackthôngbáo đồcũ hậu bán vìfixturekhôngbootstrapLua; khôngstublogicgiá/túi/tiền. Chạy riêngSecondHandStore_Agent:Sell từLua nguồn vớiquality0 xácnhận khôngPublishGoods hoặc đổi tiền, callbackđó khôngcóvai tròveto giao dịch. Evidence shop99-purchase-probe.gdb/native.txt. Kếtluận đây là bấtthường dữliệu server1 hiệncó; giữtheoyêucầu bámnguồn, APIregression kiểm1->3000 tươngứng. Reviewer native rútHIGHfinding vàAPPROVE parity. Không triểnkhai lênserverlive.

KiểmAPI44lượtmua22món*2thành, sailoại/saiNPC/srvposition/giágiả/giớihạnsốlượng/race1gold đềuđạt; kiểm nativebuy-sellparity, LuaSale2NPC, uống41/replay/giữdetox đạt. Chromium thựcthi ItemDB.load, NpcDialog.show/act vàGameWindows.openShop/_shopFill thật: cả2NPCmở99,22icondecode, quickbuygửi99,clickgiữ99; kiểmkhungsốlượng thậtquaVM gửi99. 6ảnhthiếu được giảiSPRframe0từclientgốc, cáciconcòn lại khôi phụcbaseline; đưa cáciconcầnthiết vàoGit cùngphase. Screenshotduoc-diem-browser.png đãxem (fixturemodule, khôngphải tàikhoảnthật). Browsermap162/80 chạy lại6/7SPR vàđườngđi đạt. --kiem2publisher/catalog/clientdata/sitesđạt.28nhóm tập trungGREEN cùngsyntax10JS; khôngtuyênbốtoànsuite. JS/native reviewer APPROVE.

Tiếp tụcgoal: tácdụnggiảiđộc, nhánhXạhương đúngnhiệmvụ, cờhiệu, cácdịchvụ dượcđiếmkhác,Sale4/16/17 vàNPCthànhcònthiếu; ChuTiênTrấn/VânNhi,encounterMạcSầu/NinhTướngQuân,party/chiêu120 vàdropđặcbiệt vẫn chưa hoànthành. Mapluyện giữgọn vàưu tiênlevel/quái/drop.

## Nhánh Xạ hương của dược điếm Dương Châu (14/11/2026)

Lượt trước1ee1c69 có progress thực tế: giao dịch Sale99 ở hai thành. Phase này nối nhiệm vụ còn thiếu trong script扬州_药店老板对话.lua. Generator duoc-diem-nhiem-vu.mjs thực thi main, L40_buy_yes qua Lua, trích thoại thường của80/162, thoại đủđiềukiện, giá500, AddEventItem142 và tin thấtbại/thànhcông. Mở nhánh khi GetTask10=40*256+10=10250 và chưa có Xạhương. Callback nguồn không đổi task, không có HaveItemgate; web không thêm gate ấy vào callback (hộpthoại cũ cònmở cóthểmua thêm, vẫn trả500/món). Server kiểm lại đúngstage/requestbuoc và vịtrí dượcđiếm80; ĐạiLý không nhận nhầm nhánh NgũĐộc.

/api/duoc-diem dùng characterid/version và activityWrite/chayNT, kiểmvịtrí máy chủ cùngSale99, nhậnmón trước trừtiền trên bảnnháp, khôngghi nếu túiđầy. Herođổi được chặn bởi ownerguard/CAS. Thoạithường vẫn mở shop99; mainhook đúng cặpmap/script dượcđiếm, Net.duocDiem cóflush trước request vàguard actor choresponse/callback/lỗi. Có cảtuỳchọn mởshop99 vàmuaxạhương. Khôngthay task10 saumua, không tựchuyểnsang bước nhiệmvụkhác. Thôngbáomua lấyMsg2Playernguồn; phầnnhậtkýAddNote riêng chưa cóUI nativeđầychuỗi ởweb.

Địnhnghĩa qk142 lấy đúngDetail142 của settings/item/004/questkey.txt (khác vịtrícộtmagicscript): XạHương,1x1,icon taskobj129. GiảiSPRframe0 clientthật sangPNG vàversionảnhnày. Chặn bán qk142 tươngứng Sellnativekhôngnhậngenre4. Vậtphẩm đượchiểnthị quaKTCcataloghiệncó; khônggán côngdụnguống.

REDAPI501chưaendpoint,REDUIchưahàm; sautriểnkhaiGREEN. TestAPI chạyLua callbacknguồn với0/499/500/1000lượng, sosánh tiền/món/task; saisốbước/saimap/srvvtưu tiên, túi60ôđầyrollback, đuamuacash500chỉ1thànhcông, khôngbánquestitem,ĐạiLýkhôngnhầmnhánh vàcallbackđãcóitemvẫntínhđủ500. UI kiểmrequest/callback buoc10250, mở99, phản hồi/lỗi/callback cũ sauđổinhânvật bịbỏ, đúngmap/script mới gọi. Catalog/backend/KTCtáisinhkhớp. Chromiumkiểmlại2NPCmở99/22icons, thêmXạHương142địnhnghĩa vàPNGdecodeđược; đây làfixturemodule, khôngtàikhoảnthật.30nhóm tập trung đềuGREEN,8JSsyntax và2generator--kiemđạt.2reviewerJS/native APPROVE. Khôngtuyênbốtoànsuite.

Đối chiếu tiếp thuốcgiảiđộc: ProcessFunc109 của g_NpcAttribModify trỏ PoisonDamageReduceV, trừ nValue0 khỏi trườngđộc0x1b0 và nếu<=0 đặttrường0x1b8 về0. Vìvậy khôngđược đoán thuốc109 làxoátoànbộđộc hoặcbuffkhángđộc; evidence medicine-poison-engine.txt. Chưa nối109 vào runtime ởphaseXạhương này. Cần đối chiếuthêm quátrình dùngmedicine vàtrạngtháiđộc máy chủ trước khi hoànthiệntácdụng.

Goal giữnguyên: giảiđộc,cờhiệu,cấtrượu/HỗnNguyênLinhLộ,cácshop4/16/17/NPCthànhcònthiếu,ChuTiênTrấn/VânNhi,chiếnđấuMạcSầu/NinhTướngQuân/party/chiêu120 vàdropđặcbiệt cònmở.

## Dùng thuốc giải độc Sale99 (14/11/2026)

Lượt trước6cf0ecb có progress nhánhXạHương. Phase này hoànthiện côngdụng5thuốcgiảiđộc21–25 đãbánởdượcđiếm, dựatrênfullitemapply native. Corpus detox-item-probe.gdb/native.txt tạo thật5medicineGen_Item004 rồi gọiKItem.ApplyBaseAndMagicAttribToNPC với33mứcđộc0..1600/món=165case; khôngstubhàmengine. Baseattrib109=[100/200/400/800/1200,200,0]. NativePoisonDamageReduceV trừvalue0 ngaymộtlần; nếuđộc<=0 xoáframecònlại, nếuđộc>0 giữframe300. Value1=200khôngtạo buff miễnđộc hoặc20lầngiảmđộc. Disassembly EatMecidine gọiApplyBaseAndMagic trực tiếp, bằngchứngmedicine-eat/consume-engine.txt.

World.drink áp lượnggiảm tươngứng vào tổngcáclớpđộc đanghoạtđộng: phânbổtừlớpcũ, bỏlớpđãhết/giảmvề0, giữnhịptick/nguồngâyđộc; hếtđộc thìxoátrạngthái. KhôngđặtpotDetox/khángđộc, khônghồiHP/MP. Đây làthíchứng với môhìnhlớpđộc webhiệncó; chưa thay thuậttoán ghépđộc nativeKNpc.AddPoisonState và khôngtuyênbốcombat nativehoàntoàn. main.drink cho109đăngkýnonce rồiápdựđoán/trừtúi; queuekhôngđăngkýđược thìkhôngđổiđộc. Tooltiphiệnlượnggiảmđộc, khônghiệnHồitrống/sailệchbuff.

Backenddrink lấyhiệuứng109từcatalog nguồn đểchấpnhận trừthuốc bằng cơchếnonce/sequence/CID/CAS hiệncó. Poison vẫndoWorldmôphỏng, backendchỉgiữkhotúi/ACK, khôngthêmmộttrạngtháiđộcmáychủgiả. Dùngriêng109khôngđổi srv.mau vàkhôngtrảhealth/nhipBogiảhồimáu; HP/MPthuốccũ giữcôngthứchiệncó. Thuốcthểlực16 vẫnchưanối authoritativestamina, khôngtựtiêu.

TestREDmáychủtừchối109; sauđổiGREEN165nativecases quaWorld.drink thật,5loạitrừtúi/replay/khônghồimáu, đanlớp/expired/timing/dead vàtooltip. Chạyhàmmain.drink thậtquaVM xácnhậnnonce trướcđổistate vàqueuehỏngkhôngcure. API/D1tạm thật5loại qua /api/do với pendingdrink: persisttúi2->1, ACKseq1, replaykhôngtrừlại, srv.mau giữ100/50 vàkhôngnhipBohealth. Cua-hang-mua đổicasecũgiữdetox sangconsumedđúngnewcapability. ChromiumItemDB+World.drink thuốc22 giảm500->300, đồngthời2NPCvẫnmở99/22icon/giácũshop39vàmuangayđúngshop; khôngpageerror.31nhóm tập trungGREEN,5JSsyntax đạt; JS/native reviewer APPROVE tronggiớihạnmôhìnhcombat đãnêu. Khôngtuyênbốtoànsuite hoặc serverpoisonauthoritative.

Goal tiếptục: shop4thợrènDươngChâu,16/17ĐạiLý,NPC/dịchvụthànhcònthiếu,cờhiệu159,cấtrượu/HỗnNguyênLinhLộ; ChuTiênTrấn/VânNhi,encounterMạcSầu/NinhTướngQuân/party/chiêu120,dropđặcbiệt vàcácgapmapluyệntheonguồn vẫn mở.

## Thợ rèn và tạp hóa Đại Lý/Dương Châu (14/11/2026)

Lượt trước9952e4e có progress dùngthuốcgiảiđộc. Phase này mở4cửa hàng nguồn:4thợrènDươngChâu(16hàng),5tạphóaDươngChâu(44),16thợrènĐạiLý(16),17tạphóaĐạiLý(44). Cùng99dượcđiếm22hàng có142entry trongcatalog. Stock4/16gần giống nhưnggoodsbiếnthểcuối khác584/582; stock5/17khác585/583, khônggomtheotênitem. Generator đọcbuysell/goodsID1-based,bảng004 genre0/5/6, giữcáctrườnggearpack đểkhôngmất loại/ô/cấp yêu cầumặc. Cóhashnguồn, --kiem kiểmbackend/client/sites. NativeSale1arg dùngcurrency1 vàpriceRate theoCityWar; webhiệnchưa cóTownWarPriceRate nên dùnggiágốc100%, khôngtuyênbốđãportedthuếthànhđộng.

Corpus city-shop-item-probe.gdb/native.txt chạy Gen_Item004 cho62goodsduynhất củabốnshop, đối chiếugenre/detail/particular/series/level/price. Geartrắngkhôngcódòngmagic(typeđầu0),7base cốđịnh (generator từchối range cầnroll thayvìđoán), đúngđộbền20/28/... theo từngmón. Cácfielddur/basecủanon-geartrongdump làrawfixturekhôngdùnglàmđịnhnghĩa gameplay. Gearmua cấpđúngseries/d[]/ben vàpcShopnoStack doserver giữ, mỗiitemcóUID/ôtúiriêng, khônggánm giảđểépchồng. ItemData giữprovenancequa chuyểnđồ. Giá mua lấyđúnggoods, giá bánnativefloor(base/4); khôngnhận s/giá/độbềnclientgiả.

API bắtbuộc goodsID cho4/5/16/17 đểphânbiệtmóntrùngkeykháchệ, kiểmđúngshop/allowlist/vịtrí;99giữgiao thứcuniqueKey cũ. WindowsgiữnativeShop+goods qua cảmua nhanh vàkhungsốlượng, cửa hàngcũkhônggửi nhầmshopnative. Nhânvật mualúcchỉđủôcho1trong2món thìrollbacktoàn bộ, khôngmất tiền/mónđầu. Giữ mặcđịnhgiá thuốc39nhưphase99.

ThêmthợrènĐạiLýtpl199,tạphóaĐạiLý244 vàtạphóaDươngChâu344, giữscriptGoc/sourceXY; khôngnhầm thợrènhọcviệc388/201. Hai thànhđềucó8NPCđãnốitrongphase(nguồnvẫn75/79NPCscript). title bằngLua main/tiejiang_city nguồn, yes bằngLua thậtSale4/5/16/17; chưamởmenu sựkiện141/148/165 hoặcgiảdịchvụrèn khác. ThợrènĐạiLý dùngglobaleducation nênSơnhậpáo/sửaáo/luck cũngmởmap162 như176/80, bộtesttheogiới/series/stage mởrộng3mapđềuđạt. TạphóathànhkhôngbịgánSơnhậpvillage.

StockcóTownPortal(existingwebuse),ms155PhongVânChiêuthư vàms401Sưđồthiếp. Hai giấyđịnhnghĩađúngtên/ảnh/giá nhưngcôngdụngbattles/rescript vàcard_shitu chưaported, dùngsẽgiữmón vàbáochưahỗtrợ, khôngđượccoilàtrangbị. Cờhiệu159/dịchvụthuếthànhđộng/event/cấtrượu/HỗnNguyênvẫnmở.47icon cầnthiết khôiphụcbaseline hoặc giảiSPR nguồn(rescript), đượcversioncùngphase; khôngstageSPRbaseline/cache/tàikhoản.

RED thiếuShop4, saucatalognativeGREEN; APIREDgearmuachồng1ôthayvì2 rồiGREENsauprototype/noStack. Test120entry*muasốlượng2: tiền/series/durability/UIDđúng, giảgiá/hệbịbỏ, thiếu/sai/ngoàishopgoodsbịtừchối. Cópartialfullbagrollback vàcả4khungsốlượng giữgoodsID,4LuaNPCyestrảđúngSale1arg. TestXạHươngfixturechọndượcđiếmtheomap+shop99 (khôngcòngiảđịnhmỗithànhchỉ1shop). Chromium4NPC mởđúngshop,120icondecodequa tấtcảtrang, quickbuybiếnthểcuối gửi584/585/582/583đúng; ảnhcua-hang-thanh-browser.png đãxem. Browser2mapvớitổng8SPR/thànhvàđườngđi vẫnđạt; browserdượcđiếm99/giảiđộc/giáshop39vẫnđạt. Đây làmodule/renderfixtures, khôngtàikhoảnthật.32nhóm tập trungGREEN,10JSsyntax và2publisher/catalog--kiemđạt;2reviewerJS/nativeAPPROVE, khôngtuyênbốtoànsuite.

Goal vẫnđầyđủvàactive: NPC/dịchvụthànhcònthiếu(ngânhàng,kho,biểutiền/diệtdanh...),ChuTiênTrấn/VânNhi,encounterMạcSầu/NinhTướngQuân,party/chiêu120,cácnhánhdropđặcbiệt,nguồncấpmapcònfallback vàcácmapluyệncònthiếu. Cácstorechínhcủa2thànhđượcnối khôngthaythếcácphầnnày.

## Chu Tiên Trấn và dữ liệu thoại Vân Nhi

Tiếp tục sau bản staging fe60c58a. Map100 lấy đường 中原北区\朱仙镇 từ maplist.ini, loạiCountry. Script朱仙镇_云儿对话.lua gọi task_level20_00 ởtask1003=10. Corpus van-nhi.json chạy Lua nguồn với2giới vàstage0/10/20. Nam10câu, nữ8câu, callback task_level20_01 xóa qk506 vàđặt1003=20, khôngcộngEXP. Stage20 nhắc tớiTháiCôngCông ởLâmAn. Khác bướcgiaoPhóNamBăng/MạcSầu, callbackVânNhi mớiđổitiếnđộ20. Generator vàtest đãchạykhớp. Chưa nốiNPC/map100/API ởlượt catalognày. Tiếp theo dựngmap100, tríchvịtríNPC vànốihoàn tấtchuỗithoại theođúngcallback.

## Chu Tiên Trấn100 và Vân Nhi vào gameplay

Dựng nguồn rect79/86/121/109,16512x9216,812region,225tile,3735objects,lưới688x768. Country theoMapList. Thiếu1frameRegionTileDefault nhưhai thànhtrước. Trích45NPCscript từmaps.pak, phát hành5NPC gồmVânNhi352 và4XaPhu237/238/239. Snapshotchu-tien-npc-region.json. GiữscriptGoc/sourceXY, dờisangôđiđượcgầnnguồn khi cần.

APIvan-nhi dùngCAScharacterid/version, đúngmap100,srvvtưu tiên. Mởstage10giữtask10, trả10câunam/8câunữ. Khi người chơiđọchết, callbackgiaoThu mớixóamộtqk506nếucó vàđổi1003->20, khôngthưởngEXP. Hộpthoạicóactor guard,flushtrướcrequest,callbackcũ sauđổinhânvật bịbỏ. MainhookNPCs1:van-nhi,map100,Netendpointnốiđủ. API2giới/race/replay/saimapGREEN, catalogparity vàLongKhiregressionGREEN.

Chromium dùngGameMap/NpcPack thật đãnạp5SPR,3735objects,4tilekhungnhìn. VânNhi cóđườngtới4XaPhu18/12/9/2waypoint,khôngpageerror. Publisher--kiemđạt. JS/PythonreviewerAPPROVE. CôngcụPythonthêmmap100vàCountry, bỏkhoảngtrắngEOFtheoreview. Newmapassets đượcversionnhư2thànhtrước.

Giớihạnphase này gồmcuộcnóichuyệnđầuvàstage20. Cácstage50/120/130củaVânNhi,TháiCôngCông,combatTiểuKỳNhi vàphầnNPC100khác cònmở. Phần này ởnhánhlocal, cầndeploytiếpsaunghĩavụcommit/deployhandoffphase trước đãchốtstaging. Goaltoànbộvẫnactive.

## Thái Công Công ở Lâm An176

Nối tpl714 theoautoexec addnewtasknpc tại1628/3209*32. Source路人_蔡公公.lua vàmaintaskxiepai được chạyLua đểsinh6trạngthái thoại0/10/20/30/40/50. Stage10/20mở8câunhậnviệc,callbacktask_level20_03 mớiđổi1003->30. Stage40mở3câu,callbacktask_level20_06 đổi->50 vàMsg2PlayernhậnThiênHươngNgọcChiCao. CallbacknguồnchỉghiTask/message, khôngAddItem hoặcEXP nênwebđúngnhưvậy. Stage40vẫnđòi đượcđạtbằngnguồnnhiệmvụmáychủ, combatTiểuKỳNhichưaported.

APIvan-nhi nhậnđịnhdanhNPC,kiểmmap176/100tươngứng,allowlistaction/NPC,buocvàCAS. LuồngUIgiữactor/flushvàNPCD.talk đọchếtmớigửicallback. TestsD1thật cho3stage10/20/40,giữnguyêntrướckếtthúc,đổitiếnđộđúng,replaybịtừchối,khôngcấpvậtphẩm/EXPgiả. VânNhiregression2sex/racevẫnđạt. LongKhiUI/Sơnhậpthànhvàcửa hàngnguồnkiểmđạt.

PublisherTháiCôngCông kiểmvịtríđiđược,sourcepath,ghiđúngWEBkểcảđượcgọitừcwdkhác theo sửaP2review. BrowserthậtGameMap176 nạp11SPR,TháiCôngCôngvẽđược,4đườngtớiXaPhu9/7/5/8waypoint,14131objects,4tile,khôngpageerror. ReviewJSAPPROVEsaufixpath. Ảnhthai-cong-cong-browser.png. Nhánhphaseđượccommitlocal, cácstagecombatvàNPCcònthiếutiếptụcgoal.

## Kiểm phát hành staging Chu Tiên/Vân Nhi/Thái Công Công

Wranglerdeploy75173hoànthành,version09656002-7ebe-411f-90e1-299dce994515,374fileupload. HTTP/byteparitymap/NPC/main/net/minimap100đạt,/play200,/api/van-nhiunauth401. Thêmtools/kiem/van-nhi-ui.mjschạyhelperthậtkhẳngđịnhNPC/stageđượcgiữvàguardđổinhânvậtởresponse/callback. ReviewerJSAPPROVE. Tài liệuHANDOFFđãbổsungURL/version/rollbackvàphầnnhiệmvụcònmở. Goalvẫnactive.

## Dữ liệu Tiểu Kỳ Nhi và callback tổ đội

Sau phát hành staging 09656002, đối chiếu phần tiếp nối Thái Công Công. Catalog tieu-ky-nhi.json được sinh từ autoexec, template722 và các hàm chỉ số nguồn. Tiểu Kỳ Nhi ở map90 Phục Ngưu Sơn Đông, tọa độ58048/105056, cấp30. Map có cấp quái thường35. Hệ0, máu5000, chính xác270, phòng thủ330, sát thương34, hồi30. Kháng theo thứ tự lửa/băng/lôi/độc/vật lý là[-12,14,14,80,14]. Chiêu153 có các cấp10/18/18/18. ReviveFrame270. Treasure0 và DropRateFile trống, EXP0.

OnDeath gọi trực tiếp SetMemberTask1003 với bước30 sang40 và callback task_level20_04. Callback chỉ gửi thông báo nhận Túc Kim Phật Tượng. Corpus chạy nguyên Lua cho solo và tổ đội xác nhận từng thành viên30 được chuyển40. Người giết ở20 vẫn cho phép xét thành viên30. PlayerIndex được khôi phục sau vòng lặp. Test chủ động bắt mọi lời gọi AddItem, AddEventItem, AddOwnExp hoặc Add120SkillExp ngoài nguồn.

Generator, catalog và test được lưu để nối encounter. Bộ sinh encounter và xác minh sát thương/tử vong theo instance còn cần triển khai. Chưa mở quái722 trong runtime của web. Phần này thuộc nhánhlocal. Test tieu-ky-nhi, long-khi-quai và van-nhi-api đạt cùng kiểm cú pháp generator. Goal vẫn hoạt động.
## 14/11/2026 — Biên nhận nhiệm vụ không có EXP

Thêm loại biên nhận nội bộ `tieuKyNhi`: khóa map 90, EXP 0, uid/slot/character ID; claim task 1003 chỉ 30 → 40 và tin từ catalog. Không tạo Túc Kim Phật Tượng vật lý hoặc thưởng quái thường. Giữ giao dịch CAS cho dữ liệu nhân vật và trạng thái claimed; từ chối metadata tự chọn. Test RED được chốt tại 162bf47 trước khi sửa logic. GREEN gồm kiểm receipt D1, replay, sai bước, CAS rollback, thay nhân vật, lưu bền/cold restart và EXP thường. Bảy nhóm kiểm nguồn/combat/API liên quan cũng đạt. Review độc lập không có phát hiện cần sửa.

Chưa triển khai producer chiến đấu hoặc render encounter. Handoff ghi rõ yêu cầu chốt eligibility của tổ đội tại thời điểm chết và nối output ra client. Đây là phần nền tảng trên nhánh phase hiện tại, không phải xác nhận hoàn tất gameplay Tiểu Kỳ Nhi.

Staging được triển khai từ bfe91c3 sang phiên bản 78685e1d-a9ac-458a-8fcd-b928c3274ea5. Không upload asset mới. Kiểm HTTP sau deploy: /play, npc-them.json và mini.webp map100 trả 200; /api/van-nhi chưa đăng nhập trả 401. Handoff đã ghi phiên bản, lệnh deploy và rollback về 09656002. Review bổ sung test lưu bền không có phát hiện cần sửa. Goal tiếp tục active, production chưa cập nhật.
