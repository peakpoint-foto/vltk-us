# F20 — gom ghi hiện diện và giữ xác nhận theo request

Ngày 14/11/2026, nhánh audit/sn-mcv-combat-budget. Tiếp nối F19 5cb98b2. Chưa deploy remote; staging do luồng kia phụ trách. Toàn goal giữ nguyên, không thay mục tiêu tải100 hoặc các gate combat/không gian bằng tiêu chí nhỏ hơn.

## Bằng chứng trước sửa

Profile eecb2193 của F19 failed ngay vòng đầu. INSERT online có100 lời gọi, tổng thời gian chờ đo tại phương thức472397ms, max4773ms; SELECT actor room98 lời gọi tổng346ms. Tổng thời gian phương thức có chồng lấn giữa request, không phải wall-clock hoặc hóa đơn D1. Đây là điểm cần giảm round-trip, chưa chứng minh nguyên nhân duy nhất của timeout.

Đọc qc-storage xác nhận sản phẩm đã diff rows trước put. Ca đo mới giữ100 actor fence: lần đầu100put, đổi một fence chỉ thêm1put, no-op không thêmput. Không sửa storage thành một kiểu delta khác dựa trên giả thuyết sai rằng mọi hàng đều bị ghi lại.

online phục vụ admin/bạn bè/tìm nhân vật soi đồ và gợi ý phòng khi quản trị đóng kết nối. Soi đồ còn đọc srv.vt mới, session/combat/thưởng có validator riêng. Phase giữ hợp đồng await ghiOnline, không chuyển sang fire-and-forget.

## Thay đổi sản phẩm

online-write-batch.js chỉ gom metadata online độc lập theo DB binding, tối đa16job/lô. Không đưa character, receipt, kho hoặc CAS vào lô này. Đủ16thì chạy ngay; request có nhịp kiểm/flush5ms, khi còn chờ chuẩn bị schema/statement thì kiểm50ms. Mỗi caller giữ waitUntil và deadline cấu hình30s riêng.

Hàng chờ chia sẻ trạng thái job: preparing/ready/writing/done/failed, statement và lỗi. Không lưu resolve/reject của request khác trong hàng đợi. Commit chỉ đổi state; timer của chính caller mới resolve/reject Promise của caller đó. Timer được đăng ký trước chuẩn bị schema bất đồng bộ. Hết hạn đóng job; chuẩn bị đến muộn không được enqueue. Không có context thì vẫn await ghi trực tiếp và kiểm acknowledgement.

ghiOnline dùng throttle60s per DB thay Map UID chung cả isolate. Khi lỗi, chỉ xóa reservation đúng job thất bại; job cũ không được xóa reservation mới. Lỗi online vẫn không làm hỏng nhịp thưởng như hợp đồng cũ, nhưng ghi log mã ổn định online-write-failed và phân biệt ack/timeout/storage, không log giá trị bind.

luc lấy từ thời gian server lúc nhận, UTC dạng YYYY-MM-DD HH:mm:ss.SSS. UPSERT chỉ cập nhật khi luc hiện tại NULL hoặc <= luc mới; ghi cũ về chậm không ghi đè thông tin mới. Timestamp bằng nhau vẫn last-writer-wins, không có lời hứa tổng thứ tự mạnh hơn. Không đổi schema; legacy datetime('now') không có milliseconds và các reader datetime/Date.parse hiện tại vẫn đọc được.

## Lỗi native trong quá trình triển khai

RED99fc477 tái hiện40write thành40D1run riêng, cache lỗi chặn retry, cache UID lẫn DB và ghi cũ về chậm ghi đè bãi mới. RED2054191 bổ sung native cold40: các biến thể chia sẻ callback Promise chỉ lưu32/33hàng rồi timeout phần còn lại dù unit Node xanh. Tạo thêm timer đơn thuần chưa giải quyết được; diagnostic warm cũng failed. Không dùng chế độ warm để công bố PASS.

