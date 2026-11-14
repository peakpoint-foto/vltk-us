# Bàn giao tích hợp nhóm3: map/NPC, mana, cast/payment và private client

CHỐT NGÂN SÁCH: xem FINAL-HANDOFF.md trước. ResourceGREEN94ea857, paidattackGREEN5851265; mới nhất chỉ10focused+localbrowser, chưa fullsuite/candidate/deploy. Các proof98fullpass/boss/density bên dưới là lịch sử checkpoint trước. Revive adapter/ownerMP do final xử lý, không sửa tại nhánh nhóm3.

Checkpoint mã: 58512658f2dd9fb06f17a256d50b46a995292e5a. Ngày14/11/2026. Worktree: E:/ALL JX/NEWEST/.codex-worktrees/server1-map-npc-drop; nhánh phase/server1-map-npc-drop. Chỉ nhóm3 commit các file mình sửa trong worktree này, không sửa workspace WEB VERSION gốc hoặc hoàn tác chỉnh sửa của session khác. Session final 01a1da56-27f9-7333-877f-d9dd7fc4dbe3 là bên duy nhất tích hợp candidate và deploy staging chung. Báo cáo local/build không phải bằng chứng candidate đã nhập hoặc edge đã chạy.

## Cách lấy đủ dependency

Base đã ghi nhận trong nhánh: f60db042dbb107ee3125d8e56089c7a8d9e11c81. Branch chứa đầy đủ ancestry map/NPC trước base, rồi 96 commit tiếp theo đến checkpoint mã; manifest CHUAN-HOA/group3-dependencies.json ghi fullSHA, thứ tự, tất cả file delta và các GREEN chính. Giữ cả RED checkpoints theo lịch sử. Không cherry-pick riêng29fdf86, helperresource hoặc main.js. Ưu tiên merge nguyên ancestry vào candidate riêng của session final; nếu cần cherry-pick, kiểm base/prerequisite trước, dùng toàn bộ orderedCommits và resolve conflict theo ngữ nghĩa. Không ghi đè main/world/nhip/room-rewards của session khác để lấy một nhánh thắng.

Prerequisite map/NPC đã có trước base:

- 19c0be28630423d5c4e79ff99cc63f54314d1249 — feat: align native level-series spawn pairs across 38 training maps (GREEN)
- d4c86f1dbfa2fe9a0d1f4518e97ce20118735536 — fix: prevent NaN wildlife and restore Ba Lang combat death flow (GREEN)
- 73e7e820a4264af9c01fa333051567fde142112e — fix: preserve native scripted boss levels and series
- d9fcd3318a627b27fc20858891fb3a5a34ad6b4e — fix: restore Da Tau receiving and hide NPCs without implemented functions
- 9d5933ae485c83ce2565612869cdce974b081f71 — fix: persist native city crate revival points and honor exact saved destinations
- c28ae99aa72e03a162f0fb8c8aad47940b33a29a — feat: deliver durable source loot for authoritative shared victims
- ded648f12f746574027df9d38ec259138d2d47e6 — fix: align complete training guidance with native levels and actual rewards
- f60db042dbb107ee3125d8e56089c7a8d9e11c81 — feat: spawn native shared elites with durable anti-reroll tickets

Chuỗi GREEN private/resource/client (full ordered ancestry trong JSON là chuẩn):

