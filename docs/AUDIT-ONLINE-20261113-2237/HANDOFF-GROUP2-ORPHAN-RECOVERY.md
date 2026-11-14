# Nhóm 2 — khôi phục VA/VD không còn lượt chơi

## Bàn giao tích hợp

Code GREEN nguồn `694a76cabfdbb01444d2363b75882744408b29c5`, repo `E:/ALL JX/NEWEST/WEB VERSION`, nhánh `audit/sn-mcv-combat-budget`. Nhập sau chuỗi signed-entry trong HANDOFF-GROUP2-ENTRY-VA-VD.md (017c08e → af509a9 → b5d1c4c → f8fbb07); e101dcd đã có ở candidate thành f30c6bd theo điều phối, không nhập lại. Docs2eac66e là bàn giao trước. Chỉ cherry-pick explicit SHA nhóm2, không dùng range kéo các commit portal/wiki RED xen giữa, gồm80962bc của luồng khác. Commit chứa tài liệu/ảnh này là bổ sung bàn giao, không đổi code artifact.

Chưa nhập candidate, chưa deploy staging và chưa kiểm edge từ chat này. Session final `01a1da56-27f9-7333-877f-d9dd7fc4dbe3` phụ trách tích hợp/deploy duy nhất. Không coi checkpoint này là hoàn tất F26/TK/combat/goal.

## Đối tượng khôi phục và quyền dữ liệu

Chỉ offer khi vị trí D1 ở VA464/480 hoặc VD853 và cả va/vd record đều absent/null hoặc object không phải array, có dang absent/null. Bất kỳ active/malformed record nào (kể cả dangling false/0/string/array) đều không bị diễn giải thành lượt trống. Không xóa record hay tự forfeiture phần thưởng. Offer SHA256 ràng buộc CID, activity, source zone, movement epoch; đọc info không ghi dữ liệu.

`/travel` kind activity-recover dùng shared registered stream/seq/CID/source epoch và opaque offer token. Máy chủ chọn fixed landing: VA về VA_DATA.ve, VD về37 qua serverTransfer/terrain chuẩn. Position/clock/epoch và receipt cùng character CID/ver CAS. Không sửa HP/MP/death/441/EXP/gold/inventory/activity metadata, không thêm history hoặc trừ lượt. Replay ACK trạng thái hiện tại, không di chuyển lần hai. Recovery chỉ vận chuyển; corpse tiếp tục HP0 và phải dùng một revive intent riêng đã có sau khi ra thành.

Startup Main xử lý pending cũ rồi đọc info trước dựng World nếu saved zone thuộcVA/VD. Recovery packet được lưu trước gửi, replay qua reload; canonical4xx được đối soát nếu có frame phù hợp. Nếu bản ghi vẫn ở ải mà chưa có valid activity, dừng trước public fallback để bảo toàn dữ liệu. VD active completed record được giữ trong bãi để settle, không tự rơi ra thành.

Review phát hiện openDrinkStream từng sửa anchor VA trước bước kiểm activity: VA không thuộc ZONE_RIENG nên tọa độ hỏng có thể bị thay bằng spawn53 trong khi dang vẫn còn. Đã mở rộng **private anchor policy cho VA/VD**, không thay toàn ZONE_RIENG: invalid/private missing anchor failclosed tại bootstrap, không cấp stream rồi âm thầm chuyển thành. Raw nhip cross-zone từ mọi VA/VD, kể cả orphan, nay bị chặn trước mutation; signed entry/exit/revive/recover là các đường hợp lệ.

## Reader/schema/flag và rollback

Không có migration mới hoặc flag production mới. Dùng existing characters.data, travel receipt, travelEpoch và history. `character-state-view.js` tách canonical response của revive và thêm recover offer; response trước vẫn giữ field cũ. Client queue V1 thêm activity-recover, cần cùng artifact với server route và Main bootstrap mới. Reader cũ không xử lý được pending mới; không deploy riêng phần chặn raw orphan khi thiếu đường recovery/client.

