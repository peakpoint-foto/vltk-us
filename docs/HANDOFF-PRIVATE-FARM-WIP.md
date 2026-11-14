# Bãi riêng: nền tảng quái do máy chủ giữ — đang triển khai

Ngày14/11/2026, nhánh phase/server1-map-npc-drop. Đây là bàn giao phần nền, **chưa hoàn tất tính năng bãi riêng và chưa kích hoạt gameplay/deploy**. Staging vẫn5506e256-e7d7-489b-96cd-9b71f6d7a88d từf60db04. Không thay đổi map, NPC, chiến đấu hoặc rơi đồ đang chơi. Goal tổng và phase private authority vẫn active.

## Lỗi gốc đã xác minh

backend/src/api/nhip.js gom hit theo templateID trong srv.dmg. Kill[] không có mã nạn nhân do máy chủ cấp. capHeQuaiHopLe chỉ kiểm miền cấp/hệ, chưa chứng minh danh tính một con đã chết. Vì vậy roiTrangBiNguon vẫn dùng fallback hệ template cho private; không được đưa k[4] của client thẳng vào authority.series. Source factory/shape validator cũng không phải bằng chứng client đã hạ một actor. Phần này chưa sửa luồng kill đang chạy.

## Đã có mã và kiểm chứng

1. tools/chuan-hoa/private-farm-source.mjs --sinh/--kiem sinh backend/src/private-farm-source.json cho38map kind chính/phụ, có roster, không chiThuyen; loại thành, mission, dungeon và3360. Capacity từ GH.quai.soQuai40 hiện tại, có nhánh đọc backend overrideGH.quai.bai[z].soQuai. Không dùng sharedQCcap8.
2. Trọng số template là tổng số bản ghi region nguồn của từng template trong roster thường đã xác minh hiện có, không uniform. Sau chọn template mới chọn cùng bản ghi cấp/hệ và auto override bằng sinhQuaiNguon. Chỉ áp trong roster hiện có: không tự đẩy boss tĩnhlevel90 hoặc scriptboss vào normalpool. Chưa khẳng định đã tái tạo mọi placement NPC/độ phủ toàn server1.
3. Golden rate/type đã đối chiếu từ phase trước, Life lấy đúng dòng type-1 của npc/npcgoldtemplate. createPrivateSpawn chỉ nhận trusted owner/zone/slot/generation + RNG thử; không nhận template/cấp/hệ/kind/HP từ packet. UUID riêng và snapshot đóng băng gồm owner, level/series, role, HP nguyên dương, bảng rơi/Treasure và sourceKey. Không dùng HP ước lượng cho template lạ. HP tinh anh dùng Life% nguồn, khác chính sáchHP×2 của sharedQC; chưa nối đầy đủ combat/kháng/AI native.
4. PrivateFarmStore dùng storage abstraction tương thích list/transaction của DO; đã có adapter qua POST/api/private-farm và nhánh/private-farm của Phong, nhưng khóa bằng PRIVATE_FARM_V2 và chưa deploy. Metadata pve:meta và từng pve:actor:i được lưu nguyên tử,40actor/zone theo cấu hình. Actor giữ UUID/source/hp khi retire/reposition; tinh anh không được retire. enter chỉ tạo streamUUID mới và resetseq, không resetactor/generation/combat state.
5. Command hiện chỉ có spawn/retire; mọi root hp/tpl/hit/kill/reward bị từ chối. Packet phải đúng streamUUID và seq kế tiếp. Replay đúng ack gần nhất + SHA256canonical payload trả trạng thái mà không RNG/ghi thêm. Cùng seq khác nội dung, seq cũ/gap hoặc stream cũ bị từ chối. Thứ tự key JSON khác không làm đổi hash. Tự resetseq không tạo quyền sinh mới.
6. Coldload kiểm owner/cap/schema/UUID/slot/generation/HP và snapshot. sourceKey cũ được giữ như provenance, không tự redraw theo catalog mới. Thay capacity phải có migration riêng; hiện failclosed. Slot generation>0 mà mất actorrow cũng failclosed; tương lai chết thật cần tombstone/receipt rõ ràng để cho phép tái dùng. Không được chỉ xóa row rồi tăng generation.
7. Queue từng store serialize yêu cầu; chỉ so/ghi các row đổi. Lỗi transaction trả lỗi/không ack, xóa cache và nạp lại authoritative storage trước lần sau. Mất phản hồi sau commit replay không quay mới. read() trả bản sao. Constructor owner cố định/đóng băng; API sau này vẫn bắt buộc lấy uid/slot/currentcharacterID/zone từ D1 đã xác thực và kiểm lại ở entry/command/claim.

