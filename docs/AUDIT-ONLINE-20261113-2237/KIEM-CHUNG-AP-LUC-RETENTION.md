# Áp lực retention và phục hồi acquire

Ngày 14/11/2026. Tiếp tục Phase D tại KHAC-PHUC-LICH-DON-RECEIPT.md. Không sửa ngân sách/cadence sản phẩm, không deploy, công tắc online vẫn tắt. Kết quả có cả giới hạn không đạt; không dùng ba dòng PASS để đóng gate tải/cost.

## Phép đo thực sự làm gì

`room-reward-retention-pressure-runtime.mjs` gọi runner sản phẩm từ Node qua binding D1 Miniflare local thật. Khác với phép thử scheduled entry ở phase trước, lượt này lấy metadata từng statement để đo phạm vi công việc của runner. `first()` dùng `all()` cho các câu lệnh một hàng của runner để giữ row/null và lấy metadata; batch tính một API call, cộng metadata các statement.

Mỗi profile có 24 slot mô phỏng, mỗi slot đại diện một lần lịch mười phút. Không chờ cron hoặc tăng Date.now; dữ liệu được đưa vào đã đủ tuổi, đại diện receipt vừa đến hàng chờ dọn. Payload QC có bốn dòng, mỗi dòng 256 ký tự. Không phải game CCU, bốn giờ wall-clock soak hay thử nguồn thưởng nhiều ngày.

Queries dựng fixture, cập nhật EXP fixture và kiểm chứng không nằm trong số đo runner. Sau **mỗi invocation**, kể cả lỗi, kiểm ngay EXP/checkpoint trước khi lượt seed sau có thể ghi đè và che lỗi. Thời gian round-trip được chốt trước các query kiểm chứng; đó là Node/local-D1 elapsed, không phải Worker CPU.

## Kết quả snapshot

| Profile | Eligible đến mỗi slot | Prefix unclaimed ban đầu | Lỗi acquire liên tiếp | Backlog trước drain | Vòng quét trước drain | Invocation drain sau ngừng nguồn đến |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Tải vừa | 200 | 650 | 0 | 0 | 8 | 0 |
| Vượt ngân sách + late claim | 600 | 650 | 0 | 3.051 | 0 | 8 |
| Phục hồi acquire | 200 | 0 | 6 | 0 | 14 | 0 |

Tải vừa dọn đủ 4.800 receipt và hoàn thành các vòng quét. Ở tải 600, tối đa 500 **ứng viên**/invocation không theo kịp: backlog tăng, cursor không vòng lại. Một khoản ở đầu prefix được claim sau khi cursor đã đi qua vẫn bị chậm xem lại trong suốt áp lực. Khi ngừng nguồn đến, tám invocation thêm mới dọn hết 14.401 khoản eligible, gồm late claim; không có mất dữ liệu hoặc thay đổi EXP/checkpoint của fixture.

Trong profile outage, sáu câu acquire bị trigger từ chối liên tiếp; sau khi bỏ trigger, backlog đỉnh 1.200 được dọn hết. Đây là lỗi riêng của maintenance acquire trong mô hình, DB vẫn phục vụ seed/kiểm chứng; không phải toàn D1 mất kết nối hoặc một giờ outage thực.

| Profile | Rows read được trả về | Rows written được trả về | Max API calls/invocation quan sát | p95 runner round-trip local, chỉ lượt thành công |
| --- | ---: | ---: | ---: | ---: |
| Tải vừa | 83.527 | 9.753 | 18 | 110,47 ms |
| Vượt ngân sách, gồm drain | 192.226 | 29.023 | 18 | 123,41 ms |
| Acquire outage/phục hồi | 62.605 | 9.699 | 17 | 128,58 ms |

Đây là tổng metadata của **response thành công**. Statement lỗi không trả metadata nên chi phí read/write/timing của nó không biết; không coi phần đó bằng 0. Cold bootstrap nằm trong profile, nhưng các profile không có cùng hình dạng trang. Các max API calls ở bảng không thay thế biên 23 calls cho đường cold đủ năm trang eligible đã đo ở phase trước. Không suy ra hóa đơn production hoặc năng lực CCU từ bảng này.

## Giới hạn vận hành tìm được

1. Cấu hình hiện tại có trần lý thuyết 72.000 ứng viên/ngày nếu lịch mười phút chạy đủ; đó không phải số receipt xóa bảo đảm. Prefix giữ lại và slot lỗi tiêu băng thông hoặc làm chậm vòng quét. Chưa chứng minh có margin cho lưu lượng thật.
2. Profile acquire quan sát sáu lỗi nhưng `room_reward_retention_job.failures` vẫn 0: chưa lấy lease thì finish không sở hữu token để cập nhật hàng. Phải đối chiếu lỗi scheduled/log, không dùng `failures=0` để kết luận khỏe.
3. Giữ công tắc tắt. Cần đo tốc độ sinh/claim, volume phải giữ, CPU/cost toàn đường ingest/claim/cleanup và thời gian vòng quét trước khi chọn cadence/budget hoặc bật online. Chưa thay số cấu hình chỉ để làm profile vượt tải thành xanh.

## Artifact và độ tin cậy

- `retention-pressure-report.json`: ba profile, từng slot/drain, scope, run ID, fingerprint nguồn/test, trạng thái `profiles-passed`. Trạng thái chỉ mô tả validation sau khởi tạo; phải có process exit 0 và run ID hiện tại, không dùng file cũ một mình để kết luận.
- `retention-pressure-runtime.log`: ba dòng PASS, exit 0 trên bản xuất riêng Git index, không mang ba file chat khác đang sửa.
- `retention-pressure-verification.json`: report/log hash, cả ba summary khớp log, mọi fingerprint khớp file hiện tại; run ID `aecff932-400b-4839-ae6e-65bd5e9e7bda`.
- Hai bộ liên quan job/retention tiếp tục đạt 14 + 12 nhóm trên snapshot. Review mã/JS/database đã rà tracer và giới hạn diễn giải; đã bổ sung kiểm mỗi invocation theo góp ý tránh fixture che lỗi.

Lệnh tại gốc dự án, với AUDIT_TOOL_MODULES trỏ thư viện local và AUDIT_RETENTION_REPORT trỏ file báo cáo mong muốn:

```powershell
node --import ./backend/test/register.mjs backend/test/room-reward-retention-pressure-runtime.mjs
```

Runtime đã dispose và thư mục D1 riêng đã dọn. Gate outage dài, scheduler crash giữa từng bước, CCU/cost/cutover và các mục quyền combat/asset/secrets/build cuối vẫn mở.