- 9ea4805a6ac4c85472a7dc138a016b2d358c63b0 — feat: build inactive authoritative private spawn and durable stream foundation
- ac6731182f5f3f607ecb5fb1505b6e57301494c2 — feat: stage authenticated private farm gateway with strict room ownership
- d7955a44c98b7ab6711e8f459062a35ba379d468 — feat: unify private character authority and isolate fresh serialized zone pools
- 26b2f1faf347e92ff7452b52e2bead7ec6c467bf — feat: persist private damage budgets and atomic source death grants
- 6376626c95c91127b28a180836fb14061d2b8302 — feat: verify private death publication and atomically claim source loot
- a66294077e5387752f59e484b564560aac9c06d8 — feat: schedule private death delivery with durable cold-start alarm retries
- 5c82f643fcac34a9596e831b69d1cbdb51f38478 — feat: share character combat budgets across private and all QC farm maps
- e3620504c72e00ae9001a80d8dd2f3b11d149a89 — feat: isolate managed farm rewards and bind legacy encounters to server roles and levels
- 494c022ec6cb323f5c4815b69b591922baeab796 — feat: earn private boss identities with source-bound roles and durable rewards
- f5d19253cb03c878243de935027d49ba354f7f04 — feat: admit private combat from queued D1 authority before durable commit
- 0c9ff0fe7fb4666bcceffe482adaf039740b1523 — feat: derive private cast metadata from patched web skill sources
- 2bd2a561fd4162a0be39031f1f9d4e1ce1d28e26 — feat: persist private cast prepayment and source cooldown with character CAS
- 7685ca3e655dff589f69815d9bba5ed56be5dc34 — feat: bind private gateway damage to durable prepaid cast identities
- 8c0dc6132881c80578607025f34e1149bcd57cc1 — feat: enforce frozen source projectile windows and private cast quotas
- ac4994c8d1be9f975190c14cb1a92e9801318d9a — feat: reconcile prepaid mana with native basal resources and guarded UI
- 0a8ecd5abaf841ea25cb5c68580209076064df6b — feat: hydrate managed mana at map entry without refunding travel predictions
- 29fdf866c20d361bb0ecc9fefbfdb2629a4e7cfe — feat: settle managed mana potions in durable half-second ticks
- 89d5c4dd291f0d7b8218253b6f443d59ec492221 — feat: render authoritative private actors with source identity and health
- c0b4ff91cf8ba54db742463c0cbca0d34de1c715 — feat: serialize private commands and recover exact pending acknowledgments
- f4583b5faa5720eb0591cbee3d9b1e9738d321bd — feat: route ordinary private combat impacts through authoritative commands
- 560c69dd3ceb0a2e7d925a6baa0fae67f55c7650 — feat: reconcile private reward levels and preserve managed death resources

- 0d924e333abeb6a8dbe09f4b1c6f27b5e41fe2fe — fix: preserve accepted private position across stale character autosaves

- 42fd83853a6c471d95bba3b915f3deda5f228ef1 — feat: order private position pulses with durable writer sessions and client ACK guards

- aa240eec326b6a5a3fd73efc5050dceb60da0101 — fix: bind private combat streams and prepayment to position epoch

## Phạm vi file và dữ liệu cần giữ đồng bộ

- Mana: backend/private-resource-profile.js đọc trực tiếp dữ liệu skill/item/char, dùng equipStats/heroStats cùng client với registry riêng. private-mana.js, private-mana-potion.js, private-cast-payment.js, drink.js và api/nhip.js/do.js là một nhóm. itemdb optionalregistry và client resource-sync.js/main.js/World là dependency, không chỉ helper.
- Cast: private-skill-policy.js/json, private-farm-casts.js, private-cast-payment.js, private-combat-limits.js và tool compiler envelope/policy. Sau đổi vocong.js cần sinh lại/check source fingerprint; lần gần nhất chỉ SHA đổi,5160skill-level chính sách giữ nguyên. 63root thiếu pack bị từ chối rõ, không fallback miễn phí.
- Map/source: private-farm-source.json/private-boss-source.json và private-spawn.js/native-spawns/map-native-levels/mobhp/drop-weighted/drops-source/trangbi source data. Npc functional filter, Dã Tẩu UI/API, revival crate/point và training guide nằm ancestry trước base; xem các HANDOFF-DA-TAU-NPC-FUNCTIONS/CITY-REVIVAL/TRAINING-GUIDE/QC-NATIVE-LOOT/QC-NATIVE-ELITES/SERVER1-MAP.md. Không mở thêm questchain; chuỗi Vân Nhi đã kết thúc.
- Durable: private-farm-store/combat/retry/receipts/claim/legacy/access và api/privatefarm +phong/private-farm/index; room-rewards và qc-loot/claim/pickup là dependency cho loot riêng. Client private-farm-view/client/basic/lifecycle/density là opt-in, chưa main autoactivation. server-progress/main/World là sửa nhận thưởng/cấp, không tự cộng tài sản.
- Manifest changedFiles ghi toàn bộ delta200file so với base, kể cả tests/tools/docs/PNG. Không coi danh sách rút gọn trên là danh sách cherry-pick đủ.

