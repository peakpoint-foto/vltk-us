# Tổng bàn giao GREEN nhóm 2 sau e101dcd

## Điểm lấy nguồn

Checkpoint code cuối đã review cập nhật: **54b50a4eabf8374dc488ade5752a8aa6e968ccc4** (TK actor), sau **88cbd0c4193756837b1acc7068e34230ed254ea0** (TK revive). Ảnh/tài liệu revive tại **0c06f59a1e5b4f50fef8fd9c764707fc33e7d31c**; actor tại HANDOFF-GROUP2-TK-ACTOR.md/evidence-tk-actor trong commit docs cập nhật này. Repo `E:/ALL JX/NEWEST/WEB VERSION`, nhánh `audit/sn-mcv-combat-budget`. Không lấy HEAD hoặc cả working tree: CMS/portal/wiki có commit và WIP riêng. Actor đã qua review/strict14/client6/native9/game hai phe; checkpoint tổng hợp acdf5f1 trước đó nói actor còn RED là lịch sử trước bước GREEN này.

Theo điều phối, candidate đã có e101dcd thành f30c6bd, không nhập lại. Điều phối mới báo candidate staging d21b427 và patch /ws b473bdd đang chốt; đây là thông tin từ session final, **chat nguồn chưa tự xác minh bản deploy đó**. Session final `01a1da56-27f9-7333-877f-d9dd7fc4dbe3` giữ quyền tích hợp/deploy duy nhất. Nguồn này không deploy và không chờ hoàn tất toàn goal mới bàn giao.

## Chuỗi patch nguồn có phạm vi rõ

Nhập **những patch còn thiếu**, theo thứ tự dưới; đối chiếu patch đã có trong candidate trước khi nhập. Không cherry-pick range vì có commit CMS/portal/wiki xen giữa.

| SHA đầy đủ | Phạm vi |
| --- | --- |
| 017c08e0ff8a60d940a1eb9f9f7bea0bc7cb371a | RED entry receipt; dependency kiểm thử, không deploy riêng |
| af509a955edb61b6a4a5c78b49e86fdf2f7a56cd | Server shared signed VA/VD entry, canonical denials |
| b5d1c4c57be892caf8572ede3cf486905e0c3a18 | Client entry queue/Main/ViemDe, health ACK/barrier/lostACK |
| f8fbb07b43cebf4749ed96bbcc3a3bc645ac3f86 | Đóng mọi unsigned VA/VD entry alias, fixture migration/native regressions |
| 694a76cabfdbb01444d2363b75882744408b29c5 | Orphan VA/VD recovery giữ corpse/quyền thưởng, bootstrap failclosed/raw guard |
| 21d56ba861c3f5465489440e886717343a1217ac | TK rejected-hit relay gate và canonical capped damage |
| 88cbd0c4193756837b1acc7068e34230ed254ea0 | TK signed revive, D1 faction/clock/CAS, old World pulse fence, readonly saved login |
| 54b50a4eabf8374dc488ade5752a8aa6e968ccc4 | TK D1 actor/life frame admission, canonical declared skill, no client bot owner/tkh authority, actual producer chains |

Tài liệu và ảnh (không đổi code artifact):

| SHA đầy đủ | Đường dẫn trong docs/AUDIT-ONLINE-20261113-2237 |
| --- | --- |
| 2eac66e168f4a659530c4edcd7362a291b8fcd65 | HANDOFF-GROUP2-ENTRY-VA-VD.md; evidence-entry-final/ |
| c4c2d1b73f9845088b5acbeb8aef3904c0f11669 | HANDOFF-GROUP2-ORPHAN-RECOVERY.md; evidence-orphan-recovery/ |
| 5fadc65bb8e3e1874eccecf07d2e65d2f78e277e | HANDOFF-GROUP2-TK-HIT-ADMISSION.md; evidence-tk-hit/ |
| 0c06f59a1e5b4f50fef8fd9c764707fc33e7d31c | HANDOFF-GROUP2-TK-REVIVE.md; evidence-tk-revive/ |

