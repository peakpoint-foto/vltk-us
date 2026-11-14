# E09 B10 — HP, mana, phản sát thương và kiểm tra HP cuối

Baseline5f64a43; RED3636593 có7JSfail/2Pythonerror do chưa có module/extractor, không có syntax error. Nhánh audit/online-economy-replay. Không deploy, không chạy native engine, không bật combat preview.

## Nguồn

tools/audit/native_pve_resources.py dùng lại evidence B9 SHA256c6480b057b2ab9784202a42425df3bc50537faab6b9f7043355c52841e47b86c, gồm full CalcDamage tại0x809e790/2693bytes/SHA25642aa32f6e00d4efe09ffc696abdc46f750c06ba7152b1f7e9b61fb4447f06caa. Engine server1 SHA2560d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900 được kiểm trước/sau đọc. Native gốc chỉ đọc.

DWARF KNpc.cpp xác nhận18field: m_Kind0x24; life0x117c/mana0x118c; melee/range/poison return percent+flat0x12f8..0x130c; Damage2Mana0x1320/Poison2Mana0x1324/ManaShield0x1328; LifeMaxYin/Yan0x18ec/18f0; ManaMaxYin/Yan0x18f4/18f8; SorbDamagePercentYin/Yan0x18fc/1900. NpcSet symbol tại0x889f680/kích thước8400 khớp KNpcSet DWARF; m_nPKDamageRate tại offset0x1490, đúng địa chỉ0x88a0b10 mà CalcDamage đọc. Không đoán hoặc hardcode giá trị rate hiện hành.

Evidence native-resource-evidence.json SHA25682e0aba43bb40600e8dfd433e122f6b0312daf8ac2d1aa04325aa858e815cd4c. Generate/--check khớp, chỉ ghi trong worktree; engine khác/đổi trong đọc và stale output bị từ chối.

## Các bước thuần trong pve-native-resources.js

Thứ tự nguồn là reflection → PvP scale → poison mana → absorb → mana shield → đóng góp sát thương → HP subtraction → positive damage-to-mana → low-life autocast → DoHurt → kiểm tra tử vong/capHP. Module này chỉ port phép tính, không thay các callback hoặc ledger bằng giả lập.

nativeReflectDamage(type,damage,isMelee,stateHurt,reflection) trả raw reflection amount với phép nhân32bit/chia100/trunc và cộng flat32bit. Type6 return không reflect. Nếu stateHurt0, chọn melee/range kể cả poison; nếu stateHurt khác0 chỉ poison type4 dùng poison reflection, các type khác0. Caller tương lai còn phải kiểm attacker/context; amount phải đi qua đầy đủ CalcDamage type6 với entry gate/RNG/shields, không trừ thẳng HP attacker.

nativePvPDamage chỉ nhân PK rate khi cả hai kind đều1/2, dùng imul rồi chia100, không dùng nhánh chia trước của B9 vì nguồn không có nhánh đó tại đây. Rate phải lấy từ cấu hình server đã xác minh, không nhận client.

nativeResourceDamage(type,damage,resources,effects) nhận int32 và trả life/mana/damage:

- Poison type4 và Poison2Mana khác0: trừ mana theo damage*attr/100 rồi clamp theo maxManaYin/Yan; không giảm HP damage.
- Damage dương và max(SorbYin,SorbYan)>0: giảm damage theo damage*attr/1000, không phải100.
- ManaShield>0: tính allocation damage*attr/100. Nếu wrap(mana-allocation)<0 thì mana0, damage giữ nguyên, không có giảm HP từng phần. Nếu đủ mana, trừ allocation khỏi damage.
- Trừ damage khỏi life với wrap32; nếu damage còn dương thì cộng Damage2Mana và clamp mana theo nhánh native. Clamp chỉ chạy ở các nhánh nguồn có thực; giữ kết quả âm/overflow thay vì sửa theo giả định.

nativeLowLifeTrigger tính crossing xuống dưới trunc(maxLife/4), HP sau vẫn>0 và HP trước tái tạo bằng wrap(lifeAfter+damage) còn>=ngưỡng. nativeFinalizeLife tách riêng để caller chạy AutoCast/DoHurt trước. Nó chỉ trả killtrue nếu HP đầu vào bước cuối<=0; nếu dương thì chỉ cap trên maxLife như native. Với stats maxLife không hợp lệ, không dùng kết quả của hàm như chứng nhận actor sống/chết: executor tương lai phải kiểm nguồn stats/eligibility. Không có KilledByNpc thực thi, death receipt hoặc thưởng trong module này.

## Kiểm chứng

- JS7/7: đủ nhánh reflection/PvP, thiếu mana so với đủ đúng mức, đúng thứ tự poison/absorb/shield/gain, negative damage, crossing/final cap/death và input lỗi.
- Python3/3: source/DWARF/symbol/nhánh thiếu mana; engine trước/sau/output guard/stale-check và cleanup;25,000case đối chiếu ctypes integer độc lập (5,000mỗi resource/reflection/PvP/low-life/final-life), gồm số thông thường và toàn miền int32.
- JS reviewer tự chạy7ca và500,000case BigInt oracle, duyệt. Python reviewer tự chạy3ca/25,000oracle và evidence generate/check, duyệt. Không finding còn lại.
- Hồi quy raw damage/RNG8, resistance5, hit4, action14, owner11 và Worker/auth/D1/DO runtime25 đều đạt. Runtime terminal exit0; không còn server fixture chạy. Chưa có tuyến/UI mới nên không thêm browser test cho helper chưa tích hợp.
- E09 financial probe vẫn OPEN: zone19/template11/cấp30 không actor/hit vẫn195EXP+118lượng; zone319/template588/cấp200 không tái hiện. Logs current-b10-*; exit0 của probe là xác nhận lỗi còn tồn tại.

## Handoff

Không migration hoặc thay hành vi production hiện tại. Tiếp tục đọc/port AddDamage và KilledByNpc cùng attribution, AutoCast/DoHurt/state effect callbacks và đúng thứ tự RNG (native vẫn gọi random100 để xét DoHurt ngay cả khi chance0). Chỉ nhận một actor chết khi toàn bộ action được server cho phép, HP/callback đã commit và death-generation được tiêu một lần trong giao dịch thưởng.

Skill/resources/interval/range/LOS, AI/movement/revive, private RNG persistence, cross-store actor/character resources/reward atomicity và client reconciliation/positive full-gameplay vẫn chưa hoàn tất. Không đóng E09 từ helper kiểm HP hoặc mock callback; goal đầy đủ vẫn active và chưa deploy production.
