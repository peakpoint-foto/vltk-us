# C2a — cache HTML; SEO còn nghiệm thu tiếp

Thực thi tiếp C2 đã duyệt trong thiết kế/kế hoạch14/11. Cache API chỉ giữ HTML guest60 giây cho wiki tĩnh, danh sách và bài công khai không có query. Cookie hoặc Authorization luôn bỏ qua; tài khoản/CMS/preview/search/lịch/trang chủ động không được giữ chung. Browser vẫn nhận no-store; phản hồi có tài khoản nhận private,no-store. Bản lưu nội bộ có TTL public60 giây.

Một câu D1 đọc snapshot gồm MAX revision CMS, cấu hình site và danh sách id/type/slug/ngày của các bài đang public. Hash snapshot cùng catalog version, phiên bản render và cờ giao diện tạo key. Snapshot được đọc trước lookup ở mỗi request; hide hoặc bài hẹn giờ thay tập public ngay, sửa/publish tạo revision mới, cấu hình site đổi key. Không thay schema và không cần purge toàn cầu. Bật cache chỉ khi CMS revision bật. Chỉnh public projection bằng SQL ngoài workflow phải đi kèm version/cache flag hoặc chờ TTL; không cung cấp đường biên tập bỏ qua revision.

Request đã đọc snapshot trước lúc hide có thể hoàn tất bằng nội dung public cũ; không cam kết hủy request đang chạy. Request mới đọc snapshot sau hide không nhận key cũ.

Thay cache cũ không có content revision và đưa bản no-store vào Cache API. Khi DB/cache không khả dụng, bỏ cache và để route render báo trạng thái thật. Không giữ lỗi/redirect/noindex/Set-Cookie/private hoặc response không phải HTML. GET/HEAD dùng chung nội dung, HEAD không body và không tạo cache rỗng. ETag của HTML lấy từ byte thực tế, hỗ trợ weak comparison sau nén; request có cookie không dùng304 chung.

Kiểm RED/GREEN với SQLite và Cache giả thực thi hạn TTL/no-store; kiểm hai phiên, nháp, public/hide/hẹn giờ, flags/version, query, lỗi cache và304/HEAD. Review độc lập, commit nguồn, freeze gói trên security581a7d9, deploy staging để kiểm HIT thực; chỉ bật production sau nghiệm thu. SEO tiếp theo crawl sitemap/canonical/liên kết trong phạm vi; không gộp kết quả lab thành field performance.

Staging đầu tại12b6dfd5-2349-4f99-bff2-efd7b04e3497 đã đạt7 nhóm kiểm tra browser (HIT/304/HEAD, hai danh tính, publish, nháp/preview, hide, hẹn giờ, dynamic bypass). Kiểm bổ sung bằng native fetch tìm ra no-cache/Pragma bỏ qua cả ETag: GET conditional trả200. Đã lưu bằng chứng failed complete=false và RED695e232. Sửa tối thiểu để render nội dung mới rồi so ETag khi yêu cầu revalidation; không lookup/put cache chung. Cookie/Authorization vẫn bỏ qua trước đường validator.89/89 test đạt; public-cache.js100% dòng/94,44% nhánh trong suite riêng, không áp cho cả dự án. Bản sửa cần deploy/kiểm lại staging trước production.

Tham chiếu hành vi Cache API và TTL: [Cloudflare Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/), [Cache hoạt động theo từng trung tâm dữ liệu](https://developers.cloudflare.com/workers/reference/how-the-cache-works/). Số đo request trong evidence chỉ là lab từ máy kiểm và colo được ghi lại, không phải field Core Web Vitals.

## Staging cuối trước production

Runtime22d748a (GREEN68a4634 và sửa revalidation), staging versiond49ce415-721e-4b5d-b9db-392d690ceb9c. Chính artifact đạt89/89. Review độc lập hai vai trò đã xác nhận không còn finding trong phạm vi code/ops đã review. Gate giữ423 tệp nguồn/metadata, overlay4 đường dẫn đã commit; không sửa game hoặc schema.

Chạy lại7 nhóm browser sau bản sửa đạt, fixtureCleanup=true, không pageerror. Native fetch5 lượt gồm MISS/HIT,304 khi bypass shared cache, Cookie private/no-store và query bypass đạt.21 smoke ở bản68a4634 trước sửa revalidation cũng đạt; cần smoke production trên bản cuối. Hai lượt browser tạo tổng4 bài fixture, tất cả đã hidden; staging19users/3characters/74posts/1published. Ba tài khoản QA khớp prefix được kiểm đều admin0/editor0/locked. Không tạo tài khoản/nhân vật mới.

Có backup production mới. Cờ cache có thể tắt bằng PORTAL_HTML_CACHE_ENABLED=0; rollback Worker về securityc72968c6 không đổi schema/revision CMS. Production chưa deploy cache tại checkpoint này. SEO crawl/canonical và số đo field vẫn chưa nghiệm thu, thuộc phần tiếp theo của C2/F.

## Production đã triển khai

Production `bc30e1bc-e9f9-42b0-8e41-1191059d9ac5`,100% traffic; staging `d49ce415-721e-4b5d-b9db-392d690ceb9c`. Runtime22d748a; checkpoint nghiệm thu staging b9a36ff. Đã đối chiếu phiên bản active sau deploy ở cả hai môi trường.

Native fetch production5 lượt đạt: MISS/HIT,304 không body khi revalidate, Cookie private/no-store và query bypass. Smoke21 mục đạt trên bản cuối, gồm route/auth/private paths, JSON ETag/sitemap/play và hash main/net/logout-helper/CMS so với artifact. Không ghi bài hoặc tài khoản QA mới trên production trong phase này.

Production vẫn8 users/4 characters/24 posts/18 published, cả8 revision cẩm nang giữ draft; tài khoản vận hành admin0/editor0/locked. Schema không đổi. C2a cache đã hoàn tất trong phạm vi nêu trên. C2b crawl sitemap/canonical/liên kết, mở rộng dữ liệu wiki, adapter game dùng chung, accessibility và đo hiệu năng còn tiếp tục. Không coi phần cache này là hoàn tất mục tiêu portal/wiki tổng thể.
