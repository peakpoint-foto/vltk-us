# E09 B13 — Lập lời gọi EXP theo CalcExp và profile x87 rõ ràng

Baseline340d503; REDc326ffc lưu7JSfail/3Pythonerror do chưa có implementation, không có syntax error. Nhánh audit/online-economy-replay. Không deploy, bật preview hoặc chạy native engine. Đây là raw-call planner từ snapshot tĩnh, chưa cấp EXP cho nhân vật hoặc đóng E09.

## Bằng chứng nguồn và giới hạn FPU

tools/audit/native_pve_exp.py dùng lại B12 evidence SHA25690db8c4b4d8a152d1f7e023d947b42c5c02f0e3e4d7333ac7618578a67facf43. Engine server1 SHA2560d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900 được kiểm trước/sau đọc, file gốc chỉ đọc. CalcExp tại0x80b28c0/693bytes/SHA256e4d610b6bd12e058a11ff5df3ce49065357081abc2cb390b030eab50272cce74 được giữ full disassembly.

Pin thêm KPlayer::AddExp tại0x80c9ba0/1538bytes/SHA256fcddeba038cd019873be127a11d8f89f69847b99a2f1299c8b91f71c908f4bdd; tham số this,nExp,nTarLevel,nAttacker. AddExp chỉ được trích nguồn cho bước kế, chưa port hoặc thực thi. DWARF xác nhận NPC m_Level0x20/m_Experience0x14e4/LifeMaxYin0x18ec/LifeMaxYan0x18f0.

Nguồn CalcExp lưu control word hiện hành bằng FNSTCW; không có hằng số runtime CW để đọc ra từ hàm. Evidence cố ý ghi runtimeControlWordObserved:false. Không coi037f trong test là profile đã quan sát của server đang chạy. Helper bắt buộc caller cung cấp CW16bit rõ ràng, các exception đều masked, PC reserved bị từ chối; hỗ trợ12tổ hợp precision24/53/64 và4round modes.

Ý nghĩa PC/RC và FISTP được đối chiếu [Intel SDM Vol1, §§8.1.5 và8.2.1](https://cdrdv2-public.intel.com/843827/253665-sdm-vol-1-dec-24.pdf#page=209): PC điều khiển độ chính xác phép chia/nhân, còn lưu single dùng định dạng binary32; FISTP dùng RC và masked overflow trả integer indefinite INT_MIN. FINIT mặc định037f theo tài liệu không chứng minh runtime engine còn giữ giá trị đó. Không thực thi mã máy để tạo oracle.

Evidence native-exp-evidence.json SHA256bf13b2298de9fc8c7ab1d2661cb19ebcbc100c80965b8cb00f084111186df6f9. Generate/--check khớp; engine khác/đổi trong đọc, output ngoài worktree hoặc stale evidence bị từ chối.

## Phép tính và lựa chọn người nhận

backend/src/pve-native-exp.js dùng BigInt rational, không lấy JavaScript double làm kết quả nền. Thứ tự đúng source: FILD int32 → FDIVP với PC/RC gốc → FSTP ratio về binary32 với RC gốc → FLD → FMULP với PC/RC gốc → đổi CW tạm high-byte0x0c → FISTP truncate int32 → restoreCW. Việc đổi PC tạm trước FISTP không làm phép nhân trước đó biến thành single precision. Quantization xử lý từng bước, bao gồm double rounding giữa PC và lần store32; final int32 overflow masked giữ INT_MIN.

Ví dụ có điều kiện theo profile: baseEXP10/damage7/maxHP10 dưới CW037f tạo rawEXP6 vì ratio binary32 thấp hơn0.7 và phép nhân giữ precision64; dưới CW007f phép nhân precision24 làm rawEXP7. Hai kết quả là ví dụ profile, chưa khẳng định server live dùng profile nào. Không dùng phép tính trực tiếp10*7/10 để thay cả hai nhánh.

nativeExpPlan nhận ledger B11, NPC index/HP/experience/level/attacker server-owned và bounded current party snapshot. NPC index phải khớp ledger; maxHP=max(Yin,Yan)<=0 thì không có lời gọi. Reuse nativePartyContext từ B12 chỉ để kiểm shape/context, không reuse luật chia đồ.

- Solo EXP yêu cầu khoảng cách0..1048575 inclusive, khác solo loot weights B12 không lọc khoảng cách.
- Team xét captain rồi7member, chọn người trong phạm vi gần nhất. Chỉ thay người nhận khi khoảng cách nhỏ hơn; captain và member đứng trước được giữ khi bằng nhau.
- Mỗi contribution slot hợp lệ tạo một lời gọi AddExp riêng với rawEXP, NPClevel và attacker argument gốc. Không gộp hai lần cùng recipient vì bonus/callback của AddExp có thể phụ thuộc từng lần gọi.
- Return owner dựa trên contribution dương lớn nhất trong các slot có người nhận, so sánh strict greater; bằng nhau giữ slot trước. Không chọn theo EXP sau làm tròn. Contribution âm/0 vẫn có raw lời gọi khi source đi nhánh đó, nhưng không tự thắng ownership.

Planner không thực thi AddExp. Khi tích hợp, không được lấy danh sách tính sẵn rồi cấp thưởng mù nếu callback trước làm đổi context/team/vị trí/stats hoặc FPU profile. Source đọc lại dữ liệu và CW qua từng slot; executor phải kiểm/recompute theo thứ tự hoặc có chính sách transaction đã được chứng minh. Snapshot tĩnh hiện tại chỉ chứng minh phép tính/lựa chọn cho input nhất quán được cung cấp.

## Kiểm chứng

- JS8/8: binary32/profile precision,4round modes/overflow, captain/member nearest tie, solo distance boundary, raw ordered calls/args/immutability, maxHP<=0/negative contribution, owner tie và input/CW/context lỗi.
- Python4/4: bytecode/DWARF/field pins và thứ tự FSTP/FMULP/FLDCW/FISTP; engine/output/stale guards/cleanup;12,060case Fraction oracle chính xác trên12profiles;3,000recipient-plan cases gồm proximity/tie/order/winner/nonpositiveHP.
- JS reviewer tự chạy EXP8/distribution8, kiểm55,400share +2,000plan oracle độc lập, duyệt. Python reviewer tự chạy4ca/12,060math+3,000plan và evidence check, duyệt. Không finding còn lại trong hợp đồng snapshot tĩnh.
- Hồi quy distribution8/contribution8/resources7/damage8/resistance5/hit4/action14/owner11 và Worker/auth/D1/DO runtime25 đạt. Runtime exit0, không còn fixture chạy. Không có tuyến/UI mới nên không thêm browser test cho helper chưa tích hợp.
- E09 financial probe vẫn OPEN: zone19/template11/cấp30 không actor/hit vẫn195EXP+118lượng; zone319/template588/cấp200 không tái hiện. Logs current-b13-*; probe exit0 chứng minh lỗi còn mở.

## Handoff

Không migration hoặc thay hành vi production. Bắt buộc xác minh profile runtime trước khi nối nativeExpShare vào game; không nhận CW, HP, damage, party hoặc distance do client khai. KPlayer::AddExp/AddSelfExp còn cần port mức/chia đội/bonus/level-up và callbacks theo nguồn. DoDeath/KilledByNpc, drop winner/item creation, current CID/world/generation bindings, private RNG/action/death receipt và atomic character rewards vẫn chưa hoàn tất. Skill/range/LOS/AI/revive và positive client full-gameplay tiếp tục là gate. Goal đầy đủ vẫn active, chưa deploy production.
