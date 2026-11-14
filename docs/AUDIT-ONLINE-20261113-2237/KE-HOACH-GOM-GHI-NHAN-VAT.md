# Gom ghi nhân vật theo cửa sổ ngắn

Mục tiêu là giảm số lần commit D1 độc lập ở đường claim chỉ ghi một hàng nhân vật, giữ CAS theo từng request và transaction hiện có khi có receipt/SQL kho.

- [x] Thêm test RED cho gom hai tài khoản, cùng nhân vật cùng version, một job stale giữa các job hợp lệ, lỗi/ack mơ hồ và giới hạn lô.
- [x] Helper riêng `character-write-batch.js` lưu queue theo binding DB, gom tối đa 16 job hoặc 512 KiB JSON trong 5 ms. JSON lớn hơn giới hạn lô đi riêng, giữ hành vi ghi hiện có.
- [x] Mỗi UPDATE giữ user/slot/id/ver, tăng ver. Batch trả kết quả theo thứ tự. Job có changes=0 ném XungDot riêng, job được xác nhận thay đổi thành công. Một lỗi SQL làm native batch rollback toàn bộ và mọi job nhận lỗi.
- [x] Nối helper chỉ khi commands rỗng sau duyệt receipt, các trường hợp khác dùng chayNT cũ. Kiểm reward atomic, cạnh tranh vị trí, byte/queue bounds và workerd/D1 thật.
- [x] Profile lại mức 30 và đo 30/60/100 theo hồ sơ cũ, ghi cả trường hợp chưa đạt. Review code/JS/DB trước commit. Luồng kia giữ quyền staging theo lựa chọn người dùng.

Giới hạn lô và 5 ms là tham số thử local, cần số đo để quyết định giữ. D1 trả một kết quả cho từng statement theo đúng thứ tự. Khi đọc changes cần cho phép số thay đổi do trigger cùng statement. [D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/), [D1 return objects](https://developers.cloudflare.com/d1/worker-api/return-object/).

Đã thực hiện các bước trên; đây là trạng thái hoàn tất công việc của phase, không phải đạt gate tải. Mức 30/60 đạt số vòng, mức 100 chỉ 43/60 và vẫn failed. Đã thêm timer xác nhận riêng từng request, kiểm hủy kết nối native workerd/D1, và sửa whole-batch failure trước khi xác nhận từng job. Bằng chứng, cách chạy và bàn giao tại HANDOFF-GOM-GHI-NHAN-VAT.md. Chưa deploy; luồng kia phụ trách staging.