## Kiểm tra

REDa20ecf5: thiếu sourcefactory. RED61638db: thiếu durable streamstore. private-spawn-source kiểm152snapshot/38map, trọng số source, cạnh khoảng vé, native joint level/series, HP và cap/generation/owner/RNG xấu. private-farm-store kiểm retry/race/canonicalkeys, stream/seq, normalretire không redraw, elite không bị xóa, HP bị thương/sourceKey cũ giữ nguyên, owner thay đổi bị chặn, lỗi trước commit và mất phản hồi sau commit, missingactor/corruptHP failclosed. Publisher --kiem và syntax đạt.

70script hiện có trong runner đã chạy đạt;46file lịch sử vẫn thiếu. Sau review sửa missingactor, hai bộ private được chạy lại và reviewer xác nhận đạt. Báo cáo docs/CHUAN-HOA/private-farm-foundation-tests.json. Hai reviewer độc lập duyệt source/factory và store; finding missingusedactorrow có thể tạo generation2elite đã bị chặn và có regression. Chưa có E2E gameplay cho privateV2 vì chưa tích hợp; không dùng70test để tuyên bố đã sửa bãi riêng cho người chơi.

## Bắt buộc nối tiếp trước khi bật

- Adapter đã tạo namespace từ tuple userID/slot/currentcharacterID/zone và kiểm D1 trước/sau. Tiếp tục nối kiểm currentcharacter/map vào mọi pha damage/death/claim; chặn ô xóa/tạo lại và response cũ. Chỉ registry lookup UUID đã lưu mới có giá trị authority.
- Attack budget/cooldown thật phải được giữ qua stream reconnect và map movement; combat state hiện chỉ được bảo toàn, chưa có thuật toán nhận hit/damage. Dữ liệu reserve không được coi là chống gian lận đã hoàn chỉnh.
- Actor death phải chứng minh bằng damage máy chủ; atomic death/tombstone/generation + EXP + immutable loot outbox. Chỗ thưởng đầy không chết/mấtquái/reroll. Replay, lỗi lưu, D1/DO phân pha và nhân vật thay thế phải kiểm lại.
- Dùng hệ/level từ actor UUID tra trong registry khi phát đồ; không từ body hoặc shape/domain validation. Legacy kill[] không được trả thưởng thêm trên map đã bậtV2. Source boss/encounter/party có producer riêng, không trộn vào ordinarypool.
- Client nhận state/pool từ máy chủ, giữ density/geometry gọn; dự đoán rồi reconcile HP, bind World/character/stream, bỏ response cũ. SharedQC/city wildlife/quest/boss/dungeon phải có giới hạn rõ và hồi quy tránh lỗi bất tử/HP0 cũ.
- Fullgame từ sinh -> đánh/chết -> đúng hệ/level/drop -> nhặt, đổi map/reconnect/multi-tab/stale/capacity/deathrevival. Review code/security và rollout gate, rồi mới deploystaging/kiểm parity và viết handoff phát hành.

Xem docs/superpowers/plans/2026-11-14-private-farm-authority.md cho thứ tự tổng. Không rollback staging về bản trước sharedloot/eliteSlots. Phần nền này chưa cần deploy vì route vẫn khóa bằng flag không được cấu hình, code chưa deploy, không migration D1/DO đang chạy và không thay hoạt động của bản staging.

