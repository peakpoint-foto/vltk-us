# Bộ tám cẩm nang — phase E2

Đối chiếu với Worker production a975f632-79a2-4562-8b8e-359b2d9256b3; gameBase 7b85c2b78a8c05741607ae9ccd79a72ff00121cf. Phiên bản/ngày áp dụng là bản web đang chạy ngày14/11/2026. Hash bundle và18 nguồn ở evidence/content-sources-e2.json. Bản kiểm nguồn trước đó là checkpoint lịch sử.

| URL giữ nguyên | Trước nhập production | Nguồn trong artifact đang chạy | Entity liên quan |
|---|---|---|---|
| /huong-dan/bat-dau-choi/ | id2, author3; đang published | `portal/src/view.js`, `portal/public/app.js`, `backend/src/api/taikhoan.js` | Không |
| /huong-dan/dieu-khien-pc-mobile/ | Bài mới | `src/game/hotkeys.js`, `src/game/dienthoai.js`, `src/game/huongdan.js` | Không |
| /huong-dan/chon-mon-phai/ | Bài mới | `portal/src/character-view.js`, `backend/src/nhap-phai.json`, `src/game/huongdan.js` | Không |
| /huong-dan/ngu-hanh-co-ban/ | id3, author3; đang published | `portal/src/character-view.js`, `src/game/trothu.js`, `src/game/huongdan.js` | Không |
| /huong-dan/luyen-cap-di-chuyen/ | Bài mới | `src/game/huongdan.js`, `src/game/map.js` | Không |
| /huong-dan/vat-pham-trang-bi/ | Bài mới | `src/game/itemtip.js`, `backend/src/drink.js`, `backend/src/thuoc-heal.json`, `backend/src/wiki/catalog.generated.json`, `portal/src/wiki-view.js` | medicine:potion:1 |
| /huong-dan/lich-hoat-dong/ | Bài mới | `backend/src/wiki/public-schedule.js`, `backend/src/api/lichhd.js`, `src/game/huongdan.js`, `portal/src/wiki-view.js` | Không |
| /huong-dan/tai-khoan-ho-tro/ | Bài mới | `portal/src/server.js`, `portal/src/view.js`, `portal/public/app.js` | Không |

Review độc lập: /root/review_e2_content đã đối chiếu mọi nguồn liệt kê, không có finding còn mở, chỉ chấp thuận nhập nháp. Chưa có duyệt xuất bản nội dung. Loại travel-catalog.json vì tệp đó chưa có trên bản game triển khai. Bổ sung catalog.generated.json/wiki-view.js để chứng minh tên thuốc, ngày/phiên bản và nhãn lịch; bỏ lời khuyên hạn chế zoom trên điện thoại.

Hai bài đang published được thêm revision nháp; public projection, slug, tác giả và mốc công khai giữ nguyên. Sáu bài mới ở draft, không vào sitemap hoặc liên kết public. Không ghi đè bản nháp đang có khác nội dung; CAS409 dừng thao tác ghi và không tự retry. Nhập lại nội dung giống hệt phải skip.

Người thực hiện nhập được ghi bằng tài khoản tự động content_* chỉ có editor tạm thời; không gameadmin. Kết thúc hoặc lỗi phải chạy lock SQL trong finally: khóa tài khoản, bỏ editor, thu hồi mọi phiên, ghi audit; không tạo nhân vật.

Nội dung chuẩn bị không khẳng định hệ số/điểm rơi/quyền tham gia chưa kiểm chứng. Mật khẩu tối thiểu8 trong bài bắt đầu áp dụng cho form portal; API đăng ký game riêng vẫn nhận6 như hiện tại. Không đổi thuật toán hoặc chính sách game ở phase này.
