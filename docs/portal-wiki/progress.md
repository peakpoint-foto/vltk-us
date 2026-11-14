# Tiến độ portal/wiki

Thiết kế và kế hoạch ngày 14/11/2026 đã được người dùng duyệt. Mục tiêu đầy đủ vẫn bao gồm dữ liệu chung, wiki, giao diện, CMS, nội dung, bảo mật, hiệu năng và phát hành từng phần.

## Đã thực hiện

- A1: kiểm thử local 27/27; xác minh Worker deployed; đọc schema/ledger thật ở cả staging và production; kiểm kê đủ 159 ID; đo 20 lượt trình duyệt production và phát hiện asset portal không hiển thị. Lượt đo bổ sung dừng sau 8 lượt do connection reset; lưu rõ complete=false, 150 phản hồi HTTP lỗi và 125 lần ảnh hỏng được quan sát.
- B1: validator/allowlist, kiểm nguồn bắt buộc, build có hash ổn định, public projection, lookup; catalog 15 thuốc verified và 1 mục giữ review.
- TDD: đã ghi checkpoint test đỏ trước implementation. 10 test catalog và 1 test metric đạt, gồm CLI thay nguồn không được thay artifact trước. Coverage ở schema/adapters: 100% dòng, 86,39% nhánh; không áp con số này cho toàn bộ dự án.
- Đã review độc lập hai lượt và kiểm lại lần cuối: sửa yêu cầu đủ nguồn runtime, source map sai kiểu, ID thiếu và tính CLS; reviewer xác nhận không còn finding actionable trong phần đã review.

## Chưa hoàn tất

- B1 vẫn cần mở rộng adapter cho các nhóm dữ liệu theo bằng chứng. Chưa chuyển API tra cứu client sang catalog chung.
- B2: adapter legacy và lịch nguồn rõ; C: route wiki/SSR/search/cache/SEO.
- D: giao diện trang chủ, mobile, tài nguyên và kiểm chứng budget; ưu tiên xử lý thiếu asset được phát hiện trên production.
- E: quyền CMS/revision, tám bài và audit bảo mật theo luồng.
- F: test staging, rollback và phát hành. Chưa thay đổi production, chưa áp migration mới.

## Bước tiếp theo

Xây kiểm tra bộ asset bắt buộc trước release; tiếp tục B2/C trên local/staging, giữ API game hiện tại và không đụng các file game đang có thay đổi ngoài phạm vi. Không coi nền dữ liệu ban đầu là hoàn thành toàn bộ mục tiêu.
