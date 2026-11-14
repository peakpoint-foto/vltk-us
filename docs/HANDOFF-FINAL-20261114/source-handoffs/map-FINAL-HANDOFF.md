# FINAL-HANDOFF — nhóm3 map/NPC/resource/cast

Chốt theo yêu cầu giới hạn thời gian ngày14/11/2026. Không mở phase mới sau bàn giao. Worktree E:/ALL JX/NEWEST/.codex-worktrees/server1-map-npc-drop; nhánh phase/server1-map-npc-drop. Không sửa/hoàn tác workspace WEB VERSION hoặc mã session khác.

## Checkpoint và cách tích hợp

- GREEN resource reply: 94ea85760809fd29c0fb09e59d1cdb2388cceff6. Đã review và kiểm Worker/D1/DO MP/HP, revision/CID/World, stale reply, entry hydration và pending potion.
- GREEN local paid attack: 58512658f2dd9fb06f17a256d50b46a995292e5a. Đã review không blocker,10focused suites và browser main thật đạt. Đây là checkpoint thử nghiệm, không phải hoàn thành toàn privateV2 hoặc phê duyệt activation.
- Base ancestry nhóm3: f60db042dbb107ee3125d8e56089c7a8d9e11c81; 106 commit sau base, delta214file. Tất cả fullSHA/order/files trong CHUAN-HOA/group3-dependencies.json.
- Final đang tích hợp mốc aa240eec326b6a5a3fd73efc5050dceb60da0101 theo điều phối; đây không phải tự đọc candidate mới nhất. Từ mốc đó đến code có 24commit/71file, thứ tự dưới đây. Ưu tiên merge ancestry vào candidate riêng. Nếu cherry-pick, giữ thứ tự đầy đủ và kiểm dependency; không lấy94ea857/5851265 riêng hoặc ghi đè main/world/nhip/room-rewards đang WIP của final.
- Không có source-code WIP chưa commit tại lúc chốt. RED checkpoints được giữ để truy vết; không coi chúng là bản deploy độc lập. Tài liệu này/manifest nằm ở commit bàn giao sau code checkpoint.

1. 38f129040333c1fd76f150a5f6cd5b7cf4c067a5 — docs: hand off durable combat epoch binding and cancellation limits
2. 601d6ed943a596c303405c3d42c1b5242285d74f — test(red): manage private pools and epoch handshakes through World lifecycle
3. 3ef4fe1442f70016e5c70e9a9dc73dc06a66efd9 — test(red): reject delayed farm entry before replacing the current epoch stream
4. 59c2f6bc3592b473da10da39bf513b2d7ba06273 — test(red): retain auto intent and rebind cursors before character switch pulses
5. 57e0ee40f5ee365cd5644a9505d19d80998bce95 — test(red): retry a transient position handshake failure
6. 601a57de4df00b1e6d28f16b3895b7a4ac8f2ac0 — test(red): preserve auto preference when leaving a paused handshake
7. 70bf175bf822cab1c620024f29376edc1e5599c2 — feat: stage opt-in World lifecycle with server private pools and guarded recovery
8. 5ce089b1e352598861ebe038adc9530054a42a0e — docs: hand off opt-in private lifecycle with fresh local evidence and release gates
9. 0ce6a1f5321c5082aacabefaf5c0d5d58b26de34 — test(red): retain wounded native actors while moving the private density pool
10. 5a4afb1444c2494cc91b2e6408d92cc1d2cca102 — test(red): use compact density cutoff while preserving visible actors
11. d2e18a626863b0f7da331512c037c7a18e2e8361 — feat: keep compact private pools near movement without rerolling native victims
12. 471a52069e28c89d82f4fe6af9b37b3d7c292244 — docs: hand off compact density movement with fresh local screenshots
13. 06a7563be4e478c3c567e5b8833922bf3970a3fe — test(red): surface earned private bosses through the main lifecycle
14. 0a0410a18c310c8dc630c891e049f3a3116611e0 — feat: surface earned private bosses with source identity and guarded placement
15. b121b9b1d4adc69a6a1d01b1aa0bb4dd73c05984 — docs: hand off earned boss lifecycle and fresh local combat evidence
16. 10777a3969e944cae3c94eb2606015f960413333 — test(red): reconcile cast MP and HP from fresh revision-bound replies
17. eb28c0f91ac22f51e63d1afeeebf67429eb2cfeb — test(red): publish only current validated farm replies to resource consumers
18. 6b8edb8d37c39f078d600892d25a822045b6da35 — test(red): inspect paid pending commands without mutating exact retries
19. b5c71b3c13e8c4632ef419984e8495647149c5a4 — test(red): hydrate entry resources and preserve unacknowledged potion tails
20. 94ea85760809fd29c0fb09e59d1cdb2388cceff6 — feat: reconcile paid farm resources through validated revision-bound replies
21. 260feb21cb4877abf31947bc13d6af903f193b12 — test(red): bind actual attack animations and child impacts to paid cast identities
22. 91064dc89b6a73d09fcbb3d7184663395a708a75 — test(red): install and close paid attack hooks through farm lifecycle
23. 54d155030d852ee7a99c352fe09cac09ac8d9b23 — test(red): reject nonenemy callbacks and cover slow paid windup
24. 58512658f2dd9fb06f17a256d50b46a995292e5a — feat: bind private attack animations and child impacts to prepaid cast identities

