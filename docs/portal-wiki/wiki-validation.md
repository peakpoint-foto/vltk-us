# Kiểm chứng wiki local

Ngày 14/11/2026. Phạm vi là bản local, chưa phải bằng chứng production/staging đã chạy mã mới.

## Lệnh đã đạt

```powershell
node --import ./backend/test/register.mjs --test portal/test/wiki-catalog.test.mjs portal/test/wiki-metrics.test.mjs portal/test/wiki-compat.test.mjs portal/test/wiki-search.test.mjs portal/test/wiki-routes.test.mjs portal/test/wiki-assets.test.mjs
node --import ./backend/test/register.mjs portal/test/portal.test.mjs
node tools/wiki/check-assets.mjs
```

Kết quả: 25 test wiki, 27 kiểm tra portal và 71/71 tài nguyên local đạt. Bộ test route xác nhận wiki public khi bật cờ, mặc định tắt, API tra cứu game vẫn 401 cho guest, ETag/304 không body, input sai trả 400, nháp không được đưa vào catalog, sitemap không chứa wiki khi cờ tắt, HTML có Cookie không shared cache.

Lịch: bảng rỗng có nhãn default, lỗi DB/thiếu bảng trả unavailable và 503 cho JSON. Không dùng trạng thái “đang diễn ra” tính từ cửa sổ 10 phút để khẳng định sự kiện mở. Schema khai báo cần được xử lý cùng migration có kiểm chứng trước khi phát hành lịch cấu hình.

## Trình duyệt

```powershell
node --import ./backend/test/register.mjs tools/wiki/preview.mjs
# Trong phiên khác:
node tools/wiki/check-browser.mjs
```

Preview chỉ lắng nghe loopback 127.0.0.1:8793, dùng SQLite trong bộ nhớ, không dùng DB/account production. Kịch bản Playwright tắt JavaScript, tìm “kim sang”, mở Kim Sáng Dược (tiểu), xác nhận 100 điểm, header không che breadcrumb, không tràn ngang và không có HTTP lỗi. Cả 390px/1440px đạt. Ảnh và kết quả tại `evidence/wiki-entry-390.png`, `evidence/wiki-entry-1440.png`, `evidence/wiki-browser.json`.

## Điều kiện trước phát hành

1. Chạy asset gate từ đúng thư mục đóng gói, không lấy kết quả thư mục khác thay thế.
2. Sau deploy staging, đặt `PORTAL_ASSET_ORIGIN` đúng URL staging và chạy gate kiểm MIME/HTTP; ảnh/font được gitignore ở nhiều checkout nên local có file không chứng minh bundle deploy có file.
3. E2E màn tra cứu trong game với cờ shared-client và kiểm chứng nguồn lịch thực.
4. Hoàn tất các phần còn lại trong thiết kế; không bật production chỉ vì các kiểm tra trên xanh.

Không có thay đổi migration hoặc triển khai remote trong đợt này.
