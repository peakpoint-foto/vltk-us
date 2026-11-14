# E09 B12 — Trọng số chia quyền nhận đồ theo đóng góp

Baseline97dfb10; REDffd1bf7 lưu7JSfail/3Pythonerror do chưa có module/extractor, không có syntax error. Nhánh audit/online-economy-replay. Không deploy, không bật preview hoặc chạy native engine. Đọc nguồn cho thấy CalcExp và GetDistributeInfo là hai đường khác nhau; phase này port GetDistributeInfo, không tuyên bố đã chia EXP cuối.

## Nguồn được kiểm chứng

tools/audit/native_pve_distribution.py kiểm engine server1 SHA2560d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900 trước/sau đọc. Dùng lại B11 evidence SHA256df1ab2ae99a7f7b653c4873e1a856470f9ff53b9ad447204ebbbb31e88bf7c5a. Pin thêm full bytecode và DWARF tham số:

- GetDistributeInfo tại0x80b2b80/1072bytes/SHA2564c5b57cae120b8894ad742f745c34d361f31b6050402c3786a06ea35508372e5; this,DistributeInfo,nBonusPlan.
- CalcExp tại0x80b28c0/693bytes/SHA256e4d610b6bd12e058a11ff5df3ce49065357081abc2cb390b030eab50272cce74; this,nAttacker. Chỉ lưu nguồn cho bước kế, chưa port phép tính float32/x87 hoặc KPlayer::AddExp.

DWARF chứng minh TDistributeInfo224bytes: mảng3 TDistribute72bytes; mỗi group có8 TPlayerBonus8bytes gồm nPlayerIndex+0/nBonusRate+4; countshort+64/teamID+68; root nTotalBonus+216/nTotalPlayerCount+220. Array bounds và các member offsets đều kiểm từ ELF, không suy đoán từ mảng JavaScript.

Evidence native-distribution-evidence.json SHA25690db8c4b4d8a152d1f7e023d947b42c5c02f0e3e4d7333ac7618578a67facf43. Generate/--check khớp. Engine khác/đổi trong đọc, output ngoài worktree và stale evidence bị từ chối; file gốc chỉ đọc.

## Planner nội bộ

backend/src/pve-native-distribution.js nhận ledger B11 hợp lệ, int32 bonus plan và snapshot current player/team/khoảng cách do server lấy. Giới hạn view27player/3team: tối đa3owner ngoài tập24member. IDs duy nhất, captain+7member không trùng, shape đúng và khoảng cách int32. Thiếu snapshot của một ID được tham chiếu thì fail thay vì âm thầm bỏ người nhận. NativeContributionSnapshot mới chỉ bọc validated immutable copy B11, không cấp authority.

Planner giữ thứ tự/metadata trong nguồn: output3group ban đầu teamID0/members rỗng; mỗi contribution slot ghi teamID vào group cùng vị trí trước khi tìm group phù hợp. Vì thế nếu slot đầu trống và slot sau thuộc team0, member có thể vào group0; không thay bằng Map gom nhóm làm mất thứ tự này.

Với owner đang có team flag và teamID>=0, xét captain rồi7member, chỉ lấy native squared distance0..1048575 inclusive. Không tự đổi đơn vị ra pixel/mét. Solo GetDistributeInfo không có phép lọc khoảng cách; không đưa luật khoảng cách của CalcExp vào nhánh solo. Khoảng cách phải do adapter server/current actor context tính, không từ request.

Các phép nhân/cộng signed32 và chia nguyên về0 được giữ nguyên:

- Team common=trunc(imul(wrap(100-bonus),damage)/100), extra=trunc(imul(bonus,damage)/100).
- Mỗi member nhận trunc(common/memberCount); owner gốc cộng extra khi bonus khác0. Riêng owner với bonus0 nhận trunc(damage/memberCount) trực tiếp, trong khi các member khác vẫn đi qua phép imul100 có thể overflow.
- Solo weight=trunc(imul(damage,100)/100), không thay bằng damage dù thường bằng nhau. Weight<=0 bị bỏ. Không chia lại phần dư hoặc bonus của owner không còn ở trong phạm vi team.
- Positive incoming weight cộng vào tổng bằng wrap32; member có sẵn cộng wrap32; chỉ member mới tăng count. Cùng team merge vào group đầu có teamID tương ứng; mỗi group solo giữ một owner khác nhau. Counts bị chặn bởi layout3x8. Kết quả weight/tổng có thể phản ánh overflow native; chưa có bước chọn winner hoặc grant sử dụng chúng.

Ví dụ damage100/3member/bonus20 tạo46,26,26, tổng98. Bonus0 cho33mỗi người, tổng99. Nếu owner ngoài phạm vi và bonus100, các member còn lại không nhận phần bonus đó. Damage30000000/bonus0 có thể tạo solo weight bị loại do overflow, nhưng owner trong team vẫn nhận phép chia trực tiếp; test giữ khác biệt nguồn, không thay balance để làm tròn đẹp.

## Kiểm chứng

- JS8/8: bonus/truncation/counters, khoảng cách đúng biên, owner vắng mặt, merge nhiều contributor và immutability, default group team0, solo/overflow, owner bonus0, solo xa vẫn có weight và input/snapshot lỗi.
- Python3/3: source/function/layout pins; engine trước/sau/output guards/stale-check/cleanup;5,000plan oracle ctypes độc lập, gồm mixed team/solo, nhiều team, khoảng cách biên, signed32 damage và bonus toàn miền.
- JS reviewer tự chạy8ca và30,000plan BigInt/layout oracle độc lập, duyệt. Python reviewer tự chạy3ca/5,000oracle và regenerate/check, duyệt. Không finding còn lại.
- Hồi quy contribution8/resources7/damage8/resistance5/hit4/action14/owner11 và Worker/auth/D1/DO runtime25 đạt. Runtime handle28050 exit0. Không có tuyến/UI mới nên không thêm browser test cho module chưa tích hợp.
- E09 probe vẫn OPEN: zone19/template11/cấp30 không actor/hit vẫn195EXP+118lượng; zone319/template588/cấp200 không tái hiện. Logs current-b12-*; probe exit0 là tái hiện lỗi còn mở.

## Handoff

Không migration, không thay hành vi production. Planner không xác nhận death, không tạo item, không chọn drop winner hoặc cộng EXP. Cần tiếp tục CalcExp float32/x87, KPlayer::AddExp/AddSelfExp, consumer chọn quyền sở hữu đồ trong DoDeath và callbacks KilledByNpc. Chưa áp phép làm tròn/điều kiện solo của luồng này sang EXP.

Snapshot native index/team/distance phải bind current user/CID/world/epoch/generation từ nguồn server và giữ nhất quán; thiếu/đổi context phải từ chối, không dùng kết quả stale để chuyển quyền. Death consumption và tất cả output kinh tế phải commit một lần cùng receipt/action state, kể cả retry/restart. Skill/resource/range/LOS, AI/movement/revive, private RNG persistence và client positive full-gameplay vẫn là gate chưa đạt. Goal đầy đủ vẫn active; chưa deploy production.
