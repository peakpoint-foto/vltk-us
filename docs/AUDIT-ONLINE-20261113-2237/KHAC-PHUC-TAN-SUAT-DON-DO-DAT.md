# Giới hạn tần suất dọn đồ đất

## Phạm vi

Tiếp sau profile 100 ở PROFILE-100-VA-KE-HOACH-DON-DO-DAT.md. Đường nhịp Phong trước đây chạy một DELETE giới hạn 100 dòng mỗi request, kể cả không có đồ hết hạn. Chỉ giảm phần ghi dọn dư thừa; danh sách đồ, nhận đồ và transaction tài sản vẫn kiểm hạn dùng như trước.

## Cách thực hiện

`cleanupExpiredGround(db)` trong dat-ben.js giữ thời điểm qua WeakMap theo binding DB trong isolate. Nhịp đầu đặt chỗ cho cửa sổ 1.000 ms trước khi chờ D1. Nhịp khác trong cửa sổ bỏ qua DELETE, vẫn đọc SELECT đồ theo zone và expires > thời gian hiện tại. Mỗi lượt được chạy vẫn xóa tối đa 100 dòng expires <= thời điểm bắt đầu.

Không chia sẻ promise giữa request, không có timer nền. Khi DELETE lỗi, caller nhận lỗi và đặt chỗ của đúng lượt đó được xóa để retry. Lượt cũ thất bại sau lượt mới không được xóa đặt chỗ mới. Đồng hồ quay lui cho phép mở cửa sổ mới, tránh chặn dọn quá lâu. Không dùng cơ chế này làm khóa phân tán; isolate/DB object mới có thể dọn ngay.

Không đổi schema. Index expires hỗ trợ chọn trang dọn; index (zone,expires) hỗ trợ danh sách còn hạn. SQL nhận đồ vẫn kiểm expires > now trước transaction có DELETE và chanNT. Nếu dọn thắng cuộc đua, nhận đồ không xóa được hàng và toàn transaction tài sản rollback.

## Bằng chứng

- `ground-cleanup.mjs`: RED khi helper chưa tồn tại; sau sửa đạt burst 100 yêu cầu cùng thời điểm chỉ một lượt dọn, trang tối đa 100 dòng, đồ sống được giữ, đồ hết hạn chưa xóa không xuất hiện, phân lập binding, retry lỗi, đồng hồ quay lui và lượt cũ thất bại không phá lượt mới.
- `durable-ground.mjs`: 10 ca đạt. Thêm ca tạo hàng hết hạn sau lượt dọn, gửi nhịp trong cùng cửa sổ: hàng vẫn còn trong DB nhưng không hiện trong snapshot và không thêm vào túi khi nhặt. Các ca rollback/race nhận đồ và mã quà vẫn đạt. Kiểm expiry cũ dùng đồng hồ có kiểm soát.
- Review JavaScript và SQL không phát hiện blocker; giới hạn scope theo binding/isolate được giữ rõ. Review JS ban đầu chạy 9 ca durable-ground, ca thứ 10 được bổ sung và chạy sau đó.

Runtime trên snapshot xuất Git index ở ổ E: inventory-runtime 12 ca và ws-runtime 15 nhóm đạt, exit 0 và đã dispose. Fixture inventory-runtime trước đó bị ignore nên không có trong export đầu; lần gọi đầu báo thiếu file, sau khi sao chép đúng fixture vào export đã chạy đủ 12 ca. Fixture được đưa vào commit phase để tái lập kiểm chứng. Không dùng working tree có sửa NPC của chat khác làm nguồn Worker.

Profile sau sửa: `presence-load-7fc828c5-13de-41a8-8991-4a7250fb2116.json`, SHA256 bundle `1411027a1fdb03b85f8528560210bb82ab406bff16b32b07718c65889bd9c623`. 100 người, 37 vòng/60,101 giây, nhịp p95 1.906,13 ms, WS p95 238,30 ms; failed, exit 1, đã dispose. Có 39 DELETE cho 3.700 nhịp, trung bình chờ API DELETE 6,33 ms. Baseline profile có 3.900 DELETE/3.900 nhịp/39 vòng. Số ghi dư thừa đã giảm, chưa chứng minh cải thiện throughput; không dùng khác biệt một lần đo để kết luận nguyên nhân về độ trễ.

Chưa deploy; luồng kia phụ trách staging. Goal và gate tải còn mở.

## Giới hạn và bước tiếp

Một binding hoạt động liên tục có thể dọn tối đa 100 dòng mỗi giây; lỗi, isolate ngủ hoặc thiếu traffic làm tốc độ thấp hơn. Nhiều isolate có thể dọn thêm, không có giới hạn toàn DB. Hàng hết hạn giữ lại không dùng được để nhận thưởng, nhưng backlog và chi phí dung lượng chưa được chứng minh dưới tải rơi đồ lớn.

Không suy ra giảm DELETE sẽ giải quyết toàn bộ tải 100. Profile còn nhiều truy vấn xác thực, nhân vật, trade, receipt và Phong Hỏa. Phải giữ kiểm quyền/version và snapshot tài sản, đo lại từng thay đổi. Hoàn tác phase bằng cách thay lời gọi cleanupExpiredGround ở Phong bằng DELETE trước phase; không hoàn tác các phase receipt/movement khác.
