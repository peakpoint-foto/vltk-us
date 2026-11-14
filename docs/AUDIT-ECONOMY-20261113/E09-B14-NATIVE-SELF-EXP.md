# E09 B14 — Số học EXP người chơi, đồng hành và kỹ năng120

Baseline5f26f70; RED3822cb6 lưu9JSfail/5Pythonerror do chưa có module/extractor, không có syntax error. Nhánh audit/online-economy-replay. Chưa deploy/bật preview hoặc thực thi native engine. Phase này hoàn tất các phép tính riêng để nối sau vào AddSelfExp, chưa cập nhật EXP nhân vật.

## Bằng chứng nguồn

tools/audit/native_pve_self_exp.py kiểm engine server1 SHA2560d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900 trước/sau đọc. Extractor độc lập, không parse lặp các cây proof cũ vì đã pin toàn bộ hàm/field/hằng số cần dùng trong phase này.

| Hàm | Địa chỉ | Bytes | SHA256 |
| --- | --- | --- | --- |
| _CalcPlayerExpByLevel | 0x80bf2b0 | 159 | a4f4f7c5ddb78d22c768ed659cf187b092ce7ac01073f45f5d101661300f2d90 |
| _CalcPartnerExpByLevel | 0x80bf350 | 150 | ac2c79ce9209f5d02d956d1d3d51252a5febd764c8059a16449f4165b46a6f7c |
| _PlayerEnhanceExp | 0x80c37a0 | 121 | 46f11ac94b3b277b75a772bc6746a75ab8c2e278254c433586ebdef33c958fbf |
| AddSelfExp | 0x80c9840 | 860 | 83c46f11b94a2577acc4cf573d8953b68b8301feee3c4dd102061f7d7f48f47a |

Native binary64 tại0x824fdc0 có bytes5e4bc8073d9b95bf, giá trị-0.0211; intercept tại0x824fdc8 là1.0. Không làm tròn slope thành-0.02. DWARF xác nhận tham số Partner là nExp,nPlayerLevel,nPartnerLevel,nTarLevel; fixture tên nSelfLevel ban đầu được sửa theo tên thật trước GREEN.

DWARF KNpc m_eDoing0x214/m_FightMode0x15a0: điều kiện nhận EXP là FightMode, không phải field chung canGetExp. KPlayer pointExpEnhancePoint0xc8/ExpEnhancePercent0xd0/120SkillExpEnhancePercent0xd4/PlayerLimitTime0x28010/antiBotMan0x286f0. tagPOINT8bytes với x+0/y+4. KAntiBotMan112bytes, m_bStartDeal+76/m_nDealMode+80; static symbol s_bPunishBotFlag0x9470698/4bytes. Đây là chống bot, tách với trạng thái giới hạn thời gian chơi.

Evidence native-self-exp-evidence.json SHA25659cb90d6163882aa4df86f797e2fc6aa424b3a96c3b07e37ebe18c80864a9e69. Generate/check khớp, guard engine trước/sau/output scope/stale-check đạt; native gốc chỉ đọc.

## Các phép tính đã triển khai

backend/src/pve-native-self-exp.js cung cấp các bước thuần, không ghi nhân vật hoặc cấp quyền tạo EXP:

- Gate: rawEXP<=0, action10/21 hoặc FightMode0 thì không nhận. Các field không cần đọc sau guard được short-circuit như nguồn.
- Player level scaling: selfLevel>99 và target<=89 trả1, còn lại giữ raw tối thiểu1. Với selfLevel<=99, delta signed32=self-target: delta<=-70 giữ raw; delta-55..-69 dùng trunc(imul(raw,-19delta-1030)/300); các nhánh còn lại gap<=5 giữ raw,6..15 dùng(25-gap)/20, lớn hơn dùng/2. Mọi kết quả nhánh này tối thiểu1.
- Partner: partner-player level vượt2 trả0. Gap native abs32<=5 giữ raw tối thiểu1, gap>50 chia20, gap6..50 áp nguyên chuỗi x87 raw*((gap-5)*binary64(-0.0211)+binary64(1)). Dùng PC/RC rõ ràng khi đi qua nhánh floating, giữ phép nhân/cộng từng bước trước FISTP truncate.
- Skill120: bonus multiplier100+bonus với signed32; chỉ raw>5000000 mới chia100 trước rồi nhân, còn lại nhân trước rồi chia100.
- Normal enhance: từ raw1000000 trở lên chia100 trước rồi nhân100+percent; dưới đó nhân trước/chia sau. Cộng point.x và g_Random(unsigned(point.y-point.x)), upper-exclusive. Không đổi chỗ hai đầu khi width signed âm; giữ unsigned wrap. Bound0 không tiến RNG.
- Bot treatment: enabled/startDeal đều khác0 và modebit4 bật thì player max(1,adjusted/10), positive partner max(1,partner/10), không đọc enhance fields hoặc dùng enhance RNG. Còn lại enhance player trước, sau đó positive partner.
- Time treatment: world flagbit4 bỏ qua classifier; state1 chia đôi player, state2 cho player0; partner không bị nhân mức giảm này. Floor1 của bot diễn ra trước time state nên player vẫn có thể thành0 sau chia đôi. Skill120 số học được chuẩn bị trước hai lớp giảm này.

