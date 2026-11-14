# E09 B24 — Thưởng đội, lãnh đạo và toàn luồng EXP trên một scene

Baselineae997a3 B23. RED9043ba8 ghi11specification checks thiếu module. B24 ghép AddExp của đội với AddSelfExp/skill/player/partner và AddLeadExp trên cùng bản nháp nhiều người chơi. **Không route/writer/packet delivery/activation/deploy; E09 và goal đầy đủ vẫn OPEN.**

## Thay đổi và thứ tự nguồn

`backend/src/pve-native-team-award.js` cung cấp mutable `nativeTeamAwardSteps`, cloned/ACK `nativeTeamAwardFlow`, async fixed-handler dispatcher `evaluateNativeTeamAward`. API nhận scene/receiver/rawEXP/targetLevel/attacker/owned tables. Trả `{state,dispatches}`, trong đó dispatches giữ từng lời gọi native selfExp/leadExp theo thứ tự; không phải applied/committed receipts.

Scene giữ players/teams/worlds canonical, một global rngSeed/controlWord. Mỗi player giữ owned cyclic player/skill/partner graph B23, thêm native team/position fields và leadership{level,experience}. Không có private rngSeed/teamEnabled trên từng player hoặc stale action copy trong leadership. Inner Steps sửa đúng object actor ban đầu, không lưu clone riêng làm mất cập nhật.

- AddExp thu flags/count/sum ban đầu theo Map2Mps/radius/roster nguồn. Captain SelfExp hoàn tất gồm skill/effects/player/partner; sau đó đọc lại receiver level/series và current captain để tính/gọi LeadExp; cuối cùng đọc live member roles/levels cho từng flagged slot. Không tính trước một batch EXP từ state cũ.
- Fixture level30, EXP990/next1000, raw1000/attacker2: captain nhận600 và lên31; lead được tính từ total60 và receiver level31 thành157 (không còn162 như callback no-op B17); member nhận1020. Cả hai player/skill/partner progress cùng tồn tại. Lead90+157=247, level1→2 theo cumulative source table.
- Initial eligibility flags/sum/count không bị cập nhật lại giữa callbacks. Native role change có thể làm cùng actor nhận nhiều call: captain1→lead3→member slot đổi sang1 dẫn tới hai selfExp600 cho actor1. Giữ thứ tự đó, không dedup playerId hoặc cộng gộp rồi level một lần. Chống request/death replay là receipt riêng, không thay bằng dedup source calls.
- EXP âm không dispatch; solo0 vẫn gọi AddSelfExp0 rồi gate child; sole eligible path vẫn gọi original receiver; absent captain/range/zero/source minima giữ B17 semantics. Leadership đọc action hiện tại của actor, không dùng field cache riêng.

## Hai alias nguồn quan trọng

Pinned AddExp instruction0x80c9bb7 và LevelUp0x80c933c đều đọc KPlayer+0x25ca8. Do đó teamFlag của chia EXP và teamEnabled của LevelUp cũ cùng một field native. Mutable LevelUp/direct/self Steps có explicit selector chỉ nhận teamEnabled(legacy) hoặc teamFlag(canonical B24); source callbacks đổi teamFlag ngay trước team notification được đọc đúng. Cloned APIs cũ vẫn mặc định teamEnabled và qua regression nguyên trạng.

AddSelfExp dùng global RNG, không phải RNG riêng của KPlayer. B23 mutable self Steps nhận thêm owned rngState, default là root cho API cũ; B24 truyền scene. Hai player enhance/partner draws và callback script draw cùng tăng đúng một seed. Fixture có4enhance draws +1lead callback draw khớp recurrence5steps. Không clone/cache seed riêng cho mỗi recipient hoặc merge kết quả theo seed cũ.

B18 AddLeadExp được tách thành `nativeLeadExpSteps(leadership,delta,table,actor)`; native action gate lấy actor.action. Clone API cũ giữ default actor=state như trước. B17 được tách mutable TeamExpSteps, clone Flow cũ không đổi callback/math. B23 validators/bindings và B22 data-only graph guard được export cho outer scene kiểm tất cả actor ở mỗi boundary.

