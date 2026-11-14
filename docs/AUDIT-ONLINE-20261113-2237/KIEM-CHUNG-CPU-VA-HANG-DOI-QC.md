# F24 — đo CPU native, chưa kết luận nguyên nhân tải

Ngày14/11/2026, nhánh audit/sn-mcv-combat-budget, tiếp nối702ddc1. Phase này chỉ thêm công cụ kiểm local, không sửa sản phẩm và không deploy staging. Goal tổng active; luồng kia tiếp tục phụ trách staging.

## Điều cần phân biệt

F23 cho thấy QCwaitmax5703ms và claim cũng tăng khi snapshot được gom. qcEvent chụp state, serialize/so sánh hàng và đọc actor trong hàng đợi. Thấy những hàm này trong source không chứng minh chúng là nguyên nhân chính. Đồng hồ Worker trong đoạn CPU đồng bộ không đủ để phân biệt CPU với I/O nên thêm phép lấy mẫu V8 thực trong workerd.

## Công cụ và giới hạn

`backend/test/native-cpu-profile.mjs` lấy inspector URL từ đúng Miniflare instance, khám phá target có ID chính xác core:user:presence-load, kiểm host/port của WebSocket khớp inspector local. Bật Profiler.enable, interval1000microsecond, start/stop và đóng socket. Discovery fetch/body, mở socket và lệnh đều có hạn10s; HTTP lỗi bị từ chối. Không chọn outbound/cache/internal worker thay target ứng dụng khi không thấy target đúng.

`PROFILE_CPU=1` yêu cầu PROFILE_LOAD. Inspector port ngẫu nhiên chỉ bật khi dùng lựa chọn này; đây là công cụ Node của harness local, không nhập vào entry sản phẩm. Bắt đầu sau setup100player và reset SQL; kết thúc sau thu SQL và trước assert cadence hoặc trong finally khi lỗi. Vì vậy cửa sổ có thêm ít thao tác thu số liệu, không chỉ vòng gameplay. Raw .cpuprofile và summary được ghi trước dispose; lỗi profiler không được báo thành bài đạt.

Summary cộng trọng số timeDeltas theo sample/frame; self khác inclusive. Cùng function/url/line lặp đệ quy chỉ tính inclusive một lần mỗi sample. Không cộng các hàng inclusive với nhau vì có quan hệ cha/con. Frame thiếu tên/source bị gộp theo khóa đó, không có nghĩa đây là một hàm ứng dụng đã nhận diện. Profiler và instrumentation có overhead; không dùng lượt này để chứng minh capacity/throughput cải thiện. Không bảo đảm lấy mẫu giải thích được toàn CPU/native/host/D1 emulation hoặc mọi thời gian chờ.

## Bằng chứng

- `native-cpu-check.mjs` kiểm fixture HTTP trả header200 và một phần JSON rồi treo: discovery thực sự bị abort sau hạn10s, kết nối server được dọn. Sau đó khởi workerd thật, bật/dừng profiler, thấy frame burn và sample có trọng số. Synthetic recursion kiểm inclusive100us, không nhân đôi thành200us. Chạy cuối exit0; instance đã dispose.
- `pulse-trace-check.mjs` vẫn đạt, giữ hooks/source drift và vòng đời active records.
- JS review xác nhận hạn discovery bao cả body, HTTP lỗi bị từ chối, summary và opt-in không đổi luồng mặc định; không còn phát hiện cần sửa. Reviewer đọc tĩnh, native checks do chat chính chạy.

Report `presence-load-81acda8c-a0a4-406a-9015-b097dcae09fa.json` và raw `presence-load-81acda8c-a0a4-406a-9015-b097dcae09fa.cpuprofile` (283.902bytes). Instrumentation bundle SHA256 `118c3e6bfaa93c8816451a64a88eb0a62ae59e9bd301d95049646198aae8b141`, khớp F23 cuối vì CPU capture nằm ở harness Node, không đổi Worker bundle.

100người,10vòng/65.200,45ms,1.000pulse và1.000WS. CPUwindow65.673.747us,25.872samples. Bài FAILED yêu cầu60vòng/1Hz, không phải bằng chứng tải đạt. Harness đã dispose và kết thúc exit1. Không suy ra finalLeaseCount0 từ nhánh thất bại.

| Frame/nhóm | Trọng số mẫu |
| --- | --- |
| Không tên, không source | self44.560.549us (~67,9% cửa sổ) |
| idle | self3.225.979us |
| D1 _send | inclusive3.942.343us |
| qcEvent callback | inclusive3.054.773us |
| capture2 | inclusive960.151us |
| save | inclusive1.980.024us |
| rowsOf2 (nằm trong save) | inclusive971.881us |
| GC | self371.062us |

capture/save có chi phí nhưng dữ liệu này chưa cho phép kết luận bỏ/ghép chúng sẽ đạt1Hz. Đặc biệt nhóm không tên/source chiếm phần lớn, chưa được quy thuộc CPU/native/chờ của runtime. Không sửa quyền đọc actor sau queue, snapshot fence, checkpoint hoặc giao dịch thưởng từ suy đoán. Không gọi đây là CPU bottleneck đã giải quyết.

## Chạy lại và bàn giao

Chạy từ root WEB VERSION hoặc checkout-index đã tách thay đổi luồng khác; dùng tooling local đang có:

```powershell
$env:AUDIT_TOOL_MODULES='C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules'
$env:TEMP='E:/ALL JX/NEWEST/.audit-release/tmp'
$env:TMP=$env:TEMP
node backend/test/native-cpu-check.mjs
node backend/test/pulse-trace-check.mjs
$env:PROFILE_LOAD='100'
$env:PROFILE_CPU='1'
node --import ./backend/test/register.mjs backend/test/presence-load-runtime.mjs
Remove-Item Env:PROFILE_CPU
Remove-Item Env:PROFILE_LOAD
```

Không bật inspector trong triển khai; chỉ production entry và manifest phát hành đúng thế hệ mới được luồng staging đưa lên. Rollback công cụ: bỏ PROFILE_CPU hoặc revert phần harness/native-cpu files; sản phẩm/D1/DOstate không đổi. Không xóa receipt/fence để rollback phép đo.

Gate tải100 còn mở. Khi đo tiếp cần đối chiếu host/runtime/internal D1 hoặc artifact edge do luồng kia quản lý, không quy toàn bộ độ chậm Miniflare cho game. Song song, tiếp tục bước2b/3 trong THIET-KE-QUYEN-VI-TRI-VA-TAM-DANH.md: quyền chuyển bãi công khai/bootstrap/legacy/cổng vẫn thiếu, rồi AI server và client dự đoán/reconcile/tầm đánh. Việc đo CPU này không thay thế các yêu cầu đó, và không đóng goal tổng.
