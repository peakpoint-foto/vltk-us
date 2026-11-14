# C2b — canonical, metadata và crawl

Tiếp tục phần C2 đã duyệt. Baseline productionbc30e1bc:38 URL sitemap,44 trang qua liên kết nội bộ. Không lỗi HTTP, nhưng `/huong-dan/?page=2` canonical sai về trang1. Tám trang dùng mô tả mặc định,17 trang wiki cùng mô tả chung; tiêu đề phân trang trùng. JSON-LD parse được nhưng guide đang được gán NewsArticle. Hai trang thông tin sử dụng đang là nội dung tạm.

Sửa canonical và tiêu đề/mô tả riêng cho phân trang; noindex tìm kiếm nội bộ, trả404/noindex khi vượt số trang. Mô tả wiki lấy summary đã xác minh, category theo nhóm/trang; nhóm wiki có phân trang indexable riêng khi đủ dữ liệu. Giữ link `<a>` điều hướng không cần JavaScript. Article schema khớp loại nội dung, timestamp ISO chuẩn; sitemap chỉ có trang đang public, thêm nhóm wiki có dữ liệu. Nội dung thông tin sử dụng tạm vẫn đọc được nhưng noindex; không tự tạo chính sách pháp lý hoặc thông tin đơn vị vận hành.

Staging thêm X-Robots-Tag:noindex,nofollow trên phản hồi Worker; production không thêm quy tắc này. Crawler phân biệt chặn index staging với metadata chuẩn bị cho production. Giữ mọi ràng buộc privacy/cache/revision và source game; không đổi schema hoặc xuất bản8 draft.

Kiểm RED/GREEN với Worker+SQLite, kiểm category/pagination/search/future/hidden, canonical/OGURL/description, JSON-LD và staging header. Crawler HTML dùng DOMParser thật và GET-only có giới hạn, kiểm sitemap, redirect, canonical, H1, JSON-LD, link nội bộ và fragment; cutoff hoặc lỗi đọc làm complete=false. Sau review, commit/freeze gói rồi staging→production, kiểm origin thật và commit evidence.

Tham khảo chính: [Google pagination](https://developers.google.com/search/docs/specialty/ecommerce/pagination-and-incremental-page-loading), [canonical](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls), [noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing), [sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap). Đây là nghiệm thu kỹ thuật trong phạm vi crawl, không phải cam kết thứ hạng hoặc xác minh Google đã lập chỉ mục.
