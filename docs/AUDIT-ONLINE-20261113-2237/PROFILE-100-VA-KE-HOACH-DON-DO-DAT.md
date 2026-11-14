# Profile 100 và kế hoạch giảm ghi dọn đồ đất

Sau commit df84b1d, chạy riêng profile 100 bằng `PROFILE_LOAD=100` và `node --import ./backend/test/register.mjs backend/test/presence-load-runtime.mjs`. Giá trị 1 vẫn profile 30, không đặt biến vẫn đo đủ 30/60/100; giá trị khác bị từ chối. Chỉ sửa harness để chọn profile, không đổi sản phẩm hay tiêu chí đạt.

Report 77416cb4-cb31-4123-8828-02537921f177, SHA bundle 8719214f78793ccffa71eca7050c55eaf1a09581fa0ed4ed5e834ebc05873928: 39 vòng/61,095 giây, nhịp p95 1.702 ms, WS p95 164,21 ms; failed, exit 1 và đã dispose. Soak lease vẫn chạy riêng trên cùng máy.

Mỗi 3.900 nhịp gây một DELETE đồ đất hết hạn dù fixture không có đồ: trung bình chờ API 26,83 ms/lượt. Room cũng đọc Phong Hỏa 3.900 lần (45,48 ms trung bình), Worker đọc xác thực/nhân vật/trade/receipt mỗi nhịp. 100 ghi online đầu lượt có chờ trung bình 4.467,33 ms. Đây là thời gian chờ API chồng lấp, chưa phân tách SQL khỏi I/O/hàng đợi; không cộng thành thời gian thực hoặc kết luận DELETE là toàn bộ nguyên nhân.

## Phase tiếp theo: chặn tần suất dọn vật phẩm

1. Viết kiểm RED rằng burst nhiều nhịp cùng DB chỉ xóa tối đa một trang/giây, mỗi trang tối đa 100 dòng. Snapshot vẫn lọc expires, không lộ hoặc cho nhặt đồ hết hạn khi dòng chưa xóa. Kiểm lỗi/retry, thời gian, phân lập DB và giữ đồ còn hạn.
2. Helper dọn riêng trong dat-ben.js, trạng thái hạn chế theo DB bằng WeakMap, chỉ lưu thời điểm; không chia sẻ promise giữa request. Đặt lịch trước await để burst không cùng ghi. Khi lỗi cho phép retry, lỗi vẫn truyền caller. Không tự đặt timer hoặc chạy nền, hoạt động khi có nhịp.
3. Nối vào Phong thay DELETE trực tiếp, giữ SELECT và transaction nhận đồ hiện có. Điều chỉnh ca kiểm expiry cũ bằng thời gian có kiểm soát thay vì ngủ/chờ không cần thiết.
4. Chạy durable-ground, inventory-runtime, WS runtime và profile 100 trên snapshot xuất riêng. Review JS/code/SQL trước commit. Ghi cả số đo không đạt; chưa deploy vì luồng kia phụ trách staging.

Mục tiêu là giảm ghi housekeeping dư thừa, không đóng gate tải, không chứng minh backlog đồ hết hạn được dọn đủ khi lượng rơi cao. Năng lực dọn dự kiến tối đa một trang/giây cho mỗi binding trong isolate, không phải giới hạn toàn hệ thống. Khi isolate bị thu hồi/DB object khác, lần đầu có thể dọn lại; predicate expires bảo vệ đồ còn hạn.

Đã thực hiện phase trên: KHAC-PHUC-TAN-SUAT-DON-DO-DAT.md. 10 ca durable-ground, helper burst/lỗi và runtime túi đồ/WS đạt; review code/JS/SQL không có blocker. Profile sau sửa chỉ có 39 DELETE cho 3.700 nhịp nhưng vẫn không đạt 60 vòng; gate tải giữ mở.
