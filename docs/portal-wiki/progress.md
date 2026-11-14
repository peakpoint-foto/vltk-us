# Tiến độ portal/wiki

Thiết kế và kế hoạch ngày 14/11/2026 đã được người dùng duyệt. Mục tiêu đầy đủ vẫn bao gồm dữ liệu chung, wiki, giao diện, CMS, nội dung, bảo mật, hiệu năng và phát hành từng phần.

## Đã thực hiện

- A1: kiểm thử local 27/27; xác minh Worker deployed; đọc schema/ledger thật ở cả staging và production; kiểm kê đủ 159 ID; đo 20 lượt trình duyệt production và phát hiện asset portal không hiển thị. Lượt đo bổ sung dừng sau 8 lượt do connection reset; lưu rõ complete=false, 150 phản hồi HTTP lỗi và 125 lần ảnh hỏng được quan sát.
- B1: validator/allowlist, kiểm nguồn bắt buộc, build có hash ổn định, public projection, lookup; catalog 15 thuốc verified và 1 mục giữ review.
- TDD: đã ghi checkpoint test đỏ trước implementation. 10 test catalog và 1 test metric đạt, gồm CLI thay nguồn không được thay artifact trước. Coverage ở schema/adapters: 100% dòng, 86,39% nhánh; không áp con số này cho toàn bộ dự án.
- Đã review độc lập hai lượt và kiểm lại lần cuối: sửa yêu cầu đủ nguồn runtime, source map sai kiểu, ID thiếu và tính CLS; reviewer xác nhận không còn finding actionable trong phần đã review.
- B2/C1 tiếp tục: adapter legacy giữ đủ 159 ID/nhóm; cập nhật 15 thuốc từ catalog chung sau cờ riêng; tìm kiếm không dấu và xếp hạng ổn định; wiki HTML public, kết quả tìm, trang thuốc, lịch nguồn rõ, canonical/JSON-LD/sitemap và ETag cho JSON. Các API game vẫn yêu cầu đăng nhập.
- Cờ `PORTAL_WIKI_ENABLED` và `PORTAL_WIKI_SHARED_CLIENT_ENABLED` mặc định 0 ở cả hai cấu hình; chưa bật trên staging/production. HTML wiki vẫn no-store trong giai đoạn này, chưa triển khai shared HTML cache.
- Kiểm tra asset trước phát hành: `node tools/wiki/check-assets.mjs` đạt 71/71 tài nguyên local; tùy chọn `PORTAL_ASSET_ORIGIN` kiểm HTTP HEAD và MIME để chặn 404 hoặc HTML fallback cho ảnh/CSS/JS/font/manifest. Chưa sửa thiếu ảnh trên production.
- Kiểm chứng mới: 25 test wiki và 27 kiểm tra portal đạt. Browser flow tìm không dấu → trang thuốc → đọc 100 điểm chạy khi tắt JavaScript ở 390px và 1440px; không lỗi HTTP/overflow, có assertion header không che breadcrumb. Evidence `wiki-browser.json`, `wiki-entry-390.png`, `wiki-entry-1440.png`.
- Review độc lập phần route/tương thích/asset tools đã hoàn tất; sửa CTA tới bài chưa có và kiểm MIME tất cả loại tài nguyên; không còn finding actionable trong phạm vi đã review.
- D1 local: trang chủ V2 giữ art cổ phong, đưa Chơi ngay/Bắt đầu/tìm kiếm lên sớm, hai luồng người dùng, lịch có nguồn rõ và tin news/event riêng. Cờ V2 mặc định 0; cache key phân biệt V2/wiki. Gallery giữ cơ chế tải khi chọn.
- D1 trình duyệt: 5 kích thước đạt; tiêu đề tin dài xuống dòng và >=16px; mọi phái/nhánh chọn được bằng bàn phím; reduced-motion và menu Esc đạt; không overflow/HTTP lỗi. 5 lượt lab mobile mới nhất median LCP1904ms, CLS0, transfer480116B; đây chưa phải field/staging. Có 1 lượt LCP2696ms, không tuyên bố mọi lượt đạt ngưỡng.
- E nội dung khởi đầu: 8 bài draft theo 17 file nguồn, nạp vào DB preview trong bộ nhớ; chưa xuất bản remote. Review độc lập nội dung không thấy claim sai rõ ràng trong phần đã đối chiếu. Nguồn/hash và evidence tại `home-validation.md` và `evidence/starter-guides-sources.json`.
- E1 local: quyền editor riêng, CMS mới, phiên bản bất biến, CAS, bảo toàn public khi sửa nháp, xem trước riêng, phục hồi thành nháp, xuất bản/ẩn/role chỉ admin, và gắn guide đã đăng vào wiki. Bản gốc legacy được giữ ở revision0.
- E1 kiểm chứng: 14 test CMS đạt; browser editor/admin/guest qua toàn luồng, gồm race khi đổi bài, mở bài mới, gõ khi POST/GET đang chờ. Review độc lập đã kiểm lại các sửa đổi. Migration0014prod/0018staging mới chỉ chuẩn bị; ledger remote đã đọc lại, chưa ghi remote. Chi tiết và giới hạn tại `cms-validation.md`.
- Asset gate cập nhật: 72/72 local, bao gồm module CMS nạp khi cần. Cờ CMS V2 mặc định0, chưa gán quyền editor thật.