## Schema, flag và tương thích trạng thái

Không có migration mới trong checkpoint reward UI. Các schema room_rewards/room_reward_quarantine/ground_items và activity/CID đã có cơ chế bootstrap từ các module trước; tích hợp phải mang cả code schema+readers, không chỉ gọi endpoint. Không xóa hoặc sửa hàng production để ép test.

PRIVATE_FARM_V2 vẫn không có trong backend/wrangler.phase-deploy.toml (và không được thêm vào candidate ở giai đoạn này). Worker và DO đều kiểm flag; client module không được bật tự động chỉ vì import thành công. Flagoff vẫn phải giữ readers/outbox/claim/owner guards cho dữ liệu đã phát sinh về sau.

Mana nằm srv.mau.mp (có phần lẻ); srv.privateMana={v:1,cid,rev,t,max,rate} bắt buộc cho paymentledger v2. Reader legacy paymentv1 chỉ khởi tạo từ số D1 đang lưu, không fullmana; marker có mặt nhưng null/0/false/saiCID phải từ chối, không reseed. Snapshot CID/rev tách World; gói lặp/cũ không hoàn prediction. initialmap giữMP0/phầnlẻ. Paidproof/MP/cooldown ghi cùng heroCID/versionCAS; replay đọc proof cũ, không lấy level/kind/damage mới để tính lại.

srv.privateManaPotion={v:1,cid,value,left,next}: một tick đầu ngay khi ACK mới, tail500ms từ thời gian server, elapsed catchup giới hạn bởi sốtick nguồn; thay bình bỏ tailcũ; quantity nhiều bình có mỗi tick đầu và một tailcuối; HP0 hủy tail. Clockrollback không lặp. Restart đọc lịch cũ rồi settle, không bắt đầu lại duration. FullMP vẫn tiêu thụ tick. Marker orphan/saiCID failclosed. HPthuốc vẫn policy cũ, chưa phải fullnative timedHP. UI giữ taildựđoán khi có drinkchưaACK; duplicate/crossWorld cùngrev không restarttimer.

DO caststream v3 đóng băng source lifetime/quota/usage. V2 cũ bỏ danh tính cast chưa ràng buộc, giữHP/charges/budget/outbox/ack; không tặng quota. Stream mới không reset actor/durable combatbudget; commandseq/hash và prepaidUUID kết hợp ngăn doublecharge/kill. Pendingclient giữ nguyên packet khi mất response; lỗi pre-send capacity có phục hồi no-pending riêng, không bịa command.

## Kiểm chứng và ảnh đúng checkpoint

98script hiện có trong runner đạt,46file lịch sử thiếu,0failed; không coi missing hoặc phong/smoke baseline là đạt. Báo cáo mới nhất CHUAN-HOA/private-boss-client-tests.json. Build Wrangler4.162.0 --dry-run exit0,5065.09KiB/gzip642.57KiB. Code cuối đã qua review JavaScript, bao gồm regression dùng World.levelUp cho HP0/managedMP.

