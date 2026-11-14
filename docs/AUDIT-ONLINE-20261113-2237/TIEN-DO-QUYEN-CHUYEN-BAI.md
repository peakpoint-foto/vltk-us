# F26 đang làm — chưa bàn giao triển khai

Mới nhất: KHAC-PHUC-REPLAY-CHUYEN-THUYEN.md, Worker690e2d35. PLD dùng chung ledger/token/epoch với queue; query read-only, legacy/orphan recover có intent, replay/no-op effects đúng. Strict11replay+12geometry, native4geometry+5restart/replay, actualChromium boarding-loss/reload/schedule/cap/Northreload/return-loss/reload đạt với phí và tọa độ chính xác. Raw báo cáo ferry-client-browser-690e2d35.json. Các câu “PLDcrossHTTP còn mở” bên dưới là mốc cũ; revive/caller matrix/rawzoneguard/tải/AI/vận hành vẫn mở, không deploy.

Checkpoint client mới nhất: KHAC-PHUC-CLIENT-CHUYEN-BAI.md, báo cáo travel-client-browser-a1604c70.json. Main đã nối publictravel và recover trước world; actualChromium hai lần lostresponse/reload + đi bộ return đạt đúng vị trí/instance và5→4phù. Native travel4/inventory12/presence3 đạt Workera1604c70. Lâm An menu/service được khôi phục từ hash Lua, phản hồi có CID/version/epoch fence. PLDcrossHTTP/revive/ma trận caller/rawzoneguard/fullprofile vẫn mở; các mô tả “chưa nối client/chưa có TownPortal Lâm An” bên dưới là lịch sử trước checkpoint này, không phải trạng thái mới nhất.

Sau3430caf, RED97dca4e tái hiện PLD trả destination nhưng không lưu vị trí, nhầm bãi ở cùng tọa độ và clamp bến sai. Toàn phase vẫn theo KE-HOACH-QUYEN-CHUYEN-BAI.md: catalog/API/intent/client/guard chưa nối xong, không dùng riêng component xanh để chốt.

## WIP Phong Lăng Độ

backend/src/api/pld.js hiện đang staged, chưa commit sản phẩm. Sourcepoint dùng savedMovementPosition, kiểm bờ xuất phát/metricy×2, slot/bến đúng kiểu và marked-dead không mua vé. Di/ve/cap/huy/chet lưu viTri/srv.vt cùng tiền/trip trong activityWrite UID/slot/id/ver+chanNT. Cập bờ kiểm đúng boat/trip và thời gian; hủy ở boat chọn bờ theo boat server, hủy stale ticket ngoài boat chỉ xóa metadata, không teleport. Legacy đã trả phí còn ở đúng bến được mo/lich khôi phục boat, không trả phí lại/đổi bd.

Review SQL phát hiện cancelA có thể CAS-retry vào tripB. Đã RED200vs409 và sửa: mỗi trip mới có UUID, requestMemo pin [id,bd,ben,origin] theo CID/slot, khác snapshot retry trả409. TripB cùng bd/ben/boat vẫn được giữ nguyên. Đây chỉ pin trong một request qua retry; replay xuyên HTTP và intent/cursor client vẫn chưa xử lý, phải nối trước chốtF26.

pld-transfer.mjs12nhóm strict đạt. pld-transfer-runtime.mjs4nhóm native fullWorker/D1 đạt:3boarding, early/maturecap/return/cancel/death, wrongzone/staleclock/dead/input, cạnh tranh2start→200/409và1vé, legacy/stalecleanup, forcedD1rollback. WIP production SHA25683e0e38246e318503bfba40dd56df1c5a059921fd2481f4f6b2f01e5e7a8563d. Source export từ index, không chứa foreign NPC edits. Code/JS/SQL review không còn finding trong component này. Không dùng hash này làm artifact phát hành khi toàn phase chưa xong.

## Dữ liệu Xa phu đã tìm được

Client hiện có55bãi:38farm đủ loại chính/phụ không chiThuyen,7town (gồm325TKsignup),9special và bờ Bắc chiThuyen. NPC carriage sẵn có chỉ phủ một phần;1/11/78 chưa có provider hiển thị trong NPC data hiện tại. Không được bật guard rồi bỏ các thành này khỏi gameplay.

Original server1/maps là thư mục trống nhưng server clone/server1/pak/maps.pak có dữ liệu region_s. Đã đọc PACK bằng reader có sẵn, đối chiếu maps.pak.txt/npcs.txt. tools/trich-xa-phu-pak.py xuất xa-phu-source.json với hash input/parser:21carriages từ7towncatalog, gồm12NPC thiếu tại1/11/78; Ba Lăng53vàBiện Kinh37 khớp đầy đủ tpl/res/x/y/script với NPC hiện có. Lâm An176có4tọa độ khớp NPC them hiện tại (customscript s1:lam-an-station).325không có carriage trong region_s nhưng client có2NPC script-spawned từ nguồn hiện có, không coi0trongpack là0provider.

Python review phát hiện bản scan script sau offset2100 có thể đọc nhầm section khác. Đã sửa parser đọc section table và NPC section riêng:header12byte/count, record60byte+length, bound/endcursor chính xác. 21carriages giữ nguyên; regression có fake carriage hợp lệ ở section kế bên phải bị bỏ qua, cùng bad count/length/header/trailing bytes.3unittest đạt, review recheck clear. Không nhập dữ liệu game từ parser scan cũ.

