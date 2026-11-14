# Bàn giao nhóm 2 — entry VA/VD sau e101dcd

## Trạng thái và phạm vi

Checkpoint GREEN cho shared signed entry VA/VD, tương thích receipt exit/revive đã bàn giao ở e101dcd. Không phải GREEN toàn F26, TK hoặc toàn quyền combat. Chưa push/deploy từ chat này; chưa nhập candidate và chưa kiểm chứng edge. Session final `01a1da56-27f9-7333-877f-d9dd7fc4dbe3` là đầu mối tích hợp/deploy staging duy nhất theo điều phối nhận từ `01a1da35-1ada-7662-a92a-269fd68bc230`.

Repo nguồn: `E:/ALL JX/NEWEST/WEB VERSION`, nhánh `audit/sn-mcv-combat-budget`. Không dùng Git ở thư mục cha. Candidate đã nhận e101dcd thành f30c6bd theo thông tin điều phối; không nhập e101dcd lần nữa.

## Danh sách commit cần nhập, theo đúng thứ tự

| SHA nguồn đầy đủ | Nội dung |
| --- | --- |
| 017c08e0ff8a60d940a1eb9f9f7bea0bc7cb371a | RED contract entry receipt, dependency của các test sau; không deploy riêng |
| af509a955edb61b6a4a5c78b49e86fdf2f7a56cd | Server signed entry + canonical eligibility denials |
| b5d1c4c57be892caf8572ede3cf486905e0c3a18 | Client queue/Main/ViemDe entry barrier, health ACK, lostACK recovery và ảnh |
| f8fbb07b43cebf4749ed96bbcc3a3bc645ac3f86 | Đóng unsigned bypass ở mọi entry alias; cập nhật fixture và kiểm hồi quy storage/WS |

Bản bàn giao này là commit docs tiếp theo, SHA được báo ở chat. **Không cherry-pick một range từ e101dcd tới HEAD**: xen giữa có hai commit của luồng wiki `ef8c60dcbb825578d2df1d788a86b04b1b098d42` và `bf475ce2d42d1f2d1b0e15949ce1513eb951b04e`; chúng không thuộc nhóm2, commit wiki sau là RED chưa có module. Chỉ nhập danh sách rõ ràng ở trên và docs bàn giao. Không đánh giá cả nhánh dùng chung là GREEN từ các test của nhóm2.

Baseline candidate cần đủ những dependency đã có ở cây e101dcd: shared movement intent/CID/registered drink stream, epoch/paired position, activity schema/history, canonical health/revive state, CharacterView và queue/client transport. Nếu candidate chỉ có patch e101dcd mà chưa có các dependency đó, phải đối chiếu import/tree trước build, không suy từ việc cherry-pick thành công. Không thêm commit trước e101dcd trùng vào candidate theo mặc định.

## Hành vi và thứ tự reader/schema

`/travel` kind activity-enter và `/vuot-ai`/`/viem-de` viec vao đều yêu cầu registered intent CID/stream/seq/from/epoch. VA cap1/2 và test1 nằm trong fingerprint; server vẫn tự quyết cấp, lệ phí, giới hạn ngày và TEST_MODE. Exact last receipt ACK trước eligibility, trả trạng thái hiện tại; không mở UUID mới hoặc thu phí nữa sau mất phản hồi. Body intent sai/thiếu không thể vào qua alias cũ.

Entry fee/run UUID/position/epoch/receipt cùng character CAS. Eligibility failure trả nguyên NV/drinks/CID/ver/epoch của row đọc ban đầu, để queue reconcile và bỏ pending mà không lộ clone đã normalize. Entry success có canonical health, bao gồm HP0 nếu replay cũ gặp lần chết mới.

Client chờ pulse, flush HP/MP và pending combat, đọc canonical info để fence origin, persist trước send. Unknown giữ đúng packet qua reload/new drink stream. Entry không nhận run/death từ client. Cả Main, ViemDe và helper __vaGoi dùng actual adapter; thin protocol fixture cũng đổi sang queue/transport thật, không giữ bypass riêng cho test.

Không có migration/table/column hoặc flag production mới. Dùng characters.data.srv.travel và srv.travelEpoch, run UUID trong hero.va/vd.dang và history đã tồn tại. V1 sessionStorage queue reader mới chấp nhận activity-enter; reader cũ có thể không đọc được pending mới. Chuỗi logic là server support → client reader/consumer → unsigned closure, nhưng session final cần tạo **một candidate đầy đủ và một artifact kiểm chứng trước khi deploy**, không deploy checkpoint RED hoặc closure thiếu client. Tab client cũ gửi unsigned entry sẽ nhận409 và cần tải lại; cache/version rollout còn phải được final kiểm ở staging/edge.