Browser LOCAL mới nhất seed249 priorcredit trong storagefixture, rồi actualnormal animationkill chạm250. Main tự gửi đúng1birthpacket, chỉboss x/y; nguồn sinh Hồ ly template9 level39/hệ2, HP7290 (nativebase×6webpolicy). Sau một ordinaryintent HP7088, đi145→53→145 vẫn cùngUUID/HP/vịtrí vàkhôngbirthlại. Đánh animation đầy đủ phầnHPcòn lại đếnchết; đúng2deathgrants (normal+boss), boss2809EXP vàsource armor:53 gắnđúngbossgrant rơiđất/nhặt1món; alarm/claimreplay không thêm tài sản.0pageerror/0lifecycleerror; save.json không đổi. Browser không thực hiện249kills đầu; full250counter/re-earn được kiểm ở private-farm-boss trong suite. STR1000/EXPgầnmốc/selecteditemseed chỉfixture, không thống kêdroprate.

Ảnh LOCAL mới: CHUAN-HOA/private-boss-client-born.png, private-boss-client-return.png, private-boss-client-ground.png, private-boss-client-picked.png. JSONbrowser/private-boss-client-browser.json, suite/private-boss-client-tests.json, verification/private-boss-client-verification.json vàcoverage transcript/private-boss-client-coverage.txt. Coverage chỉdensity/lifecycle: cảhai100%line/100%function, branch98.33%/89.53%; không phải toànrepo. Không dùng ảnh này thaycandidate/edgeproof. Xem HANDOFF-PRIVATE-BOSS-CLIENT.md trước merge.

## Điều kiện chưa đạt: cấm bật privateV2

1. StalePUT53 sau nhip145 đã được sửa bằng giữ D1viTri cho managed/enrolled. Normal/admin gameplay save đều giữserverledger; safeparse vẫn giữ legacyadminrepair. Worker/D1 kiểm mana-only/flagoff/absentposition và enrollment+pulse xen writeCAS; browser đã đi53→145+forcedstalePUT rồikill/claim/pickup/replay đạt. Thứ tựD1nhip vàDOstream epoch cho A→B→A hiện cũng đãcóprooflocal; opt-in main lifecycle/CID đã có proof ở checkpoint mới dưới đây; autoactivation/servertravelauthorization vàfullmultitab vẫn chưađủproof.
2. Opt-in lifecycle main/CID/World/mode đã có initialfill/deathrefill/basic/retry proof; fullpaid skill/child/trigger/DOT/aura producers, ordinary cadence phía server và collision/range/movingactors/trapFIFO chưa hoàn tất. Rendering/transport/basicbridge hiện opt-in; chưa cho người chơi dùng tự động.
3. Basal native owned gear/passive/ownaura đã có; ngồi6%/9% là hệsố TẠM trong web, server1settings chỉ có stamina SitAdd10‰, không có C++engine để xác nhận HP/MPrest. Timed/party/lingeringbuff/steal/conversion/shield/sharedpaid producers và pendingcast/resourceACK đầy đủ còn thiếu.
4. Compactdensity retire/reposition đã có local source-preserving proof ở checkpoint mới; còn geometry toàn38map, toàn vòngskillAI/playerdeath/revive/drop/pickup/reconnect/multitab/backpressure và regressioncitywildlife/sharedQC/nativeNPC trên candidate/edge chưa đủ proof. Không đổi tổnggoal thành hoàn tất vì localcheckpoint xanh.

## Tích hợp, deploy và rollback

Nhóm3 không deploy nhánh này. Session final kiểm candidate merge giữ NPCfunctionalhandlers/revival/training/native source, chạy regressions+catalog parity+fullgame trên đúng candidate rồi tự quyết build/deploy theo thứ tự duy nhất. Staging version5506e256-e7d7-489b-96cd-9b71f6d7a88d/f60db04 là mốc ghi nhận ở tài liệu trước, KHÔNG phải cloud readback mới trong phase này. Coordinator phải đọc lại version/assets/API/edge sau deploy. Production không bị nhóm3 động tới.

Rollback sau khi thật sự bật phải giữ reader paymentv2/mana/potion/castproof/outbox/ground/roomrewardCIDs, timer500ms và cursorACK. Không quay về worker chấp nhận clientMPecho (hoàn phícast), cộng cả potionduration (hồi gấp), bỏCID/receipt hoặc resetbudget/actorseed. Không xóa bản ghi để reroll loot. Hiện privateV2 chưa phát hành theo bằng chứng nhóm3; vì vậy không cần migration/reset dữ liệu cloud để nhận mã này khi flaggiữtắt.

