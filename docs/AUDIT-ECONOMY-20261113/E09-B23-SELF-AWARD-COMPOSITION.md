# E09 B23 — Ghép toàn luồng AddSelfExp trên một owned graph

Baseline2bbc416 B22. RED2ffba36:14specification checks chưa có module. Phase này ghép native AddSelfExp với skill120/skill, player DirectAddExp/LevelUp và partner AddCurExp/LevelUp đã đối chiếu. Không thêm route/writer/migration/delivery/activation. **E09 và goal đầy đủ vẫn OPEN; chưa deploy production.**

## Kết quả

`backend/src/pve-native-self-award.js` có mutable `nativeSelfAwardSteps`, cloned `nativeSelfAwardFlow` với scoped explicit ACK và async `evaluateNativeSelfAward` chốt own-function registry trước await. Tất cả bước dùng một graph riêng. EXP người chơi vẫn BigInt signed64, skill/task native words đúng kiểu, partner float32 và x87 theo các thành phần đã xác minh.

Thứ tự giữ theo AddSelfExp860bytes của server1:

1. Gate rawEXP>0, action không10/21, FightMode khác0.
2. Tính player level-adjusted EXP và skill120bonus; chạy native daily wrapper và inner skill Steps. Daily cap/unlearned/negative skill outcomes không tự chặn các bước EXP người chơi sau đó.
3. Đọc controller/selected index/vector/callOut sau skill callbacks. Chọn partner gốc, QueryInterface(type1) theo class đã xác minh, cần NPC còn tồn tại để tính EXP. Tính partner từ raw incoming, owner level sống; owner null thì fallback partner level. Không dùng player-adjusted EXP làm đầu vào partner.
4. Đọc bot/enhance state sống sau skill; normal enhance draw người chơi trước, partner dương sau. `nativeRandomStep` cập nhật owned uint32 seed, bound unsigned như nguồn. Bot modebit4 bỏ enhance/RNG, floor1 trước time treatment.
5. Đọc world flagbit4; nếu không bypass thì yêu cầu `resolveLimitTimeState` handler trả int32. State1 chia đôi player, state2 cho player0, không giảm partner. Không lấy classifier từ client hoặc mặc định no-op.
6. Chạy DirectAddExp/LevelUp trên chính player draft; chuẩn bị sync/effect/script operations theo nguồn.
7. Nếu prepared partnerEXP>0, query lại partner gốc đã capture rồi AddCurExp(nonstack). Không đổi sang partner mới được chọn trong player level script, không recheck callOut như một điều kiện mới. Native partner cấp100 có thể có preparedEXP873 nhưng từ chối cộng delta dương, đúng như nguồn.

Các script/reset/effect/observer/broadcast/sync handlers vẫn là operations cần triển khai body thật. Root reward graph chuẩn bị xong không chứng minh đã persist/deliver hoặc NPC đã chết hợp lệ. accepted nghĩa đã qua gate/hoàn tất control flow, playerExp/partnerExp là prepared amounts; chúng không phải committed/applied receipts và không bảo đảm thực tế tăng EXP ở capped/debt/time paths.

## Owned graph và alias

Root là player level state của B22 cộng native skill/task/modifier fields. `owner===root`, `npcKind===1`: KSkillList owner trỏ cùng KPlayer, do đó owner.skillPoints và player.skillPoints là cùng field. Level đọc từ root.level, không nhân đôi giá trị sống vào npcLevel. B19 Steps thêm selector rõ ràng `levelField='level'`; API cũ mặc định npcLevel và vẫn qua regression.

`partnerPool` chứa các owned partner objects ổn định, `partnerController.owner===root`; controller.entries là vector own slots, mỗi phần tử null hoặc reference đúng trong pool. Một index không có ô không tương đương native null pointer. Selection/callOut/entries được phép đổi sang các object đã sở hữu sau callback; pool identities/class/owner binding không bị thay.

Partner className chỉ nhận KPartner hoặc KFightPartner, phải do owned adapter xác lập từ native-equivalent class metadata, không nhận từ request client. Source base QueryInterface chỉ support0; FightPartner support1. Các class khác hiện unsupported/fail closed, không đoán theo arbitrary type number.

