# E09/B7 — Phép kiểm trúng theo server1

Baseline f26c04d; RED d96ca38 có3ca thất bại/1ca invalid-input đạt do stub từ chối mọi input. Phase bổ sung bằng chứng native và hàm tính nội bộ; không mở attack hoặc đổi cân bằng client/legacy reward. Nhánh audit/online-economy-replay, chưa deploy.

## Bằng chứng nguồn

tools/audit/native_pve_hit.py chỉ đọc ELF server1, không chạy game native. Ghim engine SHA256 0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900 và hàm KNpc::CheckHitTarget tại0x80951b0,183byte, SHA256 d34b944ff744d32fe6d9c600eddfe9b5fbba995c0e87694be7e7f336b23c8152. DWARF từ đúng CU KNpc.cpp xác nhận tham số this/nAR/nDf/nIngore, tránh đoán tên từ registers.

native-hit-evidence.json lưu toàn bộ lệnh và tên target g_Random; SHA256 f6c1cead551d8fcf664f58c96bb3c49e0e03062a687a6db6bb8d1e4106adbccc. Công cụ từ chối engine không biết, kiểm lại hash cuối extraction, kiểm output thuộc worktree và hỗ trợ --check. Câu lệnh:

    python tools/audit/native_pve_hit.py --engine "E:/ALL JX/NEWEST/server clone/server1/jx_linux_y" --check

## Quy tắc đã chứng minh

- AR âm: miss ngay, không gọi RNG.
- AR không âm nhưng defense âm: ngưỡng95.
- Defense không âm: nhân signed32 (100-ignoreDefense) với defense, giữ32bit thấp rồi chia100 theo kiểu cắt về0. Cộng AR với defense đã giảm, cũng giữ signed32.
- Mẫu số bằng0: ngưỡng50. Nếu khác0: nhân AR×100 bằng imul32, chia signed theo mẫu số rồi kẹp5..95.
- g_Random(100) trả draw0..99; trúng khi percent>draw. Roll đúng ngưỡng là miss.

backend/src/pve-native-hit.js giữ đúng các phép toán này, từ chối input ngoài int32 và kết quả RNG không phải số nguyên0..99. RNG phải do server cung cấp; không nhận lời khai hit/crit từ client.

Current client hitPercent(0,0) cũng trả50. Sai lệch còn lại gồm ratio chưa cắt phần lẻ (100/200 cho33.333… thay vì33), AR âm và defense âm không có cùng nhánh native. Không quy kết khác biệt zero/zero khi hai bên đã giống nhau. Hai vector overflow ban đầu trong fixture được sửa sau khi đối chiếu phép imul/div độc lập: (INT_MAX,INT_MAX,0)→5 và (1,INT_MAX,0)→50. Không lấy công thức JS số thực làm chuẩn cho x86.

## Kiểm chứng và handoff

- JS4/4: nhánh đặc biệt, ngưỡng nguyên, signed32 overflow, input/RNG sai và kiểm đầy đủ100draw cho từng ngưỡng5/33/50/95.
- Python4/4: function/DWARF/call target thực, input đổi trong extraction, output guard/stale file và3.728trường hợp đối chiếu JS với oracle integer độc lập dùng ctypes và chia số nguyên. Không thực thi mã máy native trong oracle.
- JS reviewer tự chạy100.000trường hợp với oracle BigInt, duyệt. Python reviewer tự chạy4ca/3.728oracle, duyệt. Hồi quy action14/14 đạt; logs current-b7-*.

Hàm mới chưa nối vào executor, client hoặc public action route. Cần tiếp tục CalcDamage/kháng/trạng thái/interval/range, nguồn NPC stats và tài nguyên người chơi trước khi tích hợp đòn hợp lệ. Phiên stream không phải bằng chứng đã gây sát thương. Death/reward nguyên tử, client migration và positive gameplay còn mở; E09 kill-only minting chưa đóng.
