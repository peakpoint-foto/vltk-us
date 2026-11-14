# E09 B9 — Các bước sát thương và khiên theo server1

Baselinedc12343; RED8496d30 lưu6JSfail/3Pythonerror do thiếu implementation. RED794f317 bổ sung RNG seed step:7ca trước đạt,1ca mới fail vì chưa có nativeRandomStep. Không có syntax error. Nhánh audit/online-economy-replay; không deploy, không bật preview, không chạy native executable.

## Bằng chứng nguồn

tools/audit/native_pve_damage.py đọc engine server1 SHA2560d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900, dùng lại extraction B8 với hash evidence99683a0b823ef6e82c8699bf280958ee114cb1022668f473292a3ad505aa1213. Full CalcDamage được pin địa chỉ0x809e790/kích thước2693/SHA42aa32f6e00d4efe09ffc696abdc46f750c06ba7152b1f7e9b61fb4447f06caa. Không sửa source native.

G_Random(unsigned) symbol_Z8g_Randomj tại0x8220470,44bytes, SHA2562ca23b104a6a32ba89a2c184d4f3ab2772c211375876626580b16a902151e50f. Bytecode chứng minh nhánh bound0 trả0 mà không đổi seed; nhánh khác nhân seed32bit với0xf25, cộng0x7385 rồi unsigned div/mod bound.

DWARF KNpc.cpp xác nhận m_CurrentDynamicMagicShield0x13b4, m_CurrentStaticMagicShield0x13b8; NPC_CALC_DAMAGE_PARAM kích thước4, nTotalDamage tại0. Evidence native-damage-evidence.json có full damage/RNG disassembly, nguồn B8 và các layout; SHA256c6480b057b2ab9784202a42425df3bc50537faab6b9f7043355c52841e47b86c. Regenerate/--check khớp, output ngoài worktree bị chặn, engine đổi trước/trong đọc bị từ chối.

## Hợp đồng nội bộ

backend/src/pve-native-damage.js chỉ chứa các hàm thuần sau, chưa có public attack route hoặc quyền tạo thưởng:

- nativeRandomStep(seed,bound): cả hai uint32. Bound0 giữ seed, roll0. Còn lại updated=uint32(imul(seed,3877)+29573), roll=updated%bound. Không dùng seed từ client. Chưa tích hợp seed vào state machine.
- nativeRollDamage(min,max,draw): wrapped min+max<=0 trả0 trước RNG; signed32 difference=max-min quyết định base/bound. Bound là unsigned abs theo nhánh native, upper-exclusive. Bound0 không gọi draw; raw<=0 trả0. Giữ cả trường hợp difference=INT_MIN và wrap khi cộng draw; không thay bằng Math.min/Math.max khoảng số thực.
- nativeStaticShield(damage,shield): shield<=0 không chắn; damage<shield thì giảm shield và kết thúc damage với coveredtrue. Equality cũng phá shield, damage0/brokentrue. Consumer phải xóa các state effects liên quan khi broken trước khi lấy stats cho bước kế. Giá trị damage âm bị từ chối vì raw đã qua positive gate.
- nativeDynamicShield(damage,min,max,shield,total): chỉ active nếu shield>0, có parameter và total>0. Allocation=trunc(imul(shield,wrapped(min+max)>>1)/total), damage=max(1,wrap(damage-allocation)). Allocation có thể âm do overflow; không sửa thành số dương. Không trừ trường shield tại bước này. Inactive branch không áp floor1. Tổng range phải qua native entry gate.
- nativeResistedDamage(damage,resistance): factor=wrap100-resistance. Nếu damage>20000000 thì trunc(damage/100) trước rồi imul; còn lại imul trước rồi chia100/trunc. Không clamp kết quả âm hoặc thay phép tính bằng double. Các side effects tiếp theo chưa được port.

Thứ tự CalcDamage: xác định kháng trước khi phá khiên tĩnh; nếu khiên tĩnh phủ hết đòn thì dừng; nếu vỡ phải xóa state effects; sau đó đọc khiên động hiện hành, allocation rồi nhân kháng. Vì xóa effect có thể đổi stats, không tạo một wrapper giả dùng snapshot stats cũ xuyên suốt các bước. Trường hợp khiên tĩnh equality để lại0damage rồi khiên động active nâng lên1 cũng là nhánh native, có test.

## Kiểm chứng

- JS8/8: RNG uint32/zero-bound, range hai thứ tự/exclusive/equality/entry gate, INT_MINdifference với bound2147483648, static equality/cover/break, dynamic average/positive floor/negative allocation overflow, ngưỡng20triệu/kháng âm và input lỗi.
- Python4/4 với25,060case oracle ctypes integer độc lập:5,005range,5,000static,5,002dynamic,5,049resistance và5,004RNG. Có seedUINT_MAX, bound0 và các vector overflow cụ thể. Test source layout/instructions, engine guards/midread/outputstale và RNG-byte tamper trên bản sao ELF cục bộ (mock hash ngoài để guard function phải tự bắt). Native gốc chỉ đọc; file tạm được dọn.
- JS reviewer duyệt source, tự chạy8ca; oracle BigInt350,034case các stage trước và100,000step RNG bổ sung đều khớp. Python reviewer duyệt source/oracle và tự chạy4ca/25,060case sau bổ sung RNG. Không finding còn lại.
- Hồi quy B8resistance5/5, hit4/4, action14/14, owner11/11 và Worker/auth/D1/DO runtime25/25 đạt. Không có tuyến/UI mới nên không thêm browser test cho module chưa nối vào game.
- E09 probe tiếp tục OPEN: zone19/template11/cấp30 không actor/hit vẫn195EXP+118lượng, zone319/template588/cấp200 không tái hiện. Logs current-b9-*; probe exit0 là tái hiện lỗ hổng, không chứng nhận đã an toàn.

## Handoff và việc còn mở

Không migration, không đổi route hoặc dữ liệu game hiện hành. Seed tương lai phải private/server-owned, lưu nguyên tử với actor và ACK; replay không được tiến RNG. Không đưa seed vào canonical hero trả client hoặc dùng token client làm bằng chứng RNG. Các helper không thay thế native attacker/target eligibility guards.

Tiếp tục source-proof reflection/absorption/damage reduction/mana shield/HP/death/contribution, rồi tích hợp skill/resources/interval/range/LOS và state effects theo đúng server1. AI/movement/revive, cross-store character resources/death receipt/reward, client migration và positive full-gameplay còn chưa đạt. Không đóng E09 bằng các helper, stream hợp lệ hoặc bằng cách tắt thưởng. Goal đầy đủ vẫn active, chưa deploy production.
