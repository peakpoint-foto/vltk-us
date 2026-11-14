# Kiểm chứng CMS và lịch sử nội dung

Ngày 14/11/2026. Phần triển khai E1 local; cờ `PORTAL_CMS_V2_ENABLED` mặc định 0 trong cả hai cấu hình remote.

## Quyền và hành vi

- Vai trò editor nằm trong `portal_roles`; không sửa `users.admin`. Editor có thể tạo/sửa nháp, xem trước/lịch sử và dùng API upload ảnh; không được xuất bản/ẩn bài, khóa tài khoản, sửa cấu hình, gán quyền hoặc gọi quản trị game.
- Admin hiện có duyệt/xuất bản/hẹn giờ, khôi phục, ẩn bài và cấp/thu hồi quyền nội dung. Trang vận hành riêng không dùng form sửa bài cũ.
- API `/api/portal/admin/posts` cũ cũng đi qua workflow mới khi bật cờ; không thể bỏ qua kiểm tra bằng cách gọi endpoint cũ.
- `portal_post_state` giữ số phiên bản và token của từng thao tác. Snapshot, public projection, liên kết thực thể và audit được ghi trong một D1 batch. Người sửa theo phiên bản cũ nhận 409.
- Nháp của bài đang public nằm riêng; không thay bài công khai. Lần đầu sửa một bài legacy giữ bản gốc ở revision 0. Trigger chặn sửa/xóa lịch sử; khôi phục luôn tạo revision mới.
- Wiki chỉ liên kết tới bài guide đã xuất bản và đến lịch đăng; nháp không xuất hiện. Khi ẩn bài, liên kết public bị bỏ cùng giao dịch.
- Biểu mẫu lịch đăng/bắt đầu/kết thúc dùng giờ Việt Nam UTC+7, chuyển sang UTC khi gửi. Validator kiểm đủ cặp thời gian và thứ tự.

## Kiểm thử đã chạy

```powershell
node --import ./backend/test/register.mjs --test portal/test/cms-revisions.test.mjs portal/test/cms-routes.test.mjs
node --import ./backend/test/register.mjs --test portal/test/*.test.mjs
node tools/wiki/check-cms-browser.mjs
node tools/wiki/check-assets.mjs
```

14 CMS tests đạt, gồm hai người ghi đồng thời cùng revision (một thành công/một 409), lỗi audit buộc rollback cả head/public/entities/history, bảo toàn bài legacy, role revoke, quyền mọi luồng HTTP và migration thêm bảng/cột không đổi bài có sẵn. Renderer cũ đọc được schema mới khi cờ tắt. Chưa dùng kết quả này để khẳng định khả năng chịu tải hoặc rollback remote đã đạt.

Trình duyệt local chạy qua đăng nhập editor/admin thật bằng tài khoản fixture riêng trong SQLite RAM: tạo nháp → guest 404 → admin xuất bản → wiki có liên kết → editor cũ nhận 409 → sửa nháp không đổi bài public → khôi phục → ẩn bài → guest 404. Mobile390/desktop1440 không overflow.

Kiểm thử phản hồi chậm còn chứng minh: lịch sử A không chèn vào bài B; POST trả muộn không mở lại bài cũ sau khi người dùng mở bài mới; chữ gõ trong lúc save hoặc lúc GET refresh vẫn được giữ. CAS chỉ tăng theo kết quả POST đã biết, không nhận mù phiên bản mới hơn của người khác từ GET.

Review độc lập đã phát hiện và sửa toàn bộ nhóm lỗi phản hồi chậm trên. Reviewer kiểm lại không còn finding actionable trong phạm vi đã review. Evidence: `evidence/cms-browser.json`, `cms-390.png`, `cms-1440.png`.

## Migration và phát hành

File đã chuẩn bị:

- Production: `portal/migrations/0014_cms_revisions.sql`.
- Staging: `backend/staging-migrations/0018_cms_revisions.sql` (cùng nội dung SQL).

Đọc lại ledger thực: production 6 dòng, staging 17 dòng; cả hai chưa có `portal_post_revisions`. Truy vấn chỉ đọc; chưa áp migration hoặc ghi dữ liệu remote. Evidence ở `cms-production-ledger.json`, `cms-staging-ledger.json`.

Trước apply phải đối chiếu lại schema/ledger vì công việc game khác vẫn đang diễn ra. Không chạy lại toàn bộ chuỗi có migration đã áp thủ công. Còn cần export/khôi phục bản sao, chạy migration trên bản sao có kích thước tương ứng và kiểm staging.

Rollback schema là giữ nguyên các bảng bổ sung, không drop lịch sử/tài khoản/nhân vật. Việc tắt CMS V2 chỉ được xem là rollback đọc; **không cho mã cũ ghi nội dung sau khi tắt cờ** trước khi dừng biên tập và đối chiếu public projection với head, vì mã cũ không tăng số revision. Phần diễn tập rollback đầy đủ vẫn thuộc F, chưa nghiệm thu.

## Giới hạn còn lại

- Chưa áp remote, chưa gán editor cho tài khoản thật hoặc đăng các guide draft lên DB đang vận hành.
- Chưa có UI upload trong CMS mới (API editor đã có quyền); phần vận hành admin vẫn giữ công cụ cũ ngoài bài viết.
- Chưa nghiệm thu phân trang CMS trên >200 bài, truy vấn lịch sử >100 revision, hoặc audit bảo mật/backup/phát hành toàn hệ thống.
- Asset gate hiện kiểm 72 tài nguyên local, gồm cms.js nạp theo nhu cầu. Cần chạy lại từ bundle thật và origin staging để tránh lặp lỗi ảnh thiếu ở production.

## Cập nhật sau nghiệm thu remote

CMS/upload/phân trang đã qua staging thật và phát hành production. Migration0018/0014 đã áp dụng sau backup và phục hồi bản sao. Browser staging complete=true; production20 kiểm tra, asset72/72. Các mục 'chưa remote/upload/phân trang' ở checkpoint cũ đã được hoàn tất. Chưa nhập tám guide draft, chưa gán editor thật và chưa diễn tập rollback Worker đầy đủ. Xem deployment-2026-11-14.md cùng evidence được ghi ở đó.