## Kiểm chứng artifact nguồn

Export từ index: `E:/ALL JX/NEWEST/.audit-release/combat-2825d01`. Worker SHA256 `ffc702884a18692553782dce966b9d3cd1cc29158a8274ec0971e659ac2ec155`.

| Nhóm | Kết quả |
| --- | --- |
| activity-entry.mjs | 9 strict groups, gồm unsigned aliases409 và exact row/version không đổi |
| activity-entry-client.mjs | actual queue/sendTravel denial + actual Main unresolved-pulse ordering,2 nhóm |
| activity-travel/activity-atomic/server-transfer | 11/16/13 nhóm; assertion cũ giữ nguyên, signer fixture hợp lệ |
| vuotai/viemde/stale-pulse | 5/13 và stale VA/VD source gate qua |
| activity-travel-runtime | 6 full HTTP/auth/D1 groups: unsigned aliases, signed entry/replay, persisted restart, history rollback, runA/B, actual VD WS admission, CID/account |
| activity-schema-runtime/activity-runtime | 4/2 nhóm native qua cùng Worker hash |
| vd-durable | 15 nhóm actual production room trên storage fixture; snapshot/reward/teammate invariants giữ nguyên |
| vd-storage-runtime | 4 nhóm real local DO storage, abort-after-put/reset/competing hits/settle once |
| vd-ws-runtime | 4 nhóm real cookie/WS/D1/workerd restart và revoke combat sau exit |
| vd-browser.py | 2 Chromium sessions dùng actual Net/taoDoi/queue, ACK độc lập/replay/reconnect/reload; World giản lược, không nhận là full gameplay |
| activity-game-browser.py va/vd --entry-loss | Full Main/World actual consumer, entry200 rồi abort;3intervals D1 point/run/gold/epoch ổn định trong khi client53, reload đúng UUID và health/pending; tiếp death/exit lostACK/reload đúng2history; không pageerror |

JS review clear cho closure và fixture migration. Python driver không đổi semantics ở lần đóng bypass này. Browser entry checks chứng minh reload không thu thêm; phí đầu tiên/một epoch được strict/native kiểm riêng. Death do fixture đặt D1, không phải proof nguồn combat; entry qua actual consumer/helper có sẵn, chưa click toàn hội thoại NPC. Native rollback log D1_ERROR là trigger lỗi cố ý và có assertion hoàn tác.

Client bytes browser khớp index:

- Main `ac4adc6a65313dfe48cab304c1475dace79f2562ad95e6d86eb0c2581c84ec68`
- Queue `a8388e5b5a3d0a603fa913f0b1db26de93ed6be69a8981d705fce2b1111c7d17`
- ViemDe `a04a434e0252409d7b035adc1434beac4ad86550c1728f1c04c9904f8f7a7244`

`evidence-entry-final/browser-summary.json` rút từ raw report đã assert, có exact entry packet, run/point/gold/epoch, final history, client hash và SHA ảnh. Raw report tại `.audit-release/tmp/activity-va-browser.json` và `activity-vd-browser.json`. Tất cả fixture/process của lần kiểm này đã terminal hoặc dispose; không để server loopback chạy nền.

![Vượt Ải sau entry lostACK và reload](evidence-entry-final/activity-va-entered.png)

![Viêm Đế sau entry lostACK và reload](evidence-entry-final/activity-vd-entered.png)

## Phần chưa đạt và rollback

Còn signed orphan recovery, TK respawn/room generation, nguồn death/health/skill/combat, VA progress/xongDot, Hành nhân thật, NPC range/permission matrix, toàn rawzoneguard,100người/60vòng1Hz,Assets-edge/vận hành/restore và AI/dự đoán/tầm đánh. Profile100 gần nhất vẫn failed11vòng/65,63s, không đổi target. Không dùng checkpoint entry để đóng toàn mục tiêu.

Final cần rebuild/hash, chạy test và browser trên candidate hợp nhất rồi mới deploy theo lịch duy nhất; hash local ở đây không chứng minh artifact candidate hay edge. Rollback phải giữ cặp backend/client tương thích và gate failclosed; không revert riêng làm mở unsigned entry, không xóa ledger/history/pending để né lỗi. Chỉ sửa/commit phần nhóm2; Main luckyIcon của luồng NPC và các file wiki/portal khác được giữ nguyên ngoài patch nhóm2.