## Hợp đồng tài nguyên để final nối adapter — một owner MP

Branch này KHÔNG thêm writer MP mới: private-farm-resource-reply.js chỉ đọc D1; resource-sync/client/lifecycle chỉ đối soát hiển thị. Owner debit vẫn private-cast-payment/settlePrivateMana trong character queue + CID/versionCAS đã có. Không sửa applyReviveState của final và không dùng client hp echo để hồi sinh.

Public farm reply thêm privateResources={v:1,cid,at,mana,hp:{hp,hpMax}} khi hero đã có managed mana. mana gồm CID/rev/MP/max/potion. Gateway lấy fresh current character và kiểm position binding sau DO trước publish. at=max(server Date.now,privateMana.t); client serverNow là ước lượng phục vụ callback expiry, không authority.

applyCastResources áp HP+MP cùng mana revision: reply cũ/crossCID/crossWorld/malformed không áp một phần. SnapshotHP hiển thị được giới hạn theo native resource profile, không tự chuẩn hóa/ghi lại D1HP. Final phải giữ invariant mọi transition tài nguyên liên quan phát revision mới. Main truyền preservePotion=()=>pending.uong.size>0 qua entry/run/retry để cast reply không xóa tail thuốc local chưa ACK. adoptReply nhận full authenticated entry, kể cả pool đầy không có command theo sau, nên clock/resources không bị rơi mất.

Revive adapter là việc final đang sửa: khi đổi mau/xóa chet cần advance privateMana.rev/t đúng CID và hủy privateManaPotion/tail cũ cùng transition; không tạo owner MP thứ hai. Theo báo cáo điều phối, adapter cũ có thể làm revive110MP thành205 từ19×5 tail. Branch này không tuyên bố đã sửa lỗi đó. Kiểm riêng revive/death/pendingdrink với checkpoint này sau merge.

srv.privatePosition nonce/epoch vẫn bind farm stream và prepayment; giữ AA240 guards. Rời World đóng bridge/cursor context, source callback cũ không được áp tài nguyên hoặc hit vào World mới. Khoản prepaid hợp lệ đã commit rồi bị cancel không refund theo policy hiện có; không tự trả mana khi retry/đổi map.

## Hợp đồng cast và chiêu con

Root castStart đợi một casts:[rootID] được server nhận, lấy paid UUID/level rồi mới chạy animation. castPay giữ cooldown presentation nhưng không debit lần hai. Opaque token đi qua root/child/start/fly/collide/vanish/repeat/dash; chỉ callback target.enemy có damage, không visual/show/NPC/clone/khácroot mới gửi UUID hit. Private misHit không cộng local damage, steal, poison, curse hoặc luyện kỹ năng. Buffer hữu hạn1024, packet tối đa64 hits, một pump tuần tự; pending retry giữ nguyên packet/seq, không gửi cast mới để chữa mất ACK.

Payment precedes animation nên compiler thêm max windup5500ms từ atkFrames(18,-90)/18×1000×0.55 cho3020 attack-level snapshots, trừ dash tức thì. Effect-window giữ riêng khi tính hit quota:5160 levels/311roots giữ nguyên cost/level/perTarget/total, chỉ attack window và source hashes đổi. Mang cả vocong.js + compiler + private-skill-policy.json; thiếu catalog mới có thể hết permit khi animation chậm.63root thiếu pack vẫn bị từ chối rõ.

Nonattack buff/curse/move chưa có authoritative producer nên bị chặn trước payment, không fallback miễn phí. Aura/trigger/status/DOT và native damage/collision/resource effects vẫn là việc còn mở, không được coi allskills đã hoàn thiện.

## Files và kiểm chứng

Files mới quan trọng: backend/src/private-farm-resource-reply.js; src/game/private-farm-skills.js; backend/test/private-cast-resources.mjs; backend/test/private-farm-skills.mjs; tools/kiem/private-paid-skills.mjs. Files phải merge cùng: backend/src/api/privatefarm.js/private-skill-policy.json, src/game/private-farm-client.js/private-farm-lifecycle.js/resource-sync.js/vocong.js/world.js/main.js, tools/chuan-hoa/private-cast-envelope.mjs và runner. Danh sách đầy đủ delta trong manifest, không dùng danh sách rút gọn này để cherry-pick thiếu.