## Transport có xác thực — checkpoint tiếp theo

REDbea7d72 ghi thiếu gateway/helper. Đã thêm api/privatefarm.js, private-farm-access.js và phong/private-farm.js. POST/api/private-farm đi qua nguoiDung/chayCoThu chuẩn; body chỉ nhận o/viec/packet, không owner/zone/namespace. Feature PRIVATE_FARM_V2 phải bằng chuỗi1 ở cả Worker và DO; không có trong wrangler*.toml và chưa triển khai code lên cloud. Chỉ hỗ trợ vào/xem/spawn/retire, chưa hit/death/reward.

Owner lấy từ D1 đang xác thực:uid/slot/currentcharacterID/map trong srv.vt. Chỉ38map nguồn, đủ entryLevel từ autoLevel hoặc sourceLevelRange, vt.c phải0, x/y/t hữu hạn, vị trí không cũ hơn15giây và không tương lai quá1giây, chưa chết/HP0. Clock lấy sau awaitD1, có dung sai clock1giây của web. Không dựa body.level, hero.viTri dự phòng hoặc map gửi thêm. nhip nay lưu c0/1 cùng srv.vt từ mode đã nhận; c thiếu thì cần đồng bộ nhịp trước.

Namespace private-farm-v1:uid:slot:cid:zone do Worker tự dựng. DO đối chiếu state.id.toString với env.PHONG.idFromName(namespace).toString trước khi tạo store. Đây là phương thức được tài liệu Cloudflare xác nhận: [DurableObjectID](https://developers.cloudflare.com/durable-objects/api/id/). Private fetch được dispatch trước loadQc/PhongHỏa, không sinh dòng qc:* hoặc trộn shared data. DO đọc lại D1 owner/map trước và sau store; Worker lại kiểm sau external response để bỏ phản hồi stale. Sai tuple/room/map/cid bị chặn.

Đọc body theo stream tối đa32KiB, hủy khi vượt mà không đợi cancellation của nhánhclone/tee, decode UTF8 strict và objectJSON. Model tiếp tục kiểm hash/sequence và giới hạn packet16KiB. API không biến lỗi storage thành kết quả thành công.

private-farm-api.mjs ghép Worker/Phong thật với D1shim+DOstorage fixture: feature tắt không tạo room; chưa đăng nhập401; malformedbody400/oversize413; mapthành/chung/cấp thấp/chết/vịtrícũ bị409;38gate đúng ở cấpmin-1/min; sourceLevelRange2/145 được tính. Đúng namespace/UID/cid, replay không sinhtrùng, wrongroom403, map đổi trướcDO vàCID đổi sauDO bị409. Một tài khoản khác biết stream/UUID cũng không xem/xóa actor của chủ; thiếu dòngactor/corruptHP vẫn failclosed. Inputstream bị hủy khi quálimit và UTF8 sai400. Freshness15s/1s có kiểm biên.

71script hiện có trong runner đạt;46file lịch sử thiếu, baselinephong/smoke chưa coi xanh. Báo cáo private-farm-transport-tests.json; test API sau đó chạy thêm ca hai tài khoản/UTF8, vẫn đạt. Hai reviewer độc lập duyệt source/API/adapter, reviewersecurity duyệt thêm boundedreader/freshness, không còn finding áp dụng. Đây là tích hợp cục bộ, chưa E2E gameplay hoặc cloudDO đang kích hoạt.

Hạn chế bắt buộc trước combat: post-check D1 có thể chặn phản hồi nhưng không hoàn tác một thay đổi DO đã commit. Hiện sideeffect chỉ registry spawn/retire; chưa tiền/EXP/death nên scope an toàn. Khi nối combat phải có mode exclusivity giữa sharedWS/private, ngân sách đánh toàn nhân vật qua đổi map/stream, movement/currentzone và tombstone/deathreceipt/claim nguyên tử; không lấy post-check làm thay thế. Transport chưa đủ để mở PRIVATE_FARM_V2 cho người chơi.

## Phòng riêng theo nhân vật — thay thế namespace cũ, vẫn chưa mở gameplay

Checkpoint RED efe2e5a yêu cầu cùng uid/slot/currentCID dùng một DO qua các map, storage tách theo zone và store không giữ cache cũ. Namespace hiện tại là `private-farm-v2:uid:slot:cid`, không chứa zone; mọi yêu cầu vẫn phải qua kiểm D1 zone/mode/cấp/HP/freshness và xác minh chính xác DO ID. Mỗi zone dùng `pve:v2:zone:<zone>:meta` và `pve:v2:zone:<zone>:actor:<slot>`. Gateway tạo store ngắn hạn theo zone đang xác thực, không giữ 38 snapshot trong bộ nhớ phòng. Metadata/actor bên trong vẫn schema v1; v2 ở đây là namespace/phân vùng storage, không phải migration nội dung actor.

Queue WeakMap dùng chính storage object của character DO làm khóa, dùng chung cho tất cả store/zone trong isolate. Mỗi work tải mới từ storage, ghi thay đổi trong transaction rồi bỏ cache cả khi thành công/thất bại. Vì vậy hai store đã đọc trước đó không ghi đè stream/actor mới; retry cùng seq không quay RNG hai lần. Queue hiện chỉ bảo vệ thao tác store, **chưa** bao gồm alarm/publisher/budget vì các luồng đó chưa tồn tại. Khi nối chúng phải đưa toàn bộ atomic unit vào cùng đường serialize, không lồng queue gây deadlock và không cache budget riêng.

Không migrate hoặc đọc lại namespace v1 theo zone: private V2 chưa từng deploy và flag chưa cấu hình, không có dữ liệu private cloud cần chuyển. Tách namespace rõ ràng; nếu thực tế vận hành khác giả định này thì phải kiểm inventory/migration trước, không tự nhập trạng thái cũ. Những đoạn mô tả pve:meta/room-v1/queue riêng store ở trên là lịch sử checkpoint trước và đã được thay thế bởi mục này.

Bộ store kiểm thêm hai instance đã peek rồi nhận cùng command, stale stream sau instance khác enter, các zone cùng chạy không ghi mất actor của nhau, giữ khóa cấp nhân vật ngoài prefix, cold restore từng map. API ghép Worker+Phong thật kiểm 145->140->145 dùng đúng một DO, pool khác UUID, không dùng được stream map cũ ở map mới, cold phòng vẫn giữ actor gốc. Hai test focused đạt; review JS độc lập không còn finding áp dụng. 71 script hiện có trong runner đạt, 46 file lịch sử thiếu; chưa xác nhận hai baseline phong/smoke. Ca parallel-zone/khóa ngoài prefix được thêm và chạy lại focused sau lượt tổng, đạt. Báo cáo: docs/CHUAN-HOA/private-farm-character-room-tests.json.

**Phần còn thiếu không được bỏ qua:** chưa có thuật toán attack budget, hit/damage/death/tombstone/EXP/loot receipt/frontend. Phòng chung mới tạo nơi lưu ngân sách qua map; chưa chứng minh giới hạn đánh đã được áp dụng. Shared QC vẫn dùng phòng riêng theo zone và budget độc lập: chỉ kiểm c0/c1 không ngăn tiêu burst riêng bằng cách chuyển mode liên tiếp. Trước activation phải có authority chung hoặc giao thức chuyển mode chuyển cả ngân sách đã dùng, không reset burst. Pending death index/grant phải khớp khi restore; tombstone giữ tới khi replacement commit; nguồn rơi đổi phải có chính sách failclosed/migration rõ. Staging tiếp tục giữ bản hiện tại, không deploy nền chưa nối đủ gameplay.
