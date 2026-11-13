# Dừng đột ngột cho QC và MCV

Ngày 14/11/2026. Tiếp nối KIEM-CHUNG-DUNG-DOT-NGOT-SN.md; goal còn active, chỉ kiểm local.

Mở rộng harness `backend/test/sn-crash-runtime.mjs` bằng `--kind=qc`, `--kind=mcv`, giữ mặc định SN và thêm `--kind=sn`. Không sửa mã sản phẩm. Mỗi lượt dùng bốn tiến trình Node/workerd, cùng thư mục D1/DO riêng; dừng cưỡng bức ba cây tiến trình tại các checkpoint đã xác nhận, không gọi dispose trước dừng. Các giới hạn timeout và kiểm PID/thư mục tạm vẫn được giữ.

## Yêu cầu và bằng chứng

| Phạm vi | Điều kiểm tra sau restart |
| --- | --- |
| Cả QC/SN/MCV | Kill đã commit trong khi trigger D1 từ chối publish; sau dừng, alarm tự publish một receipt mà không có HTTP/WS đánh thức phòng. EXP vẫn 0 trước claim. |
| Cả QC/SN/MCV | Dừng lại sau receipt và sau claim; nhịp chỉ cấp EXP một lần, chỉ một receipt và cuối cùng đã claim. |
| QC | Quái chết vẫn bị loại khỏi cả danh sách và HP, sequence không quay về 0; sinh quái tiếp theo nhận ID lớn hơn. |
| MCV | Nhập snapshot legacy có HP còn 12.345; sau import đổi nguồn D1 thành fixture lỗi. Sau mỗi restart, quái đã chết vẫn HP 0/cờ hạ quái, nguồn legacy giữ nguyên và không ghi đè DO đã commit. |
| SN hồi quy | Đợt, deadline, người hạ và quota cá nhân một con không đổi; thiếu số đợt/deadline ở snapshot ban đầu làm test fail. |

Lệnh kiểm tại thư mục dự án, với `AUDIT_TOOL_MODULES` trỏ thư viện Miniflare/esbuild đã cài:

```powershell
node backend/test/sn-crash-runtime.mjs --kind=qc
node backend/test/sn-crash-runtime.mjs --kind=mcv
node backend/test/sn-crash-runtime.mjs --kind=sn
```

Log từng lượt: combat-crash-qc.log, combat-crash-mcv.log, combat-crash-sn.log. Đây là kiểm runtime thật có D1/DO local và kill cây tiến trình, không phải giả lập bằng gọi dispose.

Đã chạy cả ba trên bản xuất riêng từ Git index: mỗi lượt năm dòng PASS/exit 0, tổng chín cây tiến trình bị dừng cưỡng bức và ba tiến trình kiểm cuối đóng có trật tự. Bundle 2.598.425 byte, SHA256 `3c2a21a33ff23e48acd2abc688d19b0ce242d5454b334c7843dbdf975dbef2cc`; không chứa ba file chat khác đang sửa. Hai reviewer độc lập không có phát hiện cần sửa trong phần mở rộng. Log lưu là lần chạy snapshot này, không phải lần chạy working tree có thay đổi chat khác.

## Giới hạn

Không chứng minh ngắt giữa transaction đang chạy, mất điện hoặc hỏng ổ đĩa; chưa kiểm đợt nhiều kill/contributor hoặc outage dài trong harness này. MCV public payload không có số đợt/deadline: không dùng so sánh hai giá trị thiếu để tuyên bố giữ deadline; kiểm lưu/khôi phục deadline MCV nằm ở bộ storage riêng. Quyền skill/vị trí/phạm vi, retention, tải/chi phí, lifecycle phòng khác, secrets và build/manifest/gate online vẫn mở.
