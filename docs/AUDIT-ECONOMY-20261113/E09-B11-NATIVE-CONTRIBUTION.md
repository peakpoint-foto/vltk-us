# E09 B11 — Ghi nhận đóng góp sát thương theo server1

Baseline3340356; RED5c567c7 lưu7JSfail/3Pythonerror vì chưa có implementation, không có syntax error. Nhánh audit/online-economy-replay. Không deploy hoặc bật preview, không chạy native executable.

## Bằng chứng nguồn

tools/audit/native_pve_contribution.py kiểm engine server1 SHA2560d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900 trước/sau đọc, dùng lại full CalcDamage proof B10 SHA25682e0aba43bb40600e8dfd433e122f6b0312daf8ac2d1aa04325aa858e815cd4c và pin riêng bốn hàm KNpcDeathCalcExp:

| Hàm | Địa chỉ | Bytes | SHA256 |
| --- | --- | --- | --- |
| Active | 0x80b2710 | 91 | 68cb460ae1a330f91a4eaf6d7cf3d6375f2fd5824fc9b1e8d66b38d5d2ec883d |
| AddDamage | 0x80b2770 | 243 | 41cd3788b86cdb0dd3df204fabc932f736cb9e33f6b317236401162a0e6b6c15 |
| Clear | 0x80b2870 | 23 | 802882208329811be8644c77274396fedb6617c4a66159f30ce089e388985e6d |
| Init | 0x80b2890 | 37 | be2e602f9e8e4cfde4c959657ac6fd48995b540e5caa72cbd8feb21947610161 |

DWARF KNpcDeathCalcExp.cpp xác nhận tham số và class40bytes: m_nNpcIdx+0, m_sCalcInfo+4 là mảng3 phần tử12bytes. Mỗi phần tử m_nAttackIdx+0, m_nTotalDamage+4, m_nTime+8. KPlayer.cpp xác nhận KPlayer165956bytes, m_nIndex0x20404/m_cTeam0x25ca8; KPlayerTeam56bytes, m_nFlag+0/m_nID+4. KTeam48bytes/captain+8 và symbol g_Team0x88aa620/kích thước57600 khớp cách AddDamage đọc đội trưởng. Không lấy offset phỏng đoán từ tên field.

Evidence native-contribution-evidence.json SHA256df1ab2ae99a7f7b653c4873e1a856470f9ff53b9ad447204ebbbb31e88bf7c5a. Generate/--check khớp; output chỉ trong worktree, engine khác/đổi trong đọc và stale output bị từ chối. Native gốc chỉ đọc.

## Hợp đồng nội bộ

backend/src/pve-native-contribution.js chỉ ghi nhận số học/quy tắc nguồn, không mở endpoint hoặc cấp quyền gây damage/thưởng. State có npcIndex và đúng3entry player/damage/ticks; các thao tác trả bản sao, không sửa input.

- Init clamp native NPC index âm thành0, xóa3slot. Clear giữ NPC index nhưng xóa toàn bộ player/damage/time như36bytes native được memset.
- Owner resolution chấp nhận player index1..1199 có tham chiếu actor đang hoạt động. Team flag khác0 quy về captain index1..1199 có actor đang hoạt động; thiếu captain hợp lệ trả0. Snapshot đội phải do server cung cấp; helper không tự chứng thực captain, session hoặc CID.
- Add chỉ chạy cho target kind0 và owner hợp lệ. Tìm owner hiện hữu trong cả3slot trước khi xét slot trống; cộng signed32 damage và refresh1200. Owner mới điền slot đầu trống; owner thứ tư không thay thế người đã có. Damage0 vẫn refresh; damage âm/overflow được giữ đúng phép tính native, không đặt thêm luật balance.
- Active chỉ chạy cho kind0, giảm1đơn vị native mỗi entry còn chủ; hết hạn xóa cả ba field.1200 là số lần Active, chưa chứng minh quy đổi sang giây hoặc lịch hoạt động vùng, nên không dùng thời gian client hoặc giả định1200giây.
- ContributionDamage dùng nhánh CalcDamage trước khi trừ HP: wrap(lifeBefore-damage)>0 thì ghi damage, ngược lại ghi lifeBefore. Không dùng Math.min số thực thay cho phép so signed32, không nhận damage từ client.

Schema persist tương lai cần reject sai hình dạng: đúng3slot, ID duy nhất0..1199, damage int32, active TTL1..1200; slot trống cả ba field0. Code từ chối ledger hỏng thay vì tự xóa và làm mất đóng góp. Những ràng buộc canonical này kiểm dữ liệu được tạo bởi các thao tác nguồn, không mô phỏng memory corruption native.

## Kiểm chứng

- JS8/8: init/clear/immutability;3slot/fourth ignored; signed32 accumulation/refresh với0; expiry1200 và non-kind0; captain eligibility; native overkill/negative/overflow; malformed state; ưu tiên owner còn ở slot sau dù slot đầu đã trống.
- Python3/3: function/parameter/layout/symbol pins; engine trước/sau, output guard/stale check và cleanup;20,000case state oracle ctypes độc lập gồm5,000mỗi add/active/owner/contributed amount.
- JS reviewer tự chạy8ca, trước ca bổ sung đã kiểm400,020transition/oraclecases, duyệt. Python reviewer tự chạy3ca/20,000oracle và regenerate/check, duyệt. Không finding còn lại.
- Hồi quy resources7, damage/RNG8, resistance5, hit4, action14, owner11 và Worker/auth/D1/DO runtime25 đều đạt. Runtime exit0, không còn fixture chạy. Không có tuyến/UI mới nên không thêm browser test cho component chưa tích hợp.
- E09 financial probe vẫn OPEN: zone19/template11/cấp30 không actor/hit nhận195EXP+118lượng; zone319/template588/cấp200 không tái hiện. Logs current-b11-*; probe exit0 chứng minh lỗi còn mở.

## Handoff và phần tiếp theo

Chưa port CalcExp/GetDistributeInfo, chưa thực thi KilledByNpc/DoDeath/AutoCast/DoHurt. Phân phối EXP/loot còn cần khoảng cách/team recipient hiện hành và phép tính float32/x87 nguồn. Không cấp thưởng trực tiếp từ ba slot này hoặc từ helper final-life.

Các native player/NPC indices là không gian adapter nội bộ, không phải CID hoặc bằng chứng ownership. Trước khi nối vào shared world, server phải ràng buộc actor world/epoch/generation, current user/CID/membership và snapshot team thật; không cho index được tái sử dụng làm chuyển credit sang người khác. Ledger và RNG phải commit cùng actor/action ACK; reset/respawn và expiry theo lifecycle/clock source phải được kiểm riêng. Atomic death consumption/reward, skill/resource/range/LOS, AI/movement/revive và client full-gameplay vẫn mở. Goal đầy đủ tiếp tục active, chưa deploy production.