Goal vẫn active. Sau bàn giao có thể tiếp tục sửa gate trong nhánh theo điều phối; commit candidate, deploy và edgeproof là ba mốc riêng phải báo rõ và kèm ảnh.


## Bổ sung checkpoint lưu vị trí (mới nhất)

0d924e333abeb6a8dbe09f4b1c6f27b5e41fe2fe sửa api/nv.js, phụ thuộc imports private-farm-legacy/private-mana trong toàn chain; ordinaryadmin autosave managed nay phải qua merge serverowned, endpoint công cụadmin tường minh giữ nguyên. Không schema/flagmới. RED1af4a4d/b22c5a8/4ef901a,92availabletests/build/review đạt. Ảnh và JSON private-position-save-* đúng mã mới, không dùng ảnh rewardphase trực tiếpmap145 thay cho travelproof. Manifest hiện73commits sau base đếncodecheckpoint; phần docs bổ sung sẽ là commit kế tiếp. Không deploy hoặc nhập candidate ở session nhóm3.


## Bổ sung thứ tự nhịp vị trí (mới nhất)

42fd83853a6c471d95bba3b915f3deda5f228ef1 thêm backend/private-position.js, api/private-position.js, routeindex,nhipguard và clientPositionCursor/Net pulse+leave; nvgiữ cảposition-onlymarker. Fullmanifest hiện79commits sau baseđếncodecheckpoint, 152filedelta; giữfullchain vàcảRED. Endpoint firstissue chỉflag1+enrolled/managed; existingstate reissue đượcflagoff; CID/versionCAS pin, malformedstatekhôngreseeding. srv.privatePosition v1gồm cid/stream/seq/zone/epoch bắtbuộcnonce/seqtăng cho mỗi nhip sauadoption. Netcursor chỉexplicitbind, chưa mainautoactivation; saufirstissue phải bindtrướckhigửinhịp. Latesttabnonce chỉđiều phốiwriterposition, khôngtuyênbốmọiDOcombatcommandtabcũ đãbịvôhiệu. Đọc HANDOFF-PRIVATE-FARM-WIP.md phầnthứtựnhịp cho contract/recoverychi tiết.

Proof94availabletests/review/build+heldpulsebrowser đã đạt, seq1 cũ bịtừchối khi nhịpmới145 đãđến; vẫnkill/claim41/sourceitem/pickup/replay, ảnhposition-order-* mới. ConcurrentCASrace giữđúngD1winner; externalonline/room sideeffect cóthểđãxảyratrướcfinalCAS khi requestbanđầuhợplệ, chưa atomicordering trọnstack. DOstream A→B→A đã ràng buộc epoch nhưbổsungmới bên dưới; travelportal/mode/CIDclientlifecycle vàfullpaid/effect/resource/geometry vẫnchưahoàntất. KhôngbậtPRIVATE_FARM_V2,khôngtựdeploy.

Rollback nếuđãcó stateposition thật phảigiữ endpointrebind+reader/seqguard cùngNetcursorcontract; khôngrollbackvềworker nhận unsequencedpulse hoặcxóamarkerchoqua. Chưacóadoptioncloud theo thao tácnhóm3, nhưngfinalphảireadbackedge thực tế sauintegrate/deploy. Tài liệu cũ báo oldpulsechưasửa chỉđược coi là lịch sử; phầnđãđạt mới này là thứtự D1position+clientACK, chưa phải fullglobalDOepoch.


## Bổ sung binding DO vào position epoch (checkpoint mới nhất)

