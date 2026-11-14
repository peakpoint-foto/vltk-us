# E09/B3 — Bằng chứng HP theo server1

Nhánh audit/online-economy-replay; checkpoint RED 1b62913. Phạm vi này bổ sung bộ trích xuất và kiểm chứng nguồn HP, chưa thay đổi runtime PvE hoặc phát thưởng. E09 vẫn mở. Ba chỉ đạo gửi nhầm về ưu tiên bản đồ/NPC và kết thúc chuỗi nhiệm vụ đã bị hủy; goal audit online/kinh tế giữ nguyên.

## Nguồn và kết quả

tools/audit/native_pve_hp.py đọc server1 ở chế độ chỉ đọc, kiểm SHA của ELF, hàm KNpcTemplate::InitNpcLevelData, bảy script Lua, npcs.txt, manifest placement, 37 asset placement và mob-hp.json hiện hữu. Công cụ chỉ nhận các dạng công thức đã đối chiếu; công thức lạ, tham số không hợp lệ hoặc nguồn thay đổi đều dừng trước khi ghi output. Legacy HP được parse và hash từ cùng một buffer, sau đó kiểm lại file trước ghi để tránh ghép bằng chứng từ hai phiên bản nguồn.

Năm template thiếu trong bảng HP hiện hữu bao phủ 302 placement ở năm zone. Animal, standard/task, mobei và makeboss dùng các công thức khác nhau: bảng theo cấp với ngưỡng nhân khác nhau, hằng số và hàm bậc hai. Không dùng HP ước lượng hoặc thay tất cả bằng một công thức theo cấp.

| Template | Zone | Cấp hiệu lực từ policy native | HP |
|---|---|---|---|
| 44 | 224 | 85 | 20.420 |
| 63 | 2 | 90 | 25.800 |
| 539 | 41 | 45 | 1 |
| 544 | 179 | 25 | 420 |
| 673 | 341 | 95 | 25.000 |

Các cấp trên đã tính policy map native; không lấy trực tiếp cấp thô trong record nếu map bật levelAuto. Script tasknpc nhận Param3=22500 nhưng không dùng tham số đó làm HP ở cấp25.

ELF server1 có SHA256 0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900. Hàm được kiểm có SHA256 0a62fc5184927d64bc29d9fb9edc22ffd25ad2523a87c6a69d2abd17dbac8073, tại 0x080b8fb0, dài6223byte. Engine đọc tham số float32 trước khi truyền sang Lua; kết quả nguyên được nhân LifeParam, chia100, cộng hằng float32 0.10000000149011612 rồi cắt phần thập phân. Nếu kết quả bằng0, engine đặt100. Bộ trích xuất hiện chỉ hỗ trợ LifeParam=100 đã xác nhận cho các placement liên quan; không suy diễn chính sách phần trăm khác.

Output native-hp-evidence.json lưu rawLife và HP cấp1..200 cùng nguồn và cửa sổ lệnh engine; SHA256 03eba6a5e7b7fb3dda0ccbf7c634c61849270f4c16cd0ffccc58ffa57c738997.

## Kiểm chứng

- python backend/test/native-pve-hp.py: 10/10 đạt, gồm ngưỡng cấp, float32, hàm bậc hai, zero→100, nguồn lạ và thay đổi nguồn giữa lúc compile. Regression thay legacy HP xác nhận không ghi output.
- python tools/audit/native_pve_hp.py --server-dir "E:/ALL JX/NEWEST/server clone/server1" --check: đạt; 5template/302record/5zone, output khớp nguồn hiện tại.
- Chạy riêng các hàm Lua nguồn bằng interpreter hiện hữu ở worktree gốc, chỉ đọc: 5template × 5series × 200cấp = 5.000 kết quả rawLife khớp. Interpreter được ghim SHA ab8d9306da668e064ff3d0dd6f2bd9d9c4cc4b86601fa8e0de3732c29a73ea0a; script include được kiểm SHA theo output trước khi chạy. Không chạy executable game native.
- Python reviewer đã duyệt sau khi sửa lỗi provenance của legacy HP và tự chạy lại 10ca. Logs current-native-hp-* giữ kết quả.

## Handoff

Chưa đưa năm profile này vào catalog/runtime; admission hiện hữu vẫn từ chối template thiếu HP. Bước tiếp theo cần test RED cho năm zone, ràng buộc hash nguồn khi build/admit và xử lý world dùng nguồn cũ, rồi mới tích hợp profile đã kiểm. Giữ nguyên fallback legacy trong phạm vi bằng chứng này.

E09 chưa đóng: probe legacy đã xác nhận có thể nhận195EXP+118lượng ở map19/template11/cấp30 mà thiếu actor/action/death có thẩm quyền. Cần hoàn thành action/HP/death, commit thưởng nguyên tử và chuyển client sang hợp đồng đó, kèm kiểm gameplay hợp lệ. Checkpoint này chỉ ở local, không deploy production.
