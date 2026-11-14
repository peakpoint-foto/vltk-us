# E09 B22 — Ghép DirectAddExp và LevelUp trên cùng trạng thái

Baseline526f4e0 B21; RED66eb0f0 xác nhận thiếu module cho12ca specification. B22 hoàn thành dependency DirectAddExp/LevelUp của full AddSelfExp, chưa nối vào đường trao thưởng. Goal đầy đủ và E09 vẫn OPEN, preview không bật, không deploy production.

## Thay đổi

`backend/src/pve-native-direct-award.js` ghép `nativeDirectExpTransition` đã xác minh với `nativeLevelUpSteps` trên cùng owned draft. Threshold đạt thì gọi LevelUp(1) đúng một lần; native xoá EXP dư, không tự chạy nhiều cấp. Không đạt thì stage `experienceSync` gồm opcode198(0xc6), length9 và experience signed64 BigInt. Bỏ qua positive award ở cấp200/nonnegative thì không sync. Zero/âm/debt giữ các nhánh native hiện có, không suy diễn mọi zero là no-op.

`backend/src/pve-native-level-up.js` tách mutation thành Steps; clone API cũ vẫn validate bUp trước clone rồi gọi Steps, giữ kết quả/callback ordering. Flow cũ vẫn dùng như trước; Steps chỉ được gọi trên bản nháp thuộc quyền sở hữu độc quyền, chưa commit.

| Entry point | Hợp đồng |
| --- | --- |
| nativeDirectAwardSteps(state,delta,table) | Sửa chính owned draft; trả state cùng reference, ignored/levelUp/synced. Raw operations dành cho orchestration nội bộ |
| nativeDirectAwardFlow(input,delta,table,options) | Clone input, chạy Steps, yêu cầu scoped ACK cho mỗi operation, trả final clone detached |
| evaluateNativeDirectAward(input,delta,table,handlers,options) | Chốt own function handler registry trước await, thực hiện tuần tự; thiếu encountered handler hoặc lỗi thì abort |

Không có default no-op production handlers. `experienceSync`, `updateCurrentData`, `setPhysicalDamage`, `syncLevel`, `teamLevel`, `tongLevel`, `levelScript`, `passiveTransLife` là các tên duy nhất. Handler phải chỉ sửa supplied draft và chuẩn bị effects/outbox. Chưa có serializer/delivery thực tế cho packet9bytes, actual effect/script bodies, DB writer hoặc durable receipt. Các bool trả về mô tả nhánh native đã chọn, không chứng minh đã commit/deliver.

## Các bất biến

- Không chuyển signed64 sang Number. experience/nextLevelExp/delta phải là BigInt trong miền signed64; native wrap/cap do transition hiện có xử lý. Writer tương lai phải dùng encoding exact decimal/words, không ép vào legacy JSON Number.
- Callback updateCurrentData/setPhysicalDamage chạy trước refill HP/mana/stamina; native camp được restore sau hai callback. Team/tong/level/rebirth được đọc sống đúng thứ tự. Cập nhật chỉ số, EXP và asset do staged script tạo cùng tồn tại trong final draft, không rơi cập nhật từ clone con.
- Native player index id1..1199 và positive NPC index chốt ở đầu, kiểm lại sau callback và sau final copy. Đây không phải CID/account/map/generation proof; adapter tương lai phải cung cấp context đã xác thực riêng.
- Native scalar/array fields có own data descriptors, int32/signed64 và rebirth byte hợp lệ. Data graph plain/cycle-safe có budget100000fields, không chấp nhận getters/exotic objects. Kiểm typed fields/identity trên detached copy chặn Proxy tự gỡ trong quá trình scan rồi đổi danh tính.
- Flow operationId UUID:sequence riêng; ACK phải có own operationId khớp và handled=true. Cross-flow/stale/missing ACK bị chặn. Không thay operation.state/header/args. Async dispatcher giữ handler functions ban đầu dù registry bị sửa khi đang await.
- Budget mặc định128operations, cấu hình1..4096; vượt budget abort toàn draft. Callback lỗi tại bất kỳ bước nào không trả partial success. Final copy ngăn reference callback giữ sửa kết quả sau evaluation.

Đây là isolation nội bộ. Không thể rollback packet/DB mutation mà handler đã gửi ra ngoài; do đó tuyệt đối không commit hoặc delivery từng bước trước khi full award kết thúc.

## Nguồn và kiểm chứng