## Chưa hoàn tất

- B1 vẫn cần mở rộng adapter cho các nhóm dữ liệu theo bằng chứng. Đã có adapter tra cứu nhưng cờ chuyển client còn tắt, chưa E2E màn tra cứu game sau chuyển.
- B2 cần kiểm thử trong game và đối chiếu nguồn lịch/runtime; schema khai báo hiện chưa có bảng lich_hd nên lỗi thiếu bảng được báo unavailable thay vì giả thành lịch cấu hình.
- C1 hiện chỉ có nhóm thuốc đã xác minh. C2 còn shared HTML cache, liên kết bài CMS theo thực thể và nghiệm thu đầy đủ cache/SEO.
- D: đã có UI và bằng chứng local; còn zoom thực, staging/field, kiểm asset trên bundle triển khai và xử lý thiếu ảnh trên production.
- E: core CMS/revision đã có và kiểm local; còn migration trên bản sao/staging, UI upload, nhập tám draft vào workflow thật, phân trang, audit bảo mật và vận hành.
- F: test staging, rollback và phát hành. Chưa thay đổi production, chưa áp migration mới.

## Bước tiếp theo

Tiếp tục mở rộng dữ liệu, hoàn thiện CMS/upload/phân trang và cache; chuẩn bị bản sao/staging để nghiệm thu migration/asset/rollback trước phát hành. Preview tại `http://127.0.0.1:8793/`, `/wiki/`, `/admin/` dùng DB riêng trong bộ nhớ; tài khoản fixture chỉ có trong công cụ local. Mục tiêu đầy đủ vẫn còn các phần chưa hoàn tất ở trên.

## Phase CMS/upload/phân trang — chuẩn bị phát hành

- Chính sách được người dùng chỉ định: commit và deploy sau mỗi phase đã kiểm thử; staging trước production.
- Upload giới hạn cả luồng multipart, định dạng ảnh tĩnh, kích thước và số điểm ảnh; trình duyệt tạo WebP bỏ metadata. Danh sách bài và lịch sử có phân trang, tìm kiếm không làm mất bản đang soạn.
- Kiểm chứng mới: 53/53 test đạt; asset gate 72/72. Review độc lập đã xử lý các lỗi và không còn finding Critical/High trong phạm vi phase.
- Backup remote staging/production đã phục hồi vào bản sao riêng, áp migration, đóng/mở lại và kiểm integrity; dữ liệu bài/tài khoản/nhân vật không đổi. Chưa áp migration remote tại checkpoint này.
- Gói phát hành tách riêng, giữ bản game đang chạy: 181 tệp nguồn khớp production, giữ Phong/PveWorld và cấu hình vận hành. Không phát hành các sửa đổi game đang làm song song.
- Staging portal riêng sẽ được dùng để kiểm quyền, upload, nháp/xuất bản/phục hồi, xung đột và phân trang trước production. Khóa tài khoản QA sau kiểm thử.

## Trạng thái sau phát hành production

Portal V2 + wiki15 thuốc verified + CMS revision/upload/phân trang đã phát hành. Production version `a975f632-79a2-4562-8b8e-359b2d9256b3`; migration0014 đã áp dụng, staging0018 đã áp dụng. Gói phát hành đạt53/53; browser staging complete=true; production đạt20 kiểm tra và bốn lượt hiển thị mobile/desktop. Tài khoản QA staging đã khóa/thu hồi quyền. Chi tiết và các giới hạn chưa xong nằm trong `deployment-2026-11-14.md`; các dòng “chưa remote” ở checkpoint trước phản ánh trạng thái lúc đó.

Tiếp theo: đưa tám bài draft vào workflow thật, rà phân loại bài hiện có, mở rộng wiki theo nguồn game đã xác minh; rồi cache/SEO/accessibility/hiệu năng và E2E client dùng dữ liệu chung. Mục tiêu tổng thể vẫn đang thực hiện.

## Phase E2a đã triển khai

