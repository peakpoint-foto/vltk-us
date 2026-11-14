# E09 B15 — DirectAddExp signed64

Baseline GREEN20cd8b0; REDce2df3d (JS0/8, Python3errors vì chưa có implementation). Phase này bổ sung phép chuyển field EXP và yêu cầu LevelUp/sync theo server1, chưa ghi nhân vật, gọi callback hay cấp thưởng. E09 và goal tổng thể vẫn OPEN; chưa deploy production.

## Nguồn chuẩn

Chỉ đọc server1/jx_linux_y, SHA2560d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900. Không chạy native engine. Extractor tools/audit/native_pve_direct_exp.py pin hai hàm:

| Hàm | Địa chỉ | Bytes | SHA256 |
| --- | --- | --- | --- |
| DirectAddExp(INT64) | 0x80c95e0 | 607 | f02e9589054cbaf9438c783c7b6c87bba997517ad280117e824d19251f82ae37 |
| LevelUp(int bUp) | 0x80c8f30 | 1540 | 1643d2068029ae91566a674effbb32b82a2c8aa5a4083332ab53d44cebfae1b6 |

DWARF xác nhận KPlayer.m_nExp0x25c70/m_nNextLevelExp0x25c78 và delta nExp đều signed8bytes; KPlayer.m_nIndex0x20404 nối KNpc.m_Level0x20 signed4bytes. LevelUp tham số bUp không phải số cấp. Evidence native-direct-exp-evidence.json SHA256630d86a5ce7e548cedf381e17ef8b18ffd8bcce78b31793c83775a6b8af410b3; generate/check tái tạo đúng. Extractor kiểm engine hash trước/sau, output trong worktree và stale evidence; test dọn file tạm.

## Hành vi đã port

backend/src/pve-native-direct-exp.js bắt buộc BigInt signed64 cho EXP hiện tại, ngưỡng cấp kế và delta; level phải int32. nativeExpDeltaFromInt32 là chuyển đổi rõ ràng từ delta native int32. Không ép Number/string, không sửa input.

- Delta dương, level>199 và EXP hiện tại không âm: return ignored, không sync.
- EXP hiện tại không âm: so delta với wrap64(next-old), cap trên về next khi vượt; ngược lại cộng64.
- EXP hiện tại âm: so delta với wrap64(-next-old), cap dưới về wrap64(-next) khi thấp hơn; ngược lại cộng64. Không áp cap trên đối xứng: old=-300,next=1000,delta1500 cho1200 trước callback.
- Sau nhánh, clamp dưới wrap64(-next); level>199 và kết quả dương thì đưa về0. Không xoá EXP âm.
- candidate>=next yêu cầu LevelUp(bUp=1), còn lại yêu cầu sync opcode0xc6+8bytes EXP (length9). Delta0 vẫn đi qua xử lý và có thể yêu cầu LevelUp. Helper không thực hiện các tác dụng này.

API giữ wrap signed64 ở từng phép toán, bao gồm extrema. Ngưỡng next không được tự giả định luôn dương trong helper số học; adapter dùng bảng chuẩn phải xác nhận domain riêng.

## Kiểm chứng và review

- JS8/8: ordinary/debt/asymmetric upper/carry/unsafe Number/max-level/zero/extrema/input errors.
- Python3/3 với22,000 low/high32 carry/borrow oracle cases độc lập; source/DWARF/type/call opcode và guard/check/cleanup đạt.
- JS reviewer tự kiểm8tests và201,024 transition bằng oracle độc lập; Python reviewer tự chạy3tests/22,000cases và tái tạo evidence; cả hai duyệt, không finding còn lại trong phạm vi phase.
- Hồi quy selfEXP11/EXP8/distribution8/contribution8/resources7/damage8/resistance5/hit4/action14/owner11 đạt. Admission runtime25/25 với Worker/auth/D1/DO và restart thật đạt. Tổng JS gồm B15:117checks; Python3 thêm22,000oraclecases. Không có route/UI mới nên không thêm browser test cho helper chưa tích hợp.
- E09 probe còn OPEN: zone19/template11/level30 không actor/hit vẫn nhận195EXP+118lượng. Zone319/template588/level200 không tái hiện. Probe exit0 chỉ là tái hiện thành công lỗ hổng; không chứng nhận đã sửa. Logs current-b15-*.

## Hand-off và phần tiếp theo

Chưa nối helper vào handler. hero.exp, các writer EXP nhiệm vụ/sự kiện, serialization, debt/cấp ở client và callback cần chuyển đồng bộ trước activation; JSON Number không biểu diễn đủ signed64. Không được âm thầm làm tròn hoặc reset debt.

Tiếp tục đọc/port LevelUp, Add120SkillExp, partner AddCurExp, team AddExp và thứ tự đọc lại state sau callback. Runtime FPU profile, quyền actor/action, death receipt dùng một lần, atomic participant rewards, skill/resource/range/LOS, AI/revive và gameplay browser đầy đủ vẫn là gate. Giữ tuyến preview tắt và goal active; chưa deploy production.