Partner owner có thể null/root/foreign owned player snapshot. Mỗi player index1..1199 chỉ có một canonical object: owner cùng ID root bắt buộc alias root; foreign owners cùng ID cũng phải cùng reference. NPC index cũng canonical, không được hai object khác nhau giữ cùng index hoặc partner NPC giả trùng player NPC. Float combat profile của fight partner phải cùng root controlWord; restoreRate có thể đã khởi tạo dưới profile khác như B21.

`structuredClone` giữ cycles/aliases. Partner Steps mới không clone nữa, cho phép owner trỏ đúng root đang được player callbacks cập nhật; clone Flow API B21 vẫn clone/detach/validate như trước. Các typed validators B21/B22 được export để outer flow kiểm toàn graph sau callback và sau final copy. Legacy APIs không thay công thức hoặc balance.

## Bảo vệ evaluation

Root player/NPC/runtime profile, pool membership/partner ID/class/owner/NPC binding được chốt; callback có thể sửa legitimate native values nhưng không đổi owned context. Mỗi outer boundary kiểm lại int32/signed64/binary32, native skill/task fields,80skill slots/maxima và controller slot schema. Graph chỉ nhận bounded plain data, chặn getters/exotic objects qua validators cũ; final detached copy được đối chiếu scalar identities và aliases gốc.

Mỗi operation có source(skill/direct/partner/self), root và state; state là root cho player/skill và nested partner cho partner operations. Header/arguments/root/state references không được thay. Reply phải own data `operationId` khớp, handled=true, value nếu resolver cần. IDs UUID:sequence riêng, missing/cross-flow/stale ACK bị chặn. Registry chỉ nhận encountered native operation names; không có handler mặc định thay body thật. Budget mặc định256, config1..4096; pool/vector giới hạn4096 là tài nguyên evaluator, không thay native balance.

Handler chỉ sửa supplied draft và chuẩn bị effects/outbox. Không commit money/item/task/EXP từng bước hoặc gửi packet trước khi toàn award kết thúc. Exception/missing handler/bad resolver/budget/identity/type failure bỏ cả draft. Positive fixture có26callbacks; failure injection tại mọi boundary giữ caller skill/task/EXP/resources/RNG/gold/bag nguyên vẹn. Final copy detach khỏi references callback giữ. Đây là isolation của evaluation, không phải rollback DB/packet hoặc durable replay protection.

## Lỗi phát hiện và sửa trong review

- RED5758029: callback partnerInfo19 có thể đặt dailyExp=.5 hoặc skill experience=NaN sau khi inner skill đã kết thúc. Outer validation nay kiểm lại toàn native skill/task words/80slot schema/maxima đến final copy.
- REDb03d53f: partner owner có ID bằng root nhưng object khác/level khác vẫn được chấp nhận, làm sai partner scale. Canonical owner/NPC maps chặn snapshot mâu thuẫn và trùng chỉ số NPC ở các object khác nhau.
- REDf59341f: Array.some bỏ qua sparse hole khi callback xoá controller.entries[0]. Indexed own-data slot validation chặn vector khuyết/undefined; không trả successful graph làm lần gọi tiếp theo crash.

Cả ba được tái hiện bằng behavioral RED trước fix, không lấy missing module/syntax làm bằng chứng cho các guard fixes này. Reviewer JS đã rerun và duyệt latest17checks,79relatedchecks và1200sequence cases.

## Nguồn và kiểm chứng

Extractor `tools/audit/native_pve_self_award.py` reuse B14 AddSelfExp function pin và source scalar evidence, pin thêm hai QueryInterface functions và DWARF KPlayer.m_cPartnerCtrl0x28164 / KPlayerPartnerCtrl36bytes / KPartner12bytes. Controller fields: owner0, vector4, currentIndex16, callOut20, followOnly24, lastCall28, forbidRef32. Hash ELF trước/sau đọc, output resolve nằm trong worktree, stale check không ghi đè. Không thực thi ELF/game.