10 focused scripts đạt/0failed: private-farm-skills,private-cast-resources,private-farm-client,private-farm-lifecycle,private-farm-basic,private-cast-envelope,private-farm-casts,private-cast-payment,private-skill-policy,private-mana-ui. Command mỗi file: node --import ./backend/test/register.mjs backend/test/<name>.mjs. Catalog: node --import ./backend/test/register.mjs tools/chuan-hoa/private-skill-policy.mjs --sinh và kiểm5160 rows. Báo cáo private-paid-skills-focused.json/verification.json. KHÔNG rerun fullsuite do time limit;98fullpass/46missing là baseline phase0a0410a trước đó, không được đổi thành100fullpass cho checkpoint mới. Final chạy hồi quy candidate trước deploy.

Browser: node --import ./backend/test/register.mjs tools/kiem/private-paid-skills.mjs. Main clickMob với ownedskill10 thực hiện prepay/animation/child216/UUID hits:2casts, MP D1/UI118→114, source template3 level33/hệ1/HP1005 chết, một death grant, source armor:53 ra đất/nhặt1món, claim/alarm replay không thêm. Payment thứ3 được giữ phản hồi sau commit rồi đi53: không phát đạn/hit từ World cũ, actorHP935 giữ nguyên.0pageerror/0lifecycleerror; HP-cost32 được kiểm Worker/unit, chưa browser. Fixture STR1000/EXPgầnmốc và selectedRNGseed chỉ để quan sát itempath, không thống kêdroprate; save.json không đổi, browser/server3039 đóng, RNG khôi phục.

Ảnh LOCAL mới trong CHUAN-HOA: private-paid-skills-casting.png, private-paid-skills-ground.png, private-paid-skills-picked.png, private-paid-skills-cancel-city.png. JSON private-paid-skills-browser.json liên kết source/grant/item. Không dùng chúng thay candidate/edgeproof. Mỗi phase báo ảnh thật và môi trường.

Build Wrangler4.162.0 --dry-run config backend/wrangler.phase-deploy.toml đạt; kết quả cuối trong verification.json. Không deploy hoặc thêm PRIVATE_FARM_V2, controller không auto-installed. Review không blocker trong phạm vi này; không phải approval mở feature.

## Trạng thái external và phần còn mở

Theo thông tin điều phối, staging dùng SNhotfix80d4680/versionbac65ffc trên baseb473, privateV2off. Đây là báo cáo được chuyển tới, không phải cloud readback của nhóm3. Không ghi staging vẫn ở version5506e... cũ dựa lịch sử. Final soleowner tích hợp/deploy shared staging; nhóm3 không deploy.

Cần final xử lý adapter revive MP/potion nêu trên; merge conflict theo ngữ nghĩa và kiểm fullsuite/candidate/parity. Còn full paid effects/status/DOT/aura/trigger, server geometry/range/cadence/travel/mode authorization, nguồn HP/ST/party/steal/shield/rest, error/retry UI, reconnect/multitab/deadlogin/revive/AI, regression NPC chức năng/wildlife/sharedQC/native và38map trên candidate/edge. Giữ quests đã kết thúc, không mở thêm. Không reset actor/bosscredit/seed/budget/outbox/receipts để ép xanh. Goal tổng chưa được chứng minh hoàn tất.

Bước tiếp: final đọc manifest+contract này, ghép vào adapter của mình, kiểm revive+paid packet/callback cancellation+pending potion, chạy hồi quy candidate, sau đó quyết định deploy một lần và đọc lại version/assets/API/chụp ảnh edge. Không mở phase mới ở nhánh này theo yêu cầu chốt ngân sách.


## Bổ sung trạng thái tích hợp đã quan sát — 2026-11-14T16:45:02.039Z

Snapshot wait_threads của phiên final01a1da56-27f9-7333-877f-d9dd7fc4dbe3, revision119, xác nhận thread đang active. Trong thông báo mới nhất, final báo127/136 bộ đạt,9 bộ chưa đạt và3 tên test không có trong checkpoint được ghim. Final đang giữ candidate nhóm3 ở WIP, không commit GREEN hoặc deploy; còn chẩn đoán thuốc trong chuanhoa và HUD Sơ nhập theo bước thư420/430. Một số test giả định shared trên mọi map trong khi gate hiện chỉ mở319.

Đây là trạng thái do final báo qua snapshot chat, không phải nhóm3 tự chạy lại hoặc phân loại9 lỗi ấy. Các GREEN94ea857/5851265 và10focused/localbrowser ở trên chỉ thuộc nhánh riêng; không dùng chúng để tuyên bố candidate/edge đã đạt. Không có sửa production hoặc phase mới trong lượt đối soát bàn giao này.
