# E09 B8 — Kháng sát thương theo mã server1

Baselinee23bdb4, REDed77129. Nhánh audit/online-economy-replay. Không chạy native engine, không deploy, không bật combat preview. Đây là một bước trong kế hoạch authority đầy đủ, chưa sửa xong E09.

## Nguồn được xác minh

Đọc offline server1/jx_linux_y, SHA2560d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900. Không thay file gốc. tools/audit/native_pve_resistance.py kiểm hash cả trước và sau extraction, địa chỉ/kích thước/hash từng hàm, jump table thật, DWARF tham số/enum/member offsets và cấu trúc mảng xuyên kháng. Output chỉ trong worktree, --check không ghi lại evidence cũ sai.

- KNpc::CalcCurRes tại0x8090320,51bytes, SHA256217d4c78b0b2feb80a04d4de6fcf882accdd49b80f2ffa1770110c0f7683d358; tham số this,nCurRes,nCurResMax.
- KNpc::CalcDamage tại0x809e790,2693bytes, SHA25642aa32f6e00d4efe09ffc696abdc46f750c06ba7152b1f7e9b61fb4447f06caa. Extract toàn bộ disassembly để giữ ngữ cảnh, không tuyên bố đã port toàn bộ hàm.
- Jump table0x824e958 chứng minh enum physics0/fire1/cold2/light3/poison4/magic5/return6. Thứ tự light/poison phải theo enum, không theo thứ tự các field Yin/Yan trong bộ nhớ.
- KNpc kích thước0x1924. Evidence có18member offsets:15field Yin/Yan/Max theo5loại, CurrentReturnResist và hai mảng m_cAntiRes0x12a4/m_cAntiMaxResP0x12cc. Mỗi mảng có5 TNpcMagicAttrib, mỗi phần tử8bytes, nData+0/nCurrentData+4. CalcDamage đọc nCurrentData, không lấy nhầm nData hoặc coi mảng là5int liền nhau.

Evidence native-resistance-evidence.json SHA25699683a0b823ef6e82c8699bf280958ee114cb1022668f473292a3ad505aa1213, tạo lại và --check khớp.

## Công thức và hợp đồng

backend/src/pve-native-resistance.js cung cấp hai hàm nội bộ. nativeCurResistance(current,maximum): nếu current<=maximum trả current; nếu lớn hơn, trả wrap32(maximum+trunc(wrap32(wrap32(95-maximum)*wrap32(current-maximum))/400)). Native dùng phép nhân32bit và phép chia nguyên về0; không dùng số thực thay thế hoặc saturation.

nativeDamageResistance(type,target,anti) nhận dữ liệu do server lấy từ stats đã sở hữu. Với loại0..4: current=max(wrap32(target.current[type]-anti.current[type]),target.minimum[type]); maximum=wrap32(target.maximum[type]-anti.maximum[type]); áp CalcCurRes rồi chặn trên95. target.current/minimum/maximum lần lượt là Yin/Yan/Max; anti.current/maximum là nCurrentData của hai mảng xuyên kháng. Các mảng đều đúng5int32 theo enum native. Không clamp kháng âm thành0: kháng âm là một nhánh có thật trong công thức.

Loại5 magic có kháng0; loại6 return=min(95,target.returned), giữ giá trị âm. Các branch này không cần mảng không được native sử dụng cho việc tính kháng. Hàm chỉ làm phép tính kháng; không thay thế guard attacker/target hoặc toàn bộ CalcDamage. Input ngoài int32, mảng thiếu/thừa/sparse hoặc type ngoài0..6 bị từ chối thay vì đoán kết quả cho dữ liệu không hợp lệ.

Ví dụ vượt trần75: current100→76;474→94;475→95;500→96 trong CalcCurRes, rồi caller mới clamp95. Với maximum100/current200, helper trả99 trước caller clamp95. Các vector overflow đều giữ quy tắc x86; vector test cho INT_MAX với cap100 được sửa thành-5368607 sau khi đối chiếu oracle integer độc lập, không lấy phép tính JS double làm chuẩn.

## Kiểm chứng

- RED trước implementation:5JSfail do chưa có module,4Pythonerror do chưa có extractor/module; không có syntax error. Checkpointed77129 lưu tests/plan/log. Expected overflow vector đã được đối chiếu ctypes trước checkpoint.
- JS5/5: nén kháng/truncation, floor/xuyên kháng/cap, đủ5loại theo enum, magic/return, kháng âm/overflow và input lỗi.
- Python5/5: đọc bytes/DWARF thật; engine khác/midread change; output guard/stale evidence;10,256case JS đối chiếu oracle ctypes phép chia nguyên độc lập; thay byte function và jump table trên bản sao ELF cục bộ trong khi mock duy nhất outer hash để kiểm guard sâu. Bản sao và file evidence tạm được xóa, native gốc chỉ đọc.
- JS reviewer tự chạy5ca và200,256case BigInt oracle, duyệt. Python reviewer tự chạy5ca/10,256oracle và evidence/check, duyệt. Không finding còn lại.
- Hồi quy hit4/4, action14/14, owner11/11 và Worker/auth/D1/DO runtime25/25 đều đạt. Runtime restart handle97834 terminal exit0. Không có public route/UI mới nên không thêm browser test cho hàm chưa tích hợp.
- Financial E09 probe vẫn OPEN: zone19/template11/cấp30 không actor/hit nhận195EXP+118lượng; zone319/template588/cấp200 không tái hiện. Probe exit0 chứng minh còn lỗi, không chứng nhận an toàn. Logs current-b8-*.

## Việc tiếp theo

Tiếp tục source-proof phần random damage range, static/dynamic shield, damage reduction, mana absorption/reflection, HP và death side effects trước khi tích hợp executor. B7 hit+B8 resistance chưa đủ cho một đòn đánh hợp lệ. Learned skill/resources/interval/range/LOS/actor states, AI/movement/revive, cross-store atomic resources/death rewards và client migration vẫn là gate chưa hoàn tất. Giữ nguyên luồng game hiện tại đến khi có positive gameplay đầy đủ; không đóng E09 chỉ bằng cách tắt thưởng hoặc bật module chưa hoàn chỉnh.
