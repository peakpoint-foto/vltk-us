# Kiểm chứng trang chủ V2

Ngày 14/11/2026. Thiết kế đã được người dùng duyệt; bản triển khai vẫn nằm sau cờ `PORTAL_V2_ENABLED=0` ở cả hai cấu hình remote.

## Kết quả đã có

- Hero dùng bộ hình ảnh đã có, thấp hơn bản cũ; Chơi ngay và Bắt đầu chơi xuất hiện ở màn hình đầu.
- Wiki bật thì có tìm kiếm/form GET và đường tra cứu; wiki tắt thì không hiện liên kết tới wiki.
- Hai lối dùng: ba bước cho người mới và lịch sắp tới cho người đang chơi. Chỉ hiển thị giờ của lịch configured; default/unavailable dẫn sang hướng dẫn, không dựng giờ xác nhận.
- Giữ gallery 10 môn phái/22 chân dung. Chỉ hai chân dung ban đầu được tải trước tương tác; các nhánh còn lại nạp khi chọn.
- Tin mới chỉ gồm news/event cả HTML ban đầu và khi chuyển tab. API cũ không có `feed=news` vẫn giữ hành vi cũ. Bộ lọc áp dụng trước LIMIT để bài guide không chiếm chỗ tin.
- Bài tin mobile có tiêu đề 16px; metadata 12–13px. Tiêu đề dài được xuống dòng. Nút môn phái tối thiểu 44px, placeholder tăng tương phản.

## Bằng chứng trình duyệt

`node tools/wiki/check-home-browser.mjs` chạy ở 375/390/768/1280/1440px. Có bài news/event tiêu đề dài và 8 guide trong SQLite riêng của preview. Kiểm tra:

1. Chơi ngay ở viewport đầu; tìm kiếm xuất hiện sớm, không tràn ngang.
2. Chỉ tải hai chân dung trước tương tác.
3. Tin tức → Sự kiện → Tất cả không đưa guide vào khối tin; mỗi tab có bài đúng fixture.
4. Chuyển môn phái/nhánh bằng chuột và bàn phím; tất cả môn phái chọn được.
5. Chế độ reduced-motion tắt animation nhân vật; menu mobile đóng bằng Esc.
6. Không exception JS/HTTP lỗi trong các luồng đã chạy.

Kết quả và ảnh: `evidence/home-v2-browser.json`, `evidence/home-v2-*.png`. Đây là kiểm thử local, không chứng minh staging hoặc production đã có asset mới.

## Đo lab mới nhất

`node tools/wiki/measure-home.mjs`: 5 lượt context mới, tắt browser cache, viewport 390×844, latency 150ms, download 200.000 byte/giây, CPU chậm 4 lần. Quan sát đến load + 1,5 giây; không tương tác gallery.

- LCP từng lượt: 1836, 1832, 1904, 2696, 2112ms; median **1904ms**.
- CLS từng lượt: 0.
- Transfer: **480.116 byte/lượt**; không request lỗi.
- Có một lượt LCP vượt 2,5s. Không dùng median lab để tuyên bố p75 người dùng thực tế đạt hoặc INP đạt.
- Preview không nén response; origin và hạ tầng khác baseline production. Không gọi đây là so sánh trước/sau công bằng với production bị thiếu ảnh.

Raw evidence: `evidence/home-v2-lab.json`. Còn cần đo staging, zoom thực của trình duyệt và dữ liệu field trước nghiệm thu toàn diện.

## Nội dung nền

`portal/docs/cam-nang-v2.json` chứa 8 bài draft: bắt đầu chơi, điều khiển, chọn phái, ngũ hành, luyện cấp/di chuyển, vật phẩm, lịch, tài khoản/hỗ trợ. Nguồn/hash tại `evidence/starter-guides-sources.json`. Preview nạp các bài vào DB trong bộ nhớ để kiểm tra; chưa đăng hoặc ghi đè bài trên DB remote. Việc nhập vào CMS và gắn revision/entity thuộc phần E.

## Lệnh kiểm thử

```powershell
node --import ./backend/test/register.mjs --test portal/test/*.test.mjs
node tools/wiki/check-home-browser.mjs
node tools/wiki/check-assets.mjs
```

Review độc lập đã sửa hai vấn đề: cỡ chữ tin mobile và guide xuất hiện trở lại sau tab Tất cả. Reviewer xác nhận không còn finding actionable trong phạm vi code được review.