Tám bài đã review với18 nguồn, nhập nháp cả staging/production bằng quyền editor tạm thời; nhập lại skip8. Hai URL cũ/id2,id3 giữ public và author3; sáu bài mới chưa public. Production24 bài, vẫn18 published; thêm một tài khoản vận hành đã khóa/thu hồi quyền, không tạo nhân vật. Worker hiện51249cd0-ab3a-4a14-9b4a-7d2b97c1eff5. Nhãn xem trước bị CSS cũ ẩn đã được sửa, kiểm thấy rõ trên16 preview;61 test đạt và20 kiểm tra production đạt. Chi tiết: `content-release-2026-11-14.md`. Những dòng “chưa nhập tám guide” ở checkpoint trước đã hoàn tất cho trạng thái draft; chưa xuất bản.

Bước tiếp: E2b audit Origin/body/upload/quyền/audit; C2 cache/SEO; mở rộng wiki theo nguồn, E2E game dùng adapter chung, accessibility/hiệu năng và F. Mục tiêu tổng thể vẫn đang thực hiện, không thu hẹp còn phần đã phát hành.

## Phase E2b đã triển khai

Runtime581a7d9, nghiệm thu staging/rollback b40ae5d; production versionc72968c6-3f34-46cf-9f57-c8538baffdf0.82/82 test artifact,24 tình huống browser staging,21 smoke và8 probe request/phiên ở mỗi môi trường đạt. Origin/MIME/body/type/quyền/error được siết; sửa đăng xuất game để thu hồi phiên thật, lỗi mạng/bảo trì có thử lại, cookie cũ bị từ chối. Đã rollback/khôi phục Worker staging mà revision head/lịch sử không đổi. Production giữ8 users/4 characters/24 posts/18 published và8 draft, không migration. Hai tài khoản vận hành đã khóa/thu hồi quyền. Chi tiết `security-release-2026-11-15.md` và evidence liên quan.

Làm việc tiếp trên nhánh cô lập `codex/portal-security`; checkout gốc và main.js đang làm song song được giữ nguyên. Gói deploy giữ game đang chạy, chỉ main/net/helper thay đổi cho đăng xuất. Tiếp theo C2 cache/SEO, dữ liệu wiki và E2E adapter chung, accessibility/hiệu năng và nghiệm thu F còn lại; mục tiêu đầy đủ vẫn active.

## Phase C2a cache đã triển khai

Runtime22d748a (GREEN68a4634, sửa revalidation sau RED695e232); productionbc30e1bc-e9f9-42b0-8e41-1191059d9ac5, stagingd49ce415-721e-4b5d-b9db-392d690ceb9c.89/89 test trên artifact,7 nhóm browser staging,5 probe cache/conditional/private ở mỗi môi trường và21 smoke production đạt. Cache guest HTML60s theo catalog/settings/public revision; Cookie/Auth/preview/search/lịch/trang chủ động bỏ qua. Snapshot public đọc trước lookup nên request mới sau hide không dùng nội dung cũ. Native fetch tìm ra lỗi no-cache không nhận304; đã sửa, review và kiểm lại staging trước production.

Không migration, không sửa game trong C2a. Production giữ8users/4characters/24posts/18published và8draft. Staging4fixture đã hidden; các QA được khóa/xóa quyền/thu hồi phiên. Bằng chứng và giới hạn tại `cache-release-2026-11-15.md`. C2b SEO/crawl/canonical vẫn chưa nghiệm thu; mở rộng wiki, E2E adapter chung, accessibility/performance và F còn lại vẫn thuộc mục tiêu đầy đủ. Tiếp tục commit và deploy sau mỗi phase đã kiểm.

## Phase C2b SEO đã triển khai

Runtime5406ba5, production4cc38fa8-08b7-4dbf-92b8-2b09ad271012; staging5ba7a10c-9ab7-497d-bd2a-d9fe3ea37a66.105/105 test trên artifact; crawl staging25 trang/22 URL sitemap và production43 trang/39 URL sitemap đều complete/ok=true, không lỗi trong phạm vi. Sửa canonical/OGURL/tiêu đề phân trang, mô tả riêng cho wiki và bài thiếu excerpt, loại Article/timestamp, sitemap category có dữ liệu, noindex tìm kiếm/nội dung tạm/staging. Cache được đổi phiên bản render. 21 smoke và5 probe cache/304/private mỗi môi trường đạt, game/CMS JS khớp gói.

Không thay DB hoặc nội dung/bản nháp trong C2b: production8users/4characters/24posts/18published và8draft; actor vận hành khóa/không quyền. Hai trang thông tin sử dụng vẫn là bản tạm noindex; đã hỏi người dùng tên/kênh liên hệ vận hành, chưa tự suy đoán hoặc phát hành chính sách pháp lý. Chi tiết/giới hạn tại `seo-release-2026-11-15.md`.