Không thêm balance rule hoặc disassembly mới. Reuse pin B15 DirectAddExp607bytes tại0x80c95e0 SHA`f02e9589054cbaf9438c783c7b6c87bba997517ad280117e824d19251f82ae37`, LevelUp1540bytes tại0x80c8f30 SHA`1643d2068029ae91566a674effbb32b82a2c8aa5a4083332ab53d44cebfae1b6` và B16 source tables. Source tests chạy lại, cùng artifact hashes:

- Direct evidence `630d86a5ce7e548cedf381e17ef8b18ffd8bcce78b31793c83775a6b8af410b3`.
- Level evidence `05453bf3cf17bb2db714c9ee4e4fc7867d53a7ea6db79a5311b10afc032d3828`.
- Level catalog `f35a7aa8b22f8c03aeb31bc2bb3345d85ae580b79343a5a5b156736014971639`.

server1 chỉ đọc, không chạy ELF/game. Python source tests cần quyền đọc nguồn chuẩn; root chạy bằng quyền đọc được duyệt và đạt. Reviewer Python không tự rerun source-row oracle vì môi trường riêng từ chối đọc, đã công khai giới hạn và review static; root log không thay bằng cached-only proof.

- New JS13/13: positive/debt/zero/capped/exact64, cùng draft, native order/live callback fields, all7failureboundaries, missing/fixed registry, scoped ACK, header/state changes, final scalar/identity/getter/Proxy, budget/detachment và staged resource/asset preservation.
- Node coverage new module:100%lines,100%functions,85%branches; thresholds80đạt. Custom suite có13assertion groups, Node test runner hiển thị1file-level test; không đếm nó thành test bổ sung.
- Python new1/3000complete whole-draft/event cases, expected dùng integer equations và raw native level_exp/level_add rows, gồm signed64 extremes/wrap, zero/negative thresholds, level1..200, rebirth0..255valid byte, random int32 resource/array fields, native callback event args. Bridge xác minh toàn input bằng deepEqual sau evaluation.
- Existing direct3/22000word-carry/borrow cases và level3/6000full-draft cases đạt. Tổng Python7tests/31000oraclecases; source/table/guard tests nằm trong số7.
- Related JS195 gồm new12 ở lần matrix đầu; thêm13th new assertion thành196, cộng admission workerd/D1/DO25 thành221checks đã đạt. Các bộ partner20/skill-award20/skill15/secondary11/team12/self11/EXP8/distribution8/contribution8/resources7/damage8/resistance5/hit4/action14/owner11/direct8/level13 vẫn đạt. Runtime25 kiểm admission/restart, không chứng minh full combat/reward.
- JS reviewer độc lập đối chiếu native threshold/sync bytes và chạy12new+8direct+13level, duyệt guards. Python reviewer duyệt tính độc lập expected arithmetic/full-state/event assertions và JS bridge; không finding actionable. Logs `current-b22-*`.

Chạy từ worktree root:

```powershell
node --import ./backend/test/register.mjs backend/test/pve-native-direct-award.mjs
python backend/test/native-pve-direct-award.py
python backend/test/native-pve-direct-exp.py
python backend/test/native-pve-level-up.py
node --import ./backend/test/register.mjs backend/test/e09-economy-probe.mjs
```

## Bàn giao tiếp

E09 probe vẫn OPEN: zone19/template11/hero30 không actor/hit evidence nhận195EXP+118lượng; zone319/template588/hero200 không tái hiện. Exit0 xác nhận probe chạy và lỗi còn tồn tại, không chứng nhận đã sửa. Không đóng goal bằng component tests.

Bước tiếp theo là full AddSelfExp orchestration theo native: gate → player level scaling → skill120budget/inner skill trên cùng draft → chọn/query partner và tính từ raw incoming EXP → đọc live bot/enhance state, RNG, time/world flags → DirectAddExp/LevelUp trên cùng player draft → query lại đúng partner identity đã chọn rồi AddCurExp(nonstack) nếu prepared partnerEXP>0. Cần port controller/query/owner relationships và map root context với các substate sao cho player skillPoints/level không bị tách thành copies khác nhau.

Sau đó còn actual callback definitions/effects/scripts, owned runtime settings/clock/FPU, CID/team/map/generation revisions, authoritative HP crossing/single-use death receipt và atomic all-participant money/item/EXP/task writer, outbox sau commit. Full action/skill/resource/range/LOS/AI/death/revive/loot/client reconciliation và positive browser gameplay giữ nguyên gate trong full plan. Chưa disable legacy kill path hoặc activation khi positive path chưa hoàn chỉnh.