## Code/contract và dependencies cần đi cùng nhau

Entry: activity-entry.js, movement-intent.js, API travel/vuotai/viemde, Queue/Main/ViemDe và helper fixtures. Orphan: activity-orphan.js/activity-recover.js/character-state-view.js/movement-anchor.js/nhip và Main startup/Queue. Không deploy raw private-zone gate trước client recovery/entry tương thích. Không xóa active/malformed run để “cứu” anchor.

TK relay production chỉ backend/src/phong/tongkim.js. TK revive production: backend/src/tongkim-revive.js, revive-state.js, api/revive.js, api/nhip.js, src/game/main.js, src/game/tongkim.js. Sau revive mới, TK pulse cần frame CID/epoch; backend và client phải phát hành cùng phiên. Actor production bổ sung backend/src/tongkim-actor.js, phong/index.js, phong/tongkim.js, src/game/tongkim.js và tkbot.js; không nằm trong SHA88cbd0c, nhập riêng SHA54b50a4. Không kéo file WIP từ disk. Toàn đường tkn/tkd mới cần frame và canonical ref; native corpse FIFO barrier/callback/gateway tests và ảnh trong handoff actor mới.

Các điểm cần xử lý conflict thủ công khi candidate đã sửa cùng file: Main travelAction/vaoGame/loadZone/applyServer/travelFrame, nhip source guard/character view, travel/entry aliases; giữ bản /ws và các thay đổi đã xác thực của final. Không dùng ours/theirs toàn file hoặc đưa foreign luckyIcon từ working tree vào patch nhóm 2. Kiểm lại actual files của mỗi SHA bằng git show trước khi nhập.

## Kiểm chứng đã chốt và ảnh

| Checkpoint | Bằng chứng local đúng build |
| --- | --- |
| Entry | strict9/client2 + native HTTP6/schema4/transaction2 và storage/WS hồi quy, actual Main VA/VD mất ACK rồi tải lại; Worker ffc702884a18692553782dce966b9d3cd1cc29158a8274ec0971e659ac2ec155 |
| Orphan | strict8/native7 **real Worker restart**/actual Main hai bãi480+853, corpse giữ0HP/441 sau transport rồi public revive riêng; Worker6715cabe68410ee25b97f2c30e3c4c3c262598951c20d7242fe6b815025d3857 |
| TK relay | admission13/regression11/schema5/native7, hai WS thật hai gói giả không tới nạn nhân, đúng một đòn server; Worker57ca6ce2256bf523843a7ff2dce13d34f17e0e6e944def6d0a4707fb57c6d33c |
| TK revive | strict8/client5/native8 real restart+concurrent/CAS overlap, actual Main hai phe corpse→commit200/abortACK→reload/replay, late pulse409; Workere7a7c38edbd5fc7d293cf0729482fbd3e5e351b91731f51ce0e69464bd7a878b |
| TK actor | strict14/client6/relay13/bot11/socket7/WS6/native9 + actual game hai phe nonhost/lostACK/reload; Worker4bafb072ad343be16b2e764a9aff0d99d4cb66ac0d6d496306ea0fde4fb00554, source hashes và ảnh mới trong HANDOFF-GROUP2-TK-ACTOR.md |

Các báo cáo trên đã qua review theo phần JS/SQL/Python; findings startup TK tự tăngepoch và nhãn phe chưa xác minh đều được sửa, chạy lại hai phe trên source cuối. TK revive Main SHA256 b4b832034c67c353dbb422f106c2556b95e753e64295162886786f13de3a80e9; TongKim e441fb40e774d0e1011a9b3ccc54e67ba22ce5527d7786d836f9041961f67a69. Summary JSON và ảnh lưu cùng checkpoint, không chứa credentials.

Ảnh gameplay cuối: evidence-tk-revive/tk-0-corpse.png, tk-0-unknown.png, tk-0-revived.png và bộ tk-1 tương ứng. Đây là game local thật, corpse được seed; không chứng minh combat gây chết. Ảnh relay riêng là báo cáo gói tin, không phải game/staging. Các runtime/fixture của những checkpoint GREEN đã terminal/disposed; không giữ tiến trình để final phải chờ.