aa240eec326b6a5a3fd73efc5050dceb60da0101 mang trọn backend/private-position helpers +private-farm-store/Phong/gateway/private-cast-payment/failuremapping, không lấy riêng1guard. Manifestfull82commits sau baseđếncodecheckpoint/160filedelta. Meta v4 có optionalposition={cid,stream,epoch}, strictreader; legacyabsent vẫnđọcđược, nhưngfirstadoption cần enternewstream, boundmeta khôngdowngrade được. Command/replay/peek kiểm binding trướchash/replay/pay; prepayment4tharg binding đúngD1fresh, finalconfirm vàgatewayinitial/final đều so. Enter mới chỉresetstream/castidentities, khôngresetHP/UUID/generation/budget/grant/outbox.

95availabletests (46missinghistorical files không tính), review/builtdryrun/realbrowser đãđạt. Browserpaid10 MP118→116 rồi145→53→145, oldordinary/paidcast packets409private-position khôngextracharge; freshstream sameUUID HPdở571/1075, casts[], epoch4; tiếp tục hạquái/claim41/itemarmor53/pickup/replay. Ảnh private-farm-epoch-return.png trực tiếp chứng minh quái cònmáudở; ground/picked ảnh mới cho vòngnhậnđồ. Fullcode/binding chưatựactivate, khôngdeploy.

Races/giới hạn: epochđổi tronghash→khôngdebit/DOcommit; đổi sau legitimateD1prepay→DOreject, giữ2MP đãcommit vàproof, khônghủyhistory/hoànlặp (hiệncancelkhôngrefund). Đổi sauDOcommit→gateway409 nhưngacceptedHP/budget/outbox vẫn tồn tại. Khônghứa atomiccrossDB/fencingtransaction; admissionfresh là mốc tuyến tính, response409 cóthểsau thao tácđãđược chấpnhận. Oldexternalroomsideeffects/candidateedge/luồngclientnewhandshake vẫncầnproof. Tài liệu cũ nói DOepochcònmở chỉlà lịch sử; phầnserverbindingnày đãđạt trong phạmvi mô tả, không thayfullgamegates cònlại.

Rollback sauadoption cầnreaderoptionalmeta.position, payexpectedbinding vàPhòng/gatewayguards cùngpositionreader/cursor; oldstorestrictschema khôngđọckeymới. Khôngxóa meta/receipts/position hoặc resetactorHP/seed. PRIVATE_FARM_V2 giữtắt, chỉfinalsession tíchhợp/deploy. Fullserverportal/travelrules, main/CID/World/handshake lifecycle, paidchild/DOT/trigger/aura/nguồnresource/effects/geometry/density/fullreconnect/multitabdeathplay/edge vẫnchưahoàn tất.


## Bổ sung checkpoint vòng đời bãi riêng (mới nhất)

Mã 70bf175bf822cab1c620024f29376edc1e5599c2; 89 commit sau base, delta 171 file trong manifest đến codeCheckpoint. Xem HANDOFF-PRIVATE-FARM-LIFECYCLE.md để biết contract, dependency, test, ảnh và giới hạn. Các mục epoch/reward cũ vẫn là bằng chứng của checkpoint tương ứng, không thay ảnh mới này.

Main có hook optional leave trước travel, enter sau publishWorld/onPulse→receivePulse và tick trong sampleloop. Không import/tạo controller tự động. Chỉ fixture gắn PrivateFarmLifecycle vào Net.privateFarmLifecycle; PRIVATE_FARM_V2 vẫn absent. Controller lấy owner/pool bằng authenticatedRPC, bind position đúng hero trước pulse, giữ cursor qua cùnghero/travel, plan vị trí walkable quanhplayer và gửi spawnintent (không gửi tpl/lvl/series/HP). Client.adopt chấp nhận entry ACK0 từ máy chủ và snapshot getter trả clone. Leave bỏ callback/client cũ; fail giữ pendingpacket, pause/report, explicit retry; lựa chọn auto mới nhất được giữ qua basicfailure và openingfailure/travel.

Gateway hiện truyền trusted initial binding vào DO trước queue admission; yêu cầu vao cũ đến sau khi rebind không còn resetstream mới. Publicbody không nhận position/owner từ client. Không thay giả định atomic D1/DO hay chính sách prepaid cancellation no-refund đã ghi trong epoch handoff.