## Owned scene và lỗi alias đã sửa

Player/team/world collections có giới hạn hợp đồng B17(27/3/3), IDs/order/row references được chốt. Team seven slots phải own/dense/null-sentinel-1/unique và trỏ actors đã snapshot; worlds/regions/positions có signed-word schema nguồn. Không tự bỏ member thiếu snapshot. Callback đổi roster/level/position trong owned rows được đọc theo native; thay actor row/ID/profile/collection hoặc thêm identity ngoài closure thì abort.

Foreign partner owner phải trỏ đúng canonical scene player, không chấp nhận object cùng ID nhưng level/profile khác. Player NPC và partner NPC/partner objects cùng index/ID phải dùng đúng canonical reference. Legitimate global pointer aliases, owner cycles và controller.entries→partnerPool references được giữ qua clone và kiểm final copy.

Reviewer phát hiện MEDIUM: hai player có thể chia sẻ leadership hoặc skills dù đây là inline mutable storage riêng trong native. Repro captain-only lead157 làm cả hai có247, hoặc shared skills khiến cả hai lên3 thay vì2. RED2a0f243 tái hiện11PASS/1FAIL trước fix. `storageOwnership` nay chốt object→native owner+field trên toàn scene:

- leadership, skill list/80slots, resource/resistance/points arrays, controller/pool/vector storage riêng theo player và slot;
- partner attrs/growth riêng theo canonical partner; damage/resist arrays riêng theo canonical NPC;
- team member storage riêng theo team; optional bag/equip instance graph không được chia sẻ mutable object giữa owners/slots;
- global read-only maximum-level/catalog data và actual owner/partner/NPC pointer aliases vẫn được phép. Item ownership path dùng array keys serialized rõ ràng, tránh collision do tên field có dấu chấm.

Guards chạy ở input, sau callbacks và trên detached final scene. Late member callback không thể làm hỏng leadership/skills/resource/bag của actor đã xử lý trước. Không pin các resource array references mà LevelUp hợp lệ cần thay bằng values mới; kiểm ownership/schema của graph hiện tại. Đây là bảo vệ evaluator khỏi invalid materialized context/callback changes, chưa là bằng chứng chống nhân bản asset qua endpoint production.

## Callback, rollback và runtime contract

External operation giữ source/root/state như B23, thêm scene và player index. LeadSync source=lead, state=leadership, root=actor, opcode127/uint32experience. Self child operation state có thể là actor hoặc nested partner; root luôn canonical recipient. Không cho thay scene/root/state/header/args. Scoped UUID:sequence ACK bắt buộc, resolver replies typed; registry chỉ own functions và fixed trước await; thiếu encountered handler hoặc bad ACK thì abort. Budget mặc định1024, config1..4096.

Handler chỉ chuẩn bị effects trên supplied draft/outbox. Positive two-player fixture có55callbacks(skill16/direct10/partner28/lead1). Tiêm lỗi tại cả55boundary, kể cả khi RNG thực sự đã tiến, giữ toàn caller players/gold/bags/skill/EXP/leadership/resources/seed nguyên vẹn. Final scene detach khỏi references callback giữ. Không thể rollback side effect đã commit/gửi bên ngoài; tuyệt đối không persist/deliver từng recipient giữa evaluation.

Native RNG là toàn game server process, không phải mỗi character/map/client. Future owner/runtime adapter phải cung cấp global seed/profile thực và commit seed với mọi actor changes + single-use death receipt trong cùng authoritative transaction/sequence. Chưa có atomic D1/DO writer hoặc replay/outbox protocol ở module này; không coi scene.rngSeed do caller bất kỳ cung cấp là trusted provenance. Output scene là dữ liệu nội bộ; client nhận projection theo owner sau commit, không nhận global seed hoặc inventory riêng của các actor khác.

## Kiểm chứng