Final chạy lại các bộ liệt kê trong từng handoff **trên candidate sau tích hợp** và chụp smoke cùng artifact staging cuối. Hash nguồn local này không tự chứng minh candidate hoặc deploy/edge. Không nhận một suite hẹp là toàn quyền combat hoặc khả năng chịu tải.

## Rollback và gate còn mở

Giữ nguyên receipt/history/CID/death/resource ledger; không reset dữ liệu để rollback. Rollback phải giữ contract client/server cùng thế hệ, đặc biệt pending activity-recover và TK frame sau signed revive. Không mở lại unsigned alias hoặc ghost-hit relay trước validation. Chỉ đối soát thay đổi code nằm trong các SHA rõ; không revert CMS/portal/wiki/config của luồng khác. Nếu chỉ tích hợp một phần, chưa bật gate cần client mới trước khi client đã có đường hợp lệ tương ứng.

Checkpoint này chưa đóng F26/TK: room HP/death/scoring/AI chưa thống nhất D1, skill/ref/status/crit/cooldown/range/cast chưa đầy đủ, TK signed run/entry/exit/trap/legacyclockrepair và automatic in-session unknown-ACK retry còn mở. Raw TK exit vẫn là đường vòng của policy8giây nên chưa gọi là thời gian hồi sinh bảo đảm toàn game. Profile100người×60vòng1Hz gần nhất vẫn FAILED11vòng/65,63giây; Assets/edge/vận hành/restore và toàn goal tiếp tục active.

## Bổ sung cuối — TK PvP bền vững (14/11)

Nhận sau SHA54b50a4: **`2b4f07c7605a66a79bad0014a807eb1ca7eac04f`**. Hand-off chốt tại [FINAL-HANDOFF-GROUP2-TK-PVP.md](FINAL-HANDOFF-GROUP2-TK-PVP.md), kèm migration0020, đầy đủ dependency/file/command/rollback/gate và ảnh game thật. Chỉ cherry-pick explicit SHA; parentdde08f4 là RED nội dung của luồng khác, không nhập range hoặc HEAD.

Player→player tkn đã lưu HP/death/cursor/kill score trong pair-CAS D1, replay readonly, healthStamp chặn pulse cũ. Receipt delta và đóng trận giữ điểm lethal khi mất ACK/race; finisher cũ không đóng trận mới. Worker tkMo không còn echo join làm hết quota socket. Bot/NPC/DoT/heal và payout toàn trận vẫn chưa thống nhất, không suy diễn thành fullcombat.

Clean export cuối: durable22/client6/schema1/actor14/producer6/relay13/TK11/revive8/client5/canonicalclient/socket7/WS6 PASS; native TK10 + revive9 realrestart PASS; actual Main victim real authenticated WS normal→lethal→replay→signedrevive mấtACK→reload→oldhit replay PASS. Worker SHA256 `7eb929517149f9f9cf5743f6633a865c79e8fafc4b46f0d6cedcbecf1867d4b0`; Main `18c71c9e36b3dda1740601efe4c1426b393d169723e8a42e14f079f3008aabdf`. Ảnh/JSON/log focused mới tại `evidence-tk-pvp/`. Chưa deploy/edge; final là soleowner, cần migration trước writer và worker/client cùng thế hệ. Các gate tải100/Assets/AI/range/lifecycle/vận hành vẫn mở, goal active.

Kiểm ghép bổ sung: [KIEM-GHEP-GROUP2-TREN-FINAL-620EB97.md](KIEM-GHEP-GROUP2-TREN-FINAL-620EB97.md). 9patch áp sạch vào index riêng từ620eb97, tree d2f4c406; 15focused+4native/QA PASS Worker aef54413. Chưa nhập final hoặc deploy, chưa actualbrowser composite. Ảnh bảng đo mới và raw exit/log được lưu riêng khỏi ảnh game nguồn, tránh đánh tráo bằng chứng.