96 script có file đạt,46missing,0failed. Review phát hiện và đã sửa character-switch-beforepulse, entry-time auto overwrite, preflight failure không retry và leaveopening ghi đè auto; tất cả có RED/GREEN. Reviewer xác nhận không còn finding áp dụng cho opt-in checkpoint. Build dryrun exit0,5065.09KiB/gzip642.57KiB.

Browser LOCAL mới: main tự nối53→145→53→145, pool40/cap40 (planner bounded nên một lần khác có thể ít hơn), quái template3/native level33/hệ2 giữ UUID/HP803 từ1005 sau travel, basic animation chết và generation2 refill. Durable alarm/claim lên40→41,329EXP, source armor:53 rơi đất rồi nhặt1món vào túi; replay không tăng thêm. 0pageerror/0lifecycleerror. RNG chọnseed chỉ fixture để chứng minh cụ thể itempath, không thống kêdroprate. save.json không đổi. Ảnh private-farm-lifecycle-city/return/ground/picked.png và JSON private-farm-lifecycle-browser.json.

Chưa merge candidate, chưa deploy, không edgeproof mới; stagingversion cũ phía trên chỉ lịch sử. Final session chịu một luồng tích hợp/deploy chung. Goal active, chưa mở privateV2: còn paid/root/child/DOT/aura/effect/resource bridges, collision/range/cadence/travel authorization, retire/repositiondensity, errorUI/reconnect/multitab/deadlogin/revive/AI và candidate/edge hồi quy toàn game.


## Bổ sung mật độ bãi compact — mới nhất

Checkpoint d2e18a626863b0f7da331512c037c7a18e2e8361; 93 commit sau base, delta186file đến codeCheckpoint. Module private-farm-density.js thay plannerfill cũ trong lifecycle; World.draw có1dòng optional ghi paddedviewport để quái đang thấy không bị dời. Cutoff1240=2×620, không dùng2700legacy vì browser compact145 không có reachablepoint đủxa cho policy đó. Actor phải plain, idle, ngoài cả viewportsource/render và ngoài cutoff; target/aggro/attack/elite/boss giữtại chỗ theo snapshot lúcplan. Chỉ retire khi đã có spotvalid, và retire+spawn cùngpacket; server không redrawsource/generation/HP/budget/deathproof.

97availabletests/46missing/0failed, reviewer không cònfinding, builddryrunexit0. Browser có17normalmoves/giữwoundedHP/itempickup; ảnh mới ở mục evidence. Chưa candidate/deploy/edgeproof hoặc activation. Goal active; session final vẫn là một bên deploy staging chung. Xem HANDOFF-PRIVATE-FARM-DENSITY.md trước khi merge: bắt buộc mang cả densitymodule +lifecycleimport +Worldviewport và các dependency cũ, không chỉ main hook.


## Earned boss producer trên client — mới nhất

Code 0a0410a18c310c8dc630c891e049f3a3116611e0, 96orderedcommits sau base, delta200file đếncheckpoint. Planner ưu tiên spotcho boss trướcnormalvacancy khi snapshotbossCredit đạtbossEvery vàkhông cóbossalive. Lifecycle gửi đượcboss-onlyplan; no validspot giữcredit. Server vẫnquyết role/level/series/HP/drop/slotcapacity; exactpendingbirthretry khôngdoublebirth/debit. Đây là lịch250/roster/HP×6 của webencounter hiệncó, không phải nativebossschedule. No catalog/schema/flagchange.

98availabletests/46missing/0failed, review vàbuilddryrunexit0. Localbrowser normalfinalkill→bossbirth→wound/travel→fullfight→sourcebossdrop/pickup/replay đạt, ảnhmớiđãghi ởevidence. Chưa nhập candidate/deploy/edgeproof, khôngautoenablecontroller. Goalactive; cácgatespaid/effects/resources/geometry/travel/cadence/UI/reconnect/death/candidate vẫnchưađạtđầyđủ.