- New12JSchecks: full two-recipient world, live level→lead amount, native role order/repeated calls, canonical global RNG/flag/action, negative/zero/solo/range,55failureboundaries, late actor typing/identity/membership, cross-owner/NPC/partner canonical refs, initial/late actor-local aliases, registry/budget/ACK/header/final detachment.
- Newmodule coverage100%lines/100%functions/83.13%branches,80threshold đạt. Node runner đếm một file-level test;12custom assertion groups không được cộng trùng với runner file count.
- Python new1/450whole-scene composition cases,1..8actors, ranges/subworlds/levels/caps/bonus/points/bot/time/RNG/globalseed/leadership signed/unsigned boundaries. Reference dùng B17 cloned TeamExpFlow, B23 cloned SelfAwardFlow với legacy flag/RNG projection rõ ràng, B18 cloned LeadFlow; merge root aliases đúng rồi so toàn cyclic scene, dispatches và ordered callback fields, deepEqual caller unchanged.
- Đây là composition reference với shared inner component implementations; không phải fully independent native math hoặc callback-body proof. Self-owned fixed-callback cases nằm trong450; foreign owner/live script mutation cases ở JS suite riêng. Inner B17/B18/B23 math đã có source oracles độc lập và chạy lại sau refactor.
- Related JS225 + workerd/D1/DO admission25 =250checks PASS. Source/numeric/state/sequence Python30tests/293383cases PASS: team3/14500, newteam1/450, secondary4/169133, selfaward3/1200, directaward1/3000, level3/6000, direct3/22000, skill3/22500, partner4/18600, selfmath5/36000.
- JS reviewer duyệt sau actor-local alias fix, độc lập chạy12new/66related/450scene cases. Python reviewer độc lập chạy450cases sau fix và duyệt reference/alias merge/scope. Root source tests đọc server1 bằng quyền đọc được duyệt; không chạy ELF hoặc sửa native source. Logs `current-b24-*`.

Reuse pinned primary source artifacts, hashes vẫn khớp: native-team-exp evidence`e185bfbbe9fd7e13e5b3e1682f698a6707e87e411f2129ae4e9db3f82c6312f1`; secondary evidence`b6ad013357d08e0148b97bb4d84bf99e976699b514d0bb3d29ade24aa82902a5`; selfaward evidence`fa8123a9ae556c0acb6c8462a71434f2d12c652662fd6387b618b511c1fb3399`. Engine SHA`0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900`.

Chạy từ worktree root:

```powershell
node --import ./backend/test/register.mjs backend/test/pve-native-team-award.mjs
python backend/test/native-pve-team-award.py
python backend/test/native-pve-team-exp.py
python backend/test/native-pve-secondary-exp.py
node --import ./backend/test/register.mjs backend/test/e09-economy-probe.mjs
```

## Bàn giao tiếp

E09 vẫn OPEN: zone19/template11/hero30 không actor/hit nhận195EXP+118lượng; zone319/template588/hero200 không tái hiện. Probe exit0 xác nhận trạng thái lỗi, không phải fixed. Runtime25 là admission/restart proof, chưa là full combat/loot/browser positive test.

Chuỗi core EXP team/lead/self/skill/player/partner nay có thể được đánh giá trên một owned graph. Tiếp tục port actual definitions/effects/reset/script/time classifier/protocol bodies và materialize native-owned actor/world/team/settings/FPU/RNG context. Callback nào cần actor ngoài snapshot closure phải mở rộng context có revision proof hoặc abort/retry đúng intent; không bỏ member âm thầm hoặc dùng snapshot client.

Để đóng E09 còn phải nối authoritative action/HP crossing/death lifecycle với single-use durable receipt; commit all-participant EXP/money/items/tasks + global RNG và metadata/capacity/revision guards atomically, exact signed64 serialization, lost-ACK/reconnect/replay recovery và outbox sau commit. Actor-local asset alias checks không thay money/item validation/conservation writer. Complete native world/skill/resource/range/LOS/AI/death/revive/drop/quest/room/boss/client reconciliation và full positive gameplay/performance/load evidence vẫn mở trong full plan. Không activate hoặc bỏ legacy reward path trước khi complete migrated positive path chứng minh được. Goal active, chưa deploy production.