- Engine SHA256 `0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900`.
- New evidence SHA256 `fa8123a9ae556c0acb6c8462a71434f2d12c652662fd6387b618b511c1fb3399`.
- FightQuery0x817c660/34bytes SHA`3d4a825607595f4bd5a6153ea00fc2c3bf817718d6407a5c1fa4470ab7ffd338`.
- BaseQuery0x817c630/42bytes SHA`f27a3a9f2c1b98f4dbfc468983de28b3ce62d025de2baf1df8087b92b6c16ed4`.

New JS17/17 gồm full shared cyclic graph, native order/gates/raw-vs-adjusted, live skill effects/modifiers/owner/selection, explicit level adapter, bot/RNG/time/bypass, captured partner/cap/noNPC/base paths,26failureboundaries, ACK/header/registry/budget/final detachment và ba reviewer regressions. Coverage newmodule100%lines/100%functions/87.86%branches;80threshold đạt.

New Python3tests gồm source exact-match/hash/output guards và1200composition cases. Expected amounts dùng test-only independent integer/Fraction arithmetic qua12PC/RCprofiles, LCG RNG/bounds/time/bot; JS reference nối các clone APIs B20/B22/B21 đã được source oracles kiểm riêng. So toàn cyclic graph, ordered event fields, prepared amounts/RNG/aliases và caller deepEqual. Đây là independent amount/composition oracle; inner transition implementations dùng chung có chủ ý, không được gọi là fully independent native callback-body proof.

Related JS/runtime tổng238checks: B23 17 + B22/related196 + workerd/D1/DO admission25. Các B21/B19/refactor legacy clone APIs vẫn đạt. Python tổng25tests/275433numeric/state/sequence cases: new3/1200, self5/36000, skill3/22500, secondary4/169133, partner4/18600, direct3/22000, level3/6000. Source hashes/catalogs cũ vẫn khớp.

JS reviewer duyệt sau ba guard fixes; Python/source reviewer duyệt extractor/oracle và độc lập chạy1200sequence cases. Reviewer không tự rerun native source guards vì sandbox read denied, root đã chạy source tests bằng quyền đọc được duyệt, tất cả25tests đạt. Logs `current-b23-*`; không coi permission failure hoặc stale fixture error là green. Lượt oracle đầu thiếu cập nhật partner combat CW trong fixture được sửa theo shared runtime profile, rồi rerun đạt; production formula không thay để chiều fixture.

Chạy từ root worktree:

```powershell
node --import ./backend/test/register.mjs backend/test/pve-native-self-award.mjs
python backend/test/native-pve-self-award.py
python tools/audit/native_pve_self_award.py --engine 'E:/ALL JX/NEWEST/server clone/server1/jx_linux_y' --check
node --import ./backend/test/register.mjs backend/test/e09-economy-probe.mjs
```

## Bàn giao tiếp

E09 probe vẫn OPEN: zone19/template11/hero30 không actor/hit vẫn195EXP+118lượng; zone319/template588/hero200 không tái hiện. Exit0 là probe chạy thành công và xác nhận lỗi, không phải fixed. Không đổi legacy reward API hoặc activate evaluator trong phase này.

Bước tiếp: ghép team/lead/self awards của nhiều recipient trên một owned world/player graph, giữ native snapshot eligibility/live callback reads và aliases; port actual skill definitions/effects/reset/script/time classifier/protocol bodies. Owned adapter phải xác minh CID/account/map/team/generation/revision, native-equivalent NPC stats/positions/class tags, runtime FPU/global RNG/clock/settings và foreign-owner lookup; local schema checks không chứng minh provenance đó.

Sau khi ghép orchestration phải nối authoritative action/HP crossing/death single-use receipt vào atomic all-participant EXP/money/item/task persistence với capacity/metadata conservation; exact signed64 serialization và outbox delivery sau commit. Full combat resource/skill/range/LOS/AI/world/lifecycle/death/revive/loot/client reconciliation, replay/reconnect/lost ACK và positive full browser gameplay giữ nguyên gates trong full plan. Không bỏ legacy reward path trước khi complete positive migrated flow. Goal active, chưa deploy production.
