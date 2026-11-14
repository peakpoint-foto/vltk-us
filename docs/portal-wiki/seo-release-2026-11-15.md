# C2b — canonical, metadata và crawl

Tiếp tục phần C2 đã duyệt. Baseline productionbc30e1bc:38 URL sitemap,44 trang qua liên kết nội bộ. Không lỗi HTTP, nhưng `/huong-dan/?page=2` canonical sai về trang1. Tám trang dùng mô tả mặc định,17 trang wiki cùng mô tả chung; tiêu đề phân trang trùng. JSON-LD parse được nhưng guide đang được gán NewsArticle. Hai trang thông tin sử dụng đang là nội dung tạm.

Sửa canonical và tiêu đề/mô tả riêng cho phân trang; noindex tìm kiếm nội bộ, trả404/noindex khi vượt số trang. Mô tả wiki lấy summary đã xác minh, category theo nhóm/trang; nhóm wiki có phân trang indexable riêng khi đủ dữ liệu. Giữ link `<a>` điều hướng không cần JavaScript. Article schema khớp loại nội dung, timestamp ISO chuẩn; sitemap chỉ có trang đang public, thêm nhóm wiki có dữ liệu. Nội dung thông tin sử dụng tạm vẫn đọc được nhưng noindex; không tự tạo chính sách pháp lý hoặc thông tin đơn vị vận hành.

Staging thêm X-Robots-Tag:noindex,nofollow trên phản hồi Worker; production không thêm quy tắc này. Crawler phân biệt chặn index staging với metadata chuẩn bị cho production. Giữ mọi ràng buộc privacy/cache/revision và source game; không đổi schema hoặc xuất bản8 draft.

Kiểm RED/GREEN với Worker+SQLite, kiểm category/pagination/search/future/hidden, canonical/OGURL/description, JSON-LD và staging header. Crawler HTML dùng DOMParser thật và GET-only có giới hạn, kiểm sitemap, redirect, canonical, H1, JSON-LD, link nội bộ và fragment; cutoff hoặc lỗi đọc làm complete=false. Sau review, commit/freeze gói rồi staging→production, kiểm origin thật và commit evidence.

Tham khảo chính: [Google pagination](https://developers.google.com/search/docs/specialty/ecommerce/pagination-and-incremental-page-loading), [canonical](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls), [noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing), [sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap). Đây là nghiệm thu kỹ thuật trong phạm vi crawl, không phải cam kết thứ hạng hoặc xác minh Google đã lập chỉ mục.

## Nghiệm thu trước production

Baseline chạy lại bằng crawler cuối: production44 trang/38 URL sitemap,20 finding thuộc canonical, loại Article, mô tả trùng và thông tin tạm chưa noindex. H1 trang chủ là ảnh có alt hợp lệ; đã sửa auditor để nhận tên truy cập này, không thay hình ảnh/giao diện để chữa một false positive.

Runtime GREEN25cd7d7; staging đầu320c3770 tìm thêm bài fixture công khai không excerpt dùng khẩu hiệu trang chủ. RED7da6c18 và GREEN5406ba5 sửa mô tả dự phòng từ chính tiêu đề/nội dung công khai, cùng dùng cho HTML và JSON-LD; không sửa bài hoặc DB. Cache render version đổi để không giữ metadata cũ.

Artifact cuối105/105 test đạt. Review độc lập runtime/crawler/ops đã xử lý các finding, gồm lỗi cấu hình production có thể nằm ngoài gate. Gate nay kiểm cả hai Wrangler config;8 overlay blob Git khớp,419 nguồn/metadata khác giữ baseline. Crawler có regression cho private/external URL, mạng lỗi, cutoff, canonical/JSON-LD/fragment, dependency startup không được giữ report xanh cũ, và H1 ảnh có alt. Coverage Node riêng crawler91,75% dòng/73,13% nhánh; mã DOMParser chạy trong Chromium không tính trong Node coverage. Không áp con số cho cả dự án.

Staging cuối `5ba7a10c-9ab7-497d-bd2a-d9fe3ea37a66`:25 trang/22 URL sitemap, complete=true/ok=true/issues=[];6 alias HTML noindex,21 smoke và5 probe cache/304/private/query đạt. Staging có dữ liệu public khác production nên không dùng số trang staging để thay nghiệm thu production. Không tạo account/fixture hoặc mở quyền QA trong phase này. Backup production private mới có hash evidence.

Cấu hình production và game được giữ nguyên. Staging bổ sung đúng các alias HTML qua Worker để tránh asset-first bỏ qua noindex; các đường tài nguyên khác giữ quy tắc hiện có. Tham chiếu [Cloudflare Worker-first routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/). Mỗi request đã bắt đầu trước hide vẫn có thể hoàn tất snapshot cũ như giới hạn C2a; SEO không thay đổi giới hạn này.

Production chưa deploy tại checkpoint staging này; cần kiểm crawl/canonical/indexability/cache/smoke trên origin production sau deploy. C2b không thay thế mở rộng dữ liệu wiki, E2E adapter chung, accessibility/hiệu năng hoặc nội dung/chính sách chưa hoàn tất.

## Production đã triển khai

Production `4cc38fa8-08b7-4dbf-92b8-2b09ad271012`,100% traffic; runtime5406ba5, checkpoint staging c27f896. Active version đã kiểm lại sau nghiệm thu, staging giữ5ba7a10c. Cùng gói artifact cuối105/105 test.

Crawl production43 trang từ39 URL sitemap: complete=true,ok=true,issues=[]. Mô tả không trùng giữa các canonical indexable trong phạm vi, canonical phân trang tự tham chiếu, heading có tên truy cập, JSON-LD parse được và loại Article/date khớp bài công khai. Kiểm liên kết/fragment trong graph đã duyệt; loại trừ API/admin/tài khoản/game, tài nguyên tĩnh và website ngoài. Robots ở portal hiện dùng các prefix literal; crawler không được tuyên bố là validator REP tổng quát hoặc Rich Results Test của Google.

21 smoke và5 probe cache/304/private/query production đều đạt. Game main/net/logout-helper và CMS JS khớp artifact. Production vẫn8 users/4 characters/24 posts/18 published;8 head cẩm nang vẫn draft, tài khoản vận hành admin0/editor0/locked. Phase chỉ GET/export/SELECT trên remote, không ghi nội dung hoặc thay schema. Hai trang thông tin sử dụng tạm đã noindex, đang chờ tên/kênh liên hệ vận hành để hoàn thiện đúng thực tế.

C2b hoàn tất phần kỹ thuật SEO nêu trên. Tiếp tục B1/B2/C1 mở rộng từng nhóm wiki sau truy vết consumer thật, E2E game dùng adapter chung, nội dung, accessibility và đo hiệu năng/F. Không coi SEO zero-error trong phạm vi crawl là mục tiêu portal/wiki đã hoàn tất.