pve-native-exp.js thêm nativeX87LinearProduct: decode binary64 chính xác bằng bit pattern sang BigInt rational, rồi FMUL/FADD/FMUL theo PC/RC hiện hành và FISTP truncate. Không dùng phép nhân/cộng trung gian JavaScript double. Integer conversion dùng chung với ExpShare cũ; toàn bộ B13 regression còn đạt. Runtime CW vẫn chưa được quan sát, API bắt buộc profile rõ ràng khi dùng FPU; không tự chọn profile production.

Ví dụ raw1000/playerLV100/partnerLV100/target89 dưới CW037f: player level-adjusted1, partner873. Partner bắt đầu từ raw đầu vào, không từ player adjusted1. Trong nhánh native partner owner-pointer vắng, source dùng partner level làm fallback nPlayerLevel; adapter tương lai phải giải đúng owner/context từ QueryInterface, không mặc định mọi trường hợp là player hiện tại.

## Kiểm chứng

- JS11/11: gate, level boundaries/valley, partner gate/slope/FPU, binary64 zero/subnormal/overflow/error, raw-vs-adjusted, thresholds, unsigned RNG order, bot minimum/skipRNG, player-only time treatment/bypass và input lỗi.
- Python5/5: function/DWARF/constant pins và guards/cleanup;16,000integer cases;15,000partner Fraction cases gồm12PC/RCprofiles;5,000bot/time/RNG-order cases, tổng36,000oraclecases.
- JS reviewer tự chạy self11/Exp8 và186,000case oracle độc lập, duyệt. Python reviewer tự chạy5ca/36,000case và evidence/check, duyệt. Không finding còn lại trong phạm vi số học chưa kích hoạt.
- Hồi quy Exp8/distribution8/contribution8/resources7/damage8/resistance5/hit4/action14/owner11 và Worker/auth/D1/DO runtime25 đều đạt. B13 Python4ca/12,060rounding+3,000plan được chạy lại sau đổi generic x87; handle89555 exit0. Runtime exit0, không còn fixture chạy. Không có tuyến/UI mới nên không thêm browser test cho helper chưa tích hợp.
- E09 probe vẫn OPEN: zone19/template11/cấp30 không actor/hit vẫn195EXP+118lượng; zone319/template588/cấp200 không tái hiện. Logs current-b14-*; probe exit0 là xác nhận lỗ hổng còn tồn tại.

## Thứ tự tích hợp bắt buộc

Gate → player level adjustment → Add120SkillExp callback → resolve/query partner và tính partner từ raw incoming → đọc current bot/enhance state và treatment/RNG → DirectAddExp/level-up callback → query lại cùng partner identity và AddCurExp nếu prepared partnerEXP>0. Sau callback phải đọc lại state/CW/context tương ứng; không tính sẵn tất cả trước callback hoặc đổi sang partner vừa được chọn mới. Các helper trả số học, chưa thực thi các callback này.

Team AddExp1538bytes còn phải port. Source vừa đọc cho thấy nó dùng Map2Mps cùng subworld, squared signed32 distance<=1048576 (khác ngưỡng CalcExp1048575), float32 constant100.0 cho sqrt(memberCount), phần riêng người kết liễu và GetLeadExpShare theo NPC m_Series0x28. KTeam::Release dùng-1 cho slot member trống. Không suy diễn GetLeadExpShare là chỉ số kỹ năng lãnh đạo hoặc lấy trực tiếp context khoảng cách của loot planner.

DirectAddExp/AddCurExp/Add120SkillExp mutation, team/callback execution, runtime FPU profile, actor/action/death receipt và atomic participant rewards vẫn mở. Skill/resource/range/LOS/AI/revive và client positive gameplay còn cần hoàn tất. Goal đầy đủ tiếp tục active; chưa deploy production.