Không sửa source/data của luồng NPC luck, tracuu hoặc wiki. Foreign luckyIcon trong Main không nằm trong index nhóm2. Rollback phải giữ backend/client tương thích và gate failclosed, không mở lại raw transition hoặc xóa ledger/history để giải quyết lỗi. Không có thao tác reset/move DB production trong checkpoint này.

## Bằng chứng đúng build

Clean export `E:/ALL JX/NEWEST/.audit-release/combat-2825d01`, Worker SHA256 `6715cabe68410ee25b97f2c30e3c4c3c262598951c20d7242fe6b815025d3857`.

| Kiểm tra | Kết quả |
| --- | --- |
| activity-orphan.mjs | 8 nhóm strict: alive/dead transfer, preserve resource/state/history, replay, malformed/active deny, rollback, stale offer, real startup invalid464/480 deny, forced actual new-entry wins CAS, raw pulse bypass deny |
| movement-entry.mjs | source/startup/private-anchor policy qua |
| revive-api / activity-travel | 10 / 11 nhóm hồi quy qua |
| server-transfer / revive-authority / entry-client | 13 / 6 / 2 nhóm qua |
| activity-travel-runtime | 7 nhóm HTTP/auth/D1/actualVDadmission; thêm orphanVA/VD corpse transfer, exact row/ver replay sau **workerd restart thật** trên persisted disk; history sẵn có2/2 không mất hoặc tăng |
| activity-schema-runtime | 4 nhóm native, cùng Worker hash |
| activity-orphan-browser.py | actual Main startup cả480/853;200recover rồi abort, World chưa dựng/pending còn; reloadreplay đúngepoch/corpse; bấm death dialog publicrevive, serverHPdương/chetclear, clientz/x/y/HP/MPkhớp, pendingnull, vàng/EXP/lượt/history giữ nguyên |

Native group count7 bao gồm nhóm orphan mới; nhóm strict8 là số nhóm test, trong đó lặp cả hai activity và alive/dead. Trigger D1_ERROR là lỗi cố ý kiểm rollback. JS/SQL/Python review đã clear; findings private-anchor và assertions browser đã sửa rồi chạy lại. Test browser đánh dấu chết bằng fixture, **không chứng minh combat gây chết**. Metadata hỏng và invalid private anchor được giữfailclosed, chưa phải công cụ tự sửa mọi loại legacy corruption.

HTTP client source khớp index:

- Main `df9eb01833f5dc90a9684b46e73f88c356ee38d369118165da4f1562dc99a9ed`
- Queue `f9064a490f9b992275e259bdd9a603351154145a46e5f283d5f755fab019346d`

Raw local reports `.audit-release/tmp/orphan-va.json`, `orphan-vd.json`; tóm tắt và ảnh ở evidence-orphan-recovery. Ảnh chụp sau cả recovery và revive riêng: VD được recovery về Biện Kinh trước, sau đó nút dưỡng sức chọn Ba Lăng theo Web hiện có. Không dùng ảnh cuối để suy sai điểm recovery ban đầu; JSON/assert kiểm riêng53choVA và37choVD, đúngmột epoch mỗi giao dịch. Ảnh còn HUD phụ Săn Nhím undefined/undefined đã ghi từ checkpoint trước, chưa sửa ở đây.

![VA sau khôi phục và hồi sinh riêng](evidence-orphan-recovery/orphan-va.png)

![VD sau khôi phục và hồi sinh riêng](evidence-orphan-recovery/orphan-vd.png)

## Việc còn mở

TK local respawn/room generation, nguồn death/health/skill/combat, VA xongDot/progress, Hành nhân thực, dữ liệu private malformed cần quyền đối soát, NPC range/caller matrix, toàn public/TK rawguard, 100người/60vòng1Hz (profile trước vẫn failed11vòng/65,63s), Assets/edge/operational/restore và AI/dự đoán/tầm đánh. Final phải rebuild/test đúng candidate hợp nhất trước deploy; artifact/hash local không chứng minh candidate hoặc edge.