Resource của các template237/238/239/393 đều đã có stand sprite trong assets/web/npc. Script carriage gốc của các thành Include global/station.lua và gọi CityStationCommon/NewcomerStationCommon; chức năng chính WayPointFun/StationFun/TownPortalFun có trong shared script.

RED8526969 lưu kiểm thử actual zoneNpcs/dialog báo thiếu78/1/11. tools/bo-sung-xa-phu.mjs đã bổ sung đúng12NPC vào npc-them.json, giữ provider cũ và lấy3dịch vụ/cancel từ dialogue Ba Lăng hiện có. Chạy lại generator giữ nguyên hash42a132078d387cf81bf763c5c590c0a4bfb2f2989ed6e25e9e798f587fab49d5. travel-carriage-client.mjs đạt7townprovider và12NPC xuất hiện đúng1lần ở tọa độ projection gốc; source/sprite test và3Python unittest đạt. JS review không có finding. Đây là kiểm dữ liệu/hàm consumer, chưa là ảnh render, proof di chuyển hay quyền chuyển bãi. Chưa sinh catalog backend/client; cần giữ cùng tọa độ provider server, không tin vị trí client.

## Bước tiếp theo bắt buộc

Checkpoint server intent mới ở KHAC-PHUC-Y-DINH-CHUYEN-BAI.md: POSTtravel đã nối dispatcher/auth, lưu resource/portal/vị trí/epoch/receipt cùng CAS; strict và4nhóm native đạt. Final travel-only build282dec411194a074e6c9724c07d7983915045df3ef72ef8b131fd02f2c6cad7c. JS/SQL recheck clear sau2finding đã sửa. Client/guard/PLDcrossHTTP vẫn mở; không chốtphase/deploy. Phần ghi bên trên nói PLD chưa commit là mốc trước checkpoint này.

Catalog component: REDd2be49d yêu cầu file chưa có. tools/sinh-travel-catalog.mjs sinh45đích công khai (38farm/7town),23provider từ chính zoneNpcs/dialog; minLevel theo lo/thieuCap0, PLDsouth theo vao,2TKsignup theo TK_BD, bỏ chiThuyen/private. Town dùng điểm revive đầu tiên, farm ghim một ô randomSpot hợp lệ từ GameMap; landing đều qua movementLanding và kiểm GameMap.walkable/validQcSpawn. Hash nguồn gồm metadata/terrain/NPC/dialog/generator và các đoạn contract Main, giữ foreign luck hunk không ảnh hưởng. travel-catalog.mjs đạt; JS review không finding. Chưa có route nào dùng catalog nên chưa khóa được raw zone hop.

ACK component: RED414242c tái hiện sort đồng thời làm túi canonical8nhưng pulse trả túi9/ACK1. Final tradeSnapshot nay kiểm CID đúng rowNhip và version an toàn không nhỏ hơn commit vừa ACK; tui/health/drinks cùng lấy current snapshot. Replacement CID trả409 trước response, không trả túi/ACK của nhân vật mới. drink-canonical-snapshot.mjs kiểm sort xảy ra sau commit cả có/không trade và replacementCID đạt; ignored regression drink-replay.mjs nay11/11 (baseline10/11). JS review clear. Kiểm từ clean index export (không foreign luck): startup retry đạt, PLD12nhóm đạt, realworkerd/D1 presence3nhóm và inventory12nhóm đạt. presence bundle SHA2561d31f350bb9a328805acabf7f7381c699f2d2d888f8a462e690a23bca6ddfc18; export vẫn chứa PLD WIP chưa chốtphase, không gọi đây là bản phát hành. Chưa bổ sung version-response ordering chung cho mọi API/client; đây đóng mixed-snapshotrace cụ thể đã chứng minh, không phải proof toàn client consistency.

- Dữ liệu/provider đã nhập và kiểm consumer; còn cần render và đường đi thực tế đến NPC, đồng bộ catalog server, giữ Lâm An/325 không nhân đôi.
- Sinh catalog server landing/NPC/điều kiện từ nguồn, gồm PLDsouth override/TKsignup. Không coi cổng trong/ngoài thành là map graph.
- Nối intent CID+server-registered stream/seq, atomic phù/return point/vị trí, replay/unknown ACK; sửa canonical ACKrace đã ghi ởF25.
- Adapter Net/main/World cho mọi đường đi hợp lệ rồi mới bật guard cấm nhip đổi bãi trước source. Giữ foreign main luckyIcon; clearNpcLuck đã được tích hợp chuyển từ nhánh nhip nhận HP dương sang giao dịch hồi sinh được xác nhận, xem HOI-SINH-GIAO-DICH-SERVER.md.
- Native nhiều account/restart/outage/client và fullload cuối, review rồi mới commit sản phẩm F26 và bàn giao cho luồng staging. Goal tổng/AI/skill/range/vận hành còn nguyên, chưa đóng.

Revive checkpoint server972a071 và client tiếp theo: public/ferry/PH dùng token chết + persisted movement receipt, HP0 không nhận HPdương để hồi sinh, Main gửi đúng nestedhealth và dựng corpse khi reload. Native restart/rollback/owner7, inventory12/presence3/travel4 và actualChromium cả nguồn53/337/580 qua trên cleanexport Worker16164960. Chi tiết/hashes/rollback/giới hạn tại HOI-SINH-GIAO-DICH-SERVER.md. VA/VD/TK, nguồn death/combat, rawzoneguard và toàn gate cuối vẫn mở. Từ yêu cầu mới của người dùng, mọi báo cáo kết thúc phase phải kèm hình ảnh minh chứng; ảnh revive checkpoint được lưu cùng tài liệu.