[Tài liệu Cloudflare về lỗi execution context](https://developers.cloudflare.com/workers/observability/errors/) giải thích I/O gắn với từng invocation và rủi ro chia sẻ I/O sai context. Dấu vết local của phase cho thấy cách đánh thức phần chờ giữa request là một vấn đề cần tránh; đây là suy luận từ thử nghiệm, không tuyên bố đã xác nhận lỗi upstream của platform. Bản cuối dùng trạng thái dữ liệu và phần chờ do từng caller tự hoàn tất; cold native đã đạt.

RED622fdbd chặn một biên khác: rejection undefined phải là lỗi, không được bị kiểm truthy rồi nhận thành ACK thành công. Bản cuối phân biệt trạng thái failed rõ ràng cho cả lỗi chuẩn bị và lỗi batch.

## Kiểm chứng

- online-write-batch.mjs:8nhóm — gom40write, throttleperDB, throttle60s, lỗi cho retry, fallback không context vẫn chờ, ghi cũ về chậm, metadata ACK hỏng/0change, token fence lỗi cũ và rejection falsy.
- online-write-deadline.mjs: deadline30giây thực trong Node, không fake clock hoặc rút ngắn; sau reject, chuẩn bị cũ đến muộn không được ghi khi job mới flush. Đây không phải kiểm native client-abort.
- qc-storage16nhóm, gồm100actor dirty-row; PUT8, committed presence13, session security6, soi đồ10 và quản trị6 đạt.
- Native component khởi động lạnh40request đồng thời: kiểm UID phản hồi riêng, đủ40row, mỗi batch<=16và tổng lời gọi<40; inject lỗi16write không để lại hàng, gỡ lỗi rồi cùng UID retry ngay thành công. Bản cuối đạt, không dùng debug/warm shortcut. Lượt cuối gồm hai batch16, một batch1 và một batch7 do thời điểm hoàn tất chuẩn bị khác nhau.
- Native committed presence3nhóm đạt: chỉ phát vị trí đã commit, lỗi D1 không đổi receipt/presence và recovery nhận EXP một lần. Các tiến trình native hoàn tất dispose/exit0.
- Review code/JS/SQL đã kiểm batching, vòng đời request, điều kiện UPSERT và reader timestamp. Native abort/cancellation chưa được chứng minh bởi các ca cold burst hoặc Node deadline; giữ gate tương ứng mở.

Coverage helper trên đúng bản cuối: line100%, branch93,75%, function93,75%. Native component bundle SHA256 `a12d3748c20f5d7ffa152250d85e4e6143a14fc9ac03fbeaf27927660716d2fb` là entry test riêng; bundle sản phẩm dùng native presence SHA256 `7ef44d67abd6c365773a8ea4e6360ae9e6d2990e9b0fffec9f819ec00967c220`. Log E:/ALL JX/NEWEST/.audit-release/tmp/f20-online-native-release.log; các tiến trình đã terminal.

## Profile100 trên bản cuối

Report `presence-load-9f54b73e-4ac1-4c5f-9825-8d627ee910ee.json` status FAILED, 9vòng/60.596,21ms; pulse900mẫu p95=6.010,93ms, WS900mẫu p95=3.038,56ms. Kiểm bổ sung ở vòng đầu đòi đúng100online row đã được acknowledge, và đạt100. Không được tăng deadline hoặc dùng9vòng thay yêu cầu60vòng/1Hz.

100cập nhật online đã gom thành7lời gọi D1batch:6batch16và1batch4. Tổng thời gian phương thức batch đo được1334ms/max208ms, là số cộng của các lời gọi có thể chồng lấn, không phải wall-clock toàn pha. Số SQL statement/hàng vẫn100; không tuyên bố giảm tương ứng hóa đơn rows-written hoặc đã đạt capacity.

Bundle profile có instrumentation SHA256 `670939e9c6f906c4cd5571976800e75daeeb2f561f59a833fc08baf6ac4da226`. finally/dispose hoàn tất, tiến trình exit1 do số vòng không đạt. Đây là bằng chứng tải chưa đạt và phần round-trip online đã giảm, không phải kết luận mọi nguyên nhân timeout đã xử lý. Cần tiếp tục đo các read/transaction/queue trong room trên snapshot sau hợp nhất; máy còn các công việc khác nên không quy mọi chênh lệch latency chỉ cho phase này.

## Hand-off

Luồng staging lấy online-write-batch.js, solieu.js và hunk truyền c.ctx trong nhip.js cùng nhau. Giữ các hunk NPC/revive/UI của luồng kia. Bản kiểm xuất từ Git index ở E:/ALL JX/NEWEST/.audit-release/combat-2825d01, tên lịch sử không phải commit cuối. Không deploy online-write-entry.mjs hoặc các entry inspector/profile.

Sau hợp nhất, dựng artifact mới với source commit/hash/version; kiểm lượt đầu sau cold start với số người không chia hết16, mỗi người có đúng online row trước khi pulse hoàn tất, lỗi D1 cho retry và dữ liệu ghi cũ không ghi đè dữ liệu mới. Chạy soi đồ/bạn bè/admin và revoke theo đúng version edge. Không chỉ nhìn response200 vì ghiOnline cố ý không làm hỏng gameplay khi telemetry lỗi.

Rollback riêng F20 khôi phục call-site nhip và solieu/helper tương thích, giữ schema/lịch sử online; không hoàn tác cả nhánh hoặc xóa receipt/fence. Timestamp có milliseconds không cần xóa/đổi bảng khi rollback. Không khôi phục biến thể callback chia sẻ đã failed native chỉ vì unit xanh.

Tiếp tục kiểm cơ chế chờ ghi nhân vật bằng native matrix riêng và đo latency D1/transaction trong room để tìm phần còn lại của tải100. Không bỏ actor fence/CAS/receipt hoặc tăng deadline profile để đạt số vòng. Public transition/bootstrap/legacy/cổng, AI quái, quyền chiêu/tầm đánh, outage/cost/retention và artifact cuối còn phải hoàn tất theo tài liệu gốc. Goal vẫn active.