Tiếp theo mở rộng catalog theo các consumer game đã xác minh (hiện15 thuốc verified,144 mục legacy còn review); giữ ID và cờ adapter chung đang tắt cho đến E2E. Lịch/runtime, xuất bản nội dung đã review, accessibility, lab/field performance và nghiệm thu F còn lại vẫn thuộc mục tiêu đầy đủ. Không đánh dấu toàn bộ goal hoàn tất từ riêng các bằng chứng SEO này.

Người dùng đã chốt **không công khai** tên/thông tin nhận diện đơn vị/cá nhân vận hành và kênh liên hệ cá nhân. Không còn chờ người dùng cung cấp các trường đó để công bố; giữ kín theo lựa chọn này. Nội dung sử dụng/xử lý dữ liệu thực tế vẫn cần hoàn thiện, không tự điền danh tính/liên hệ hoặc cam kết pháp lý chưa kiểm chứng.

## Phase UI và catalog game đã triển khai

Theo yêu cầu mới “tối ưu và fix toàn bộ lỗi ui”, ưu tiên sửa portal giữ mỹ thuật hiện tại: vùng bấm/header/tablet/menu/keyboard, font/contrast/wiki/tag, biểu mẫu/error/loading, CMS trạng thái/empty/race và mục lục wiki không nhảy nội dung. Catalog tăng lên137verified:45maps/76monsters/15medicines/1item,106held. Runtime9e97670, công cụ QA74e84b0; production1c46890e-09fb-4d86-b2e8-48b1d07aa9e3 và staging221e1425-ccbe-41f9-9e7c-f1fbf6509d67.

118/118 test artifact,19 luồng browser+8zoom thật200%,95lượt local/100staging/85production ở5kích thước đạt. Crawl155staging/173production không lỗi trong phạm vi;21smoke+4cacheprobe mỗi môi trường đạt. Đo lab6mẫu production LCP428–1016ms,CLS0; không thay đo thực địa hoặc kiểm Safari/iOS thật. Hai tài khoản QA staging đã khóa/thu hồi quyền/phiên. Production vẫn8users/4characters/24posts/18published/10revisions; game files và cấu hình giữ baseline, shared-client flag0. Chi tiết/evidence tại ui-release-2026-11-15.md.

Mục tiêu tổng thể vẫn active. Tiếp theo còn E2E game trước bật adapter chung, đối chiếu lịch/nguồn đang held, hoàn thiện nội dung/chính sách theo lựa chọn không công khai, và nghiệm thu F/performance/accessibility còn lại. Không đánh dấu hoàn tất toàn bộ roadmap từ phase UI/catalog này.

## Phase client dùng catalog chung đã triển khai

Runtime d3daf35,production5c00b376-2db6-4f60-b125-7108f3eccf17;staginga04b2b72-726c-498c-b700-d8a3745d8b6e. Shared-client flag1 cả hai. Sửa lỗi bấm quái37 mở nhầm bản đồ37 bằng reference có nhóm trong UI, giữ nguyên mọi ID/API cũ; đồng bộ lựa chọn khi xoay màn hình và sửa URL ảnh HUD từ `/play/`. API game vẫn có đăng nhập, private,no-store ở200/304.

125/125 test artifact; full game local bằng Worker/D1/DO thật với actor riêng: selector→nhân vật→HUD→230desktop/230mobile,mọi fact verified,tìm không dấu/Trợ Thủ/xoay/retry đạt. Stage thật230→flag0legacy159→rollbackshared230 đã kiểm; wiki137 không đổi. Remote probe chỉ đọc bằng actor0privilege/0character, không vào game remote; cuối lượt logout/khóa/thu hồi phiên.25smoke+4cacheprobe mỗi môi trường và crawl155staging/173production đạt.8blobruntime/422nguồnkhác đã freeze và kiểm trước phát hành. Production vẫn8users/4characters/24posts/18published/10revisions. Chi tiết tại client-release-2026-11-15.md.

Mục tiêu toàn bộ vẫn active: cần đối chiếu/schema/consumer lịch, xuất bản bộ8cẩm nang sau duyệt thực tế, hoàn thiện điều khoản/chính sách mà không công khai danh tính/liên hệ cá nhân, đo5lượtprofileđồngnhất và chỉ kết luận fieldp75khi có bằng chứng thực, cùng các nghiệm thu F còn lại. Nguồn held không tự nâng verified; game baseline còn file server tùy chọn404 và preloader501 đã ghi rõ, không phải lỗi mới của adapter.
