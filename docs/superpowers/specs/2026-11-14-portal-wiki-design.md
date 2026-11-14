# Thiết kế nâng cấp portal và wiki Huyền Thiết Khai Phong

Ngày: 14/11/2026 (UTC+7). Trạng thái: thiết kế chi tiết đề xuất để duyệt trước khi viết mã.

## 1. Quyết định sản phẩm

Người dùng đã chọn nâng cấp portal hiện tại, cân bằng người mới và người đang chơi; wiki dùng chung dữ liệu game. Giữ Cloudflare Worker, D1, R2, tài khoản hiện có và đường vào `/play/`. Không viết lại toàn bộ hoặc bổ sung framework giao diện trong đợt này.

Hai hành trình chính:

- Người mới: nhận diện game → Bắt đầu chơi → đăng ký/đăng nhập → chọn nhân vật → chơi.
- Người đang chơi: tìm kiếm → xem dữ liệu đúng phiên bản → xem nguồn nhận/lịch hoạt động → quay lại game.

Phạm vi gồm giao diện portal, nội dung, wiki, tìm kiếm, quyền biên tập và tối ưu các luồng này. Không đổi công thức game, nền kinh tế, cơ chế chiến đấu hoặc giao thức lưu nhân vật. Không thêm nạp tiền, chatbot, bình luận hay wiki cho cộng đồng tự sửa trong lần phát hành đầu.

## 2. Bằng chứng từ mã nguồn

Đường dẫn trong tài liệu tính từ thư mục `WEB VERSION`.

| Thành phần | Hiện trạng đã đọc | Hệ quả thiết kế |
|---|---|---|
| `portal/src/server.js`, `view.js`, `reference-view.js` | HTML dựng tại máy chủ, CMS và tài khoản dùng chung backend | Mở rộng các module nhỏ quanh kiến trúc hiện tại |
| `portal/public`, `portal/tools/build-css.mjs` | Có ảnh mobile, WOFF2, CSS bundle và hash phiên bản | Tối ưu dựa trên đo lại; không coi báo cáo 11/11 là baseline hiện tại |
| `backend/src/tra-cuu.json` | 159 mục: 80 bản đồ, 60 quái, 15 thuốc, 1 vật phẩm, 3 hướng dẫn; `luc=0` | Đây là nguồn khởi đầu, chưa phải wiki đầy đủ hoặc bằng chứng đã cập nhật |
| `backend/src/api/tracuu.js` | Dùng JSON đóng gói, ETag theo `v`; khi thiếu thời gian dùng thời gian hiện tại | Wiki phải lưu thời điểm xác minh thật, không dùng thời điểm request làm ngày cập nhật |
| `backend/src/index.js` | Tra cứu và lịch hoạt động thuộc bảng API yêu cầu đăng nhập | Tạo đường công khai riêng, không bỏ bảo vệ các API game |
| `backend/src/lich.js` | Đọc lịch D1, lỗi đọc có thể rơi về lịch mặc định; trạng thái `dang` dùng cửa sổ 10 phút | Lịch công khai cần nguồn/trạng thái rõ; không gọi đây là thời gian thực của toàn bộ sự kiện |
| `portal/migrations`, `backend/staging-migrations` | Hai chuỗi migration khác nhau; migration CMS ghi chú lịch sử áp thủ công | Đối chiếu schema thực trước khi áp thay đổi; không chạy lại cả chuỗi một cách mù quáng |
| `portal/test/portal.test.mjs` | Có kiểm tra tài khoản/CMS/ảnh; một kiểm tra ràng buộc đủ 22 chân dung trong HTML | Giữ độ phủ môn phái, chuyển kiểm thử sang hành vi khi thay cách tải ảnh |

Các phát hiện trên là kiểm tra mã tại workspace, không chứng minh production đã triển khai cùng phiên bản. Chưa đo live, chạy audit bảo mật hay xác minh toàn bộ nguồn nội dung trong công việc thiết kế này.

## 3. Cấu trúc thông tin và đường dẫn

Menu desktop: Trang chủ · Bắt đầu chơi · Wiki · Tin tức · Sự kiện. Bên phải: Tài khoản và Chơi ngay. Mobile: logo, tìm wiki, menu; nút Chơi ngay dễ tiếp cận nhưng không che nội dung hoặc bàn phím.

| Đường dẫn | Vai trò |
|---|---|
| `/` | Trang chủ, hai lối vào rõ ràng |
| `/huong-dan/bat-dau-choi/` | Hành trình tân thủ, giữ liên kết hiện có |
| `/huong-dan/` và bài con | Bài biên tập/cẩm nang, giữ URL cũ |
| `/wiki/` | Cổng tra cứu, nhóm nội dung, ô tìm kiếm |
| `/wiki/ban-do/`, `/wiki/quai/`, `/wiki/thuoc/`, `/wiki/vat-pham/` | Nhóm dữ liệu khởi đầu |
| `/wiki/{nhom}/{id}/{slug}/` | Trang thực thể; ID ổn định, slug dùng để đọc |
| `/wiki/tim-kiem/?q=...&nhom=...&page=1` | Kết quả tìm kiếm có phân trang |
| `/wiki/hoat-dong/` | Lịch và liên kết tới hướng dẫn hoạt động đã duyệt |
| `/api/portal/wiki/search` | Tìm kiếm công khai, chỉ trả trường đã cho phép |
| `/api/portal/activities` | Lịch công khai, không chứa tiến độ nhân vật |

Môn phái/kỹ năng là nhóm mở rộng sau khi xác minh nguồn. Không tạo trang danh mục trống để làm đầy menu. Bài hướng dẫn cũ giữ canonical riêng; trang thực thể liên kết tới bài giải thích, không sao chép nguyên bài. Slug cũ chuyển 301 sang slug mới theo cùng ID. ID chứa ký tự đặc biệt phải được mã hóa theo từng đoạn URL và kiểm tra sau giải mã.

## 4. Thiết kế giao diện

### Trang chủ

Thứ tự nội dung:

1. Header nhỏ, banner thông báo quan trọng nếu có bài còn hiệu lực.
2. Hero cổ phong: logo, một câu định vị, Chơi ngay, Bắt đầu chơi. Desktop hero tối đa khoảng 560px; mobile khoảng 360px, điều chỉnh khi thử chữ và asset thật.
3. Ô tra cứu và liên kết nhanh: vật phẩm, bản đồ, hoạt động. Người chơi cũ tiếp cận ngay dưới hero.
4. Hai khối đồng cấp: “Mới nhập giang hồ” (ba bước) và “Hoạt động sắp tới” (tối đa ba mục).
5. Trưng bày môn phái: ảnh phái đang chọn, đặc trưng và đường tới cẩm nang. Không tải ảnh tất cả phái ngay lần đầu.
6. Tin mới/sự kiện: ưu tiên thông tin đang có hiệu lực, ngày rõ ràng.
7. Hỗ trợ, cộng đồng, điều khoản và chính sách.

Khi chưa có lịch xác minh, thay khối lịch bằng liên kết “Xem hướng dẫn hoạt động”; không dựng giờ giả. Khi chưa có tin, hiển thị thông báo rỗng ngắn, không tạo bài mẫu trên production.

### Wiki desktop

Header gọn → breadcrumb → tên và mô tả → dữ liệu chính bên trái, mục lục bên phải → nguồn nhận/liên kết liên quan → bài hướng dẫn → phiên bản và ngày xác minh. Tìm kiếm luôn dễ tiếp cận. Bề rộng vùng đọc khoảng 760px; cả bố cục tối đa 1200px.

### Wiki mobile

Một cột; chữ nội dung 16px trở lên, giãn dòng khoảng 1,6. Mục lục thu gọn thành nút. Bảng chuyển thành cặp nhãn–giá trị khi phù hợp; bảng cần so sánh được cuộn ngang trong vùng có nhãn. Trạng thái tìm kiếm, không có kết quả và lỗi mạng đều có lời giải thích và cách tiếp tục.

### Hệ thống hình ảnh

Theo `../DESIGN.md`: mực nâu, đồng hun, vàng giấy và dấu triện. Trang chủ có chiều sâu hình ảnh; trang wiki dùng nền ổn định, ít texture. Font tiêu đề hiện có; font nội dung hệ thống. Dùng token chung cho màu, khoảng cách, nút, trạng thái focus, đường viền. Không thay toàn bộ asset nhận diện đã duyệt.

Vùng bấm mục tiêu ít nhất 44×44px; tương phản chữ thường tối thiểu 4,5:1. Tab môn phái dùng được bằng bàn phím, menu đóng bằng Esc và trả focus; hỗ trợ reduced motion. Kiểm tra ở 375, 390, 768, 1280 và 1440px, zoom 200%.

## 5. Kiến trúc dữ liệu dùng chung

```mermaid
flowchart LR
  A[Dữ liệu thực sự được game sử dụng] --> B[Adapter và kiểm chứng nguồn]
  B --> C[Catalog công khai có phiên bản]
  C --> D[API tra cứu tương thích client]
  C --> E[Wiki HTML và tìm kiếm]
  F[CMS: bài hướng dẫn và mô tả] --> E
  G[Lịch D1 và trạng thái tính năng] --> H[Bộ đọc lịch có trạng thái lỗi rõ]
  H --> I[Lịch công khai]
  H --> J[Adapter lịch trong game]
```

Chọn catalog JSON sinh khi build cho dữ liệu tĩnh. D1 giữ bài biên tập và lịch động; chưa tạo cơ sở dữ liệu thứ hai để lưu bản sao tất cả thông số game. Portal đọc module catalog nội bộ, không tự gọi vòng HTTP vào API game và không tải bundle game trong trình duyệt để trích xuất nội dung.

### Hợp đồng catalog

`Catalog = {schemaVersion: 1, dataVersion, generatedAt, verifiedAt, sourceManifest, entries}`.

`Entry = {key, kind, sourceId, slug, name, aliases, summary, icon, facts, relations, verification, verifiedAt}`.

- `key` là `${kind}:${sourceId}`; không dùng slug làm khóa.
- `kind`: `map | monster | medicine | item | guide | activity | faction | skill`.
- `facts`: danh sách `{label, value, unit?}`; chỉ chấp nhận giá trị scalar công khai, không HTML.
- `relations`: danh sách `{type, targetKey}`; mọi đích phải tồn tại và được phép công khai.
- `verification`: `verified | needs-review`. Chỉ `verified` được đưa vào bản public.
- `sourceManifest`: đường dẫn và hash nguồn, revision của dữ liệu, phép kiểm đã thực hiện; giữ nội bộ. Public chỉ thấy dataVersion và thời điểm xác minh.
- `generatedAt` là lúc build; `verifiedAt` là lúc đối chiếu; hai giá trị không được thay thế cho nhau.
- `dataVersion` là hash nội dung chuẩn hóa và manifest, không phụ thuộc thời gian build. Cùng đầu vào tạo cùng version.

Không công khai đường dẫn nội bộ, dữ liệu tài khoản/nhân vật, cấu hình quản trị hoặc trường không nằm trong danh sách cho phép. Nội dung hiện có có chữ `City`, `Field`, `Cave`, mã animation: adapter chuyển loại địa hình sang tiếng Việt, loại mã kỹ thuật khỏi mô tả cho người chơi.

### Kiểm chứng nguồn

Đợt đầu đối chiếu 159 mục với nguồn mà runtime đang sử dụng; số lượng public có thể ít hơn 159 nếu không xác minh được. Các file `item-catalog.json`, `ten-ban-do.json`, `thuoc-heal.json`, `drops*.json`, `travel-catalog.json` là ứng viên cần truy vết consumer; không mặc định file tồn tại là nguồn chuẩn.

Nguồn rơi chỉ xuất khi xác minh chuỗi quái → nhóm rơi → vật phẩm trong cấu hình hiệu lực. Không công khai một con số xác suất nếu còn điều kiện, trọng số hoặc phép tính chưa được đối chiếu. Mục chưa đủ bằng chứng nằm trong báo cáo nội bộ, không dựng trang SEO mỏng.

Build kiểm tra trùng khóa, ID mất, liên kết gãy, asset thiếu, sai schema và nguồn thay đổi nhưng thiếu phê duyệt. Lỗi làm build không thể phát hành; bản production đã duyệt giữ nguyên. Không tự sửa dữ liệu game để làm wiki hợp lệ.

### Tương thích với game

Sinh adapter trả đúng cấu trúc `{v,luc,nhom:[{id,ten,muc:[{id,ten,ic,tom,tim,noi}]}]}` mà client đang dùng. Giữ ID nhóm, ID mục, kiểu khối nội dung và cơ chế đăng nhập. Chỉ đổi nguồn cấp cho `/api/tra-cuu` khi test tương thích và tra cứu bằng trình duyệt trong game đạt. Mục bị loại khỏi public vẫn có thể tồn tại trong dữ liệu riêng của game; không làm mất chức năng game để phục vụ wiki.

### Lịch hoạt động

Public trả `{serverTime, timezone:'Asia/Ho_Chi_Minh', source:'configured'|'default'|'unavailable', items}`. `items` chỉ gồm id, tên, giờ, nextStart, enabled và URL hướng dẫn. Chỉ dùng `configured` khi đọc D1 thành công; lịch mặc định có nhãn dự kiến. Lỗi D1 trả trạng thái không khả dụng, không giả lịch mặc định thành lịch xác thực.

Không dùng cửa sổ `dang` 10 phút hiện tại để tuyên bố sự kiện còn mở. Đợt đầu hiển thị giờ bắt đầu và “Theo lịch”; trạng thái mở/đóng chỉ xuất khi có nguồn runtime phù hợp. Kiểm tra hoạt động tắt và qua nửa đêm UTC+7. Cache tối đa 30 giây; dừng refresh khi tab ẩn.

## 6. Nội dung và CMS

Giữ `portal_posts` cho news/event/guide. Bổ sung bảng liên kết `portal_post_entities(post_id, entity_key)` để gắn bài với thực thể; không nhét thông số game vào bài dưới dạng bản sao thủ công.

Bộ nội dung đầu tiên gồm tám bài: Bắt đầu chơi; Điều khiển PC/mobile; Chọn môn phái; Ngũ hành; Luyện cấp và di chuyển; Vật phẩm và trang bị; Lịch hoạt động; Tài khoản và hỗ trợ. Tận dụng bài đã có sau khi đối chiếu, không ghi đè tự động bản biên tập mới hơn.

Mỗi bài có: mục đích, điều kiện, các bước, lưu ý phiên bản, bài liên quan; tác giả/người duyệt lưu nội bộ. Hướng dẫn lỗi tài khoản không hứa tính năng khôi phục chưa tồn tại. Bài sự kiện bổ sung `starts_at`, `ends_at`, timezone; phân biệt thời gian đăng bài với thời gian sự kiện.

Luồng biên tập: nháp → xem trước → duyệt/xuất bản hoặc hẹn giờ → ẩn. Giữ trạng thái hiện tại `draft/published/hidden`, không cần hệ workflow mới. Bài nháp luôn `no-store` và `noindex`, yêu cầu quyền; thời điểm hẹn giờ lọc tại truy vấn public.

Quyền:

| Vai trò | Quyền |
|---|---|
| Người chơi | Đọc public, quản lý tài khoản của mình |
| Biên tập viên | Tạo/sửa nháp, xem trước; không xuất bản, quản lý tài khoản hay cấu hình |
| Quản trị viên hiện có | Duyệt/xuất bản, khôi phục bản nội dung, gán quyền CMS |

Dùng bảng `portal_roles` riêng; không gán `users.admin` cho biên tập viên vì cờ này còn liên quan quản trị game. Bảng `portal_post_revisions` giữ snapshot trước sửa; dùng revision số nguyên và compare-and-swap để hai người không ghi đè nhau. Khi sửa bài đã xuất bản, editor tạo bản nháp revision; nội dung public chỉ đổi khi admin duyệt. Chỉ admin sửa bài public trong CMS hiện tại sau khi thêm kiểm tra quyền; endpoint cũ không được bỏ qua chính sách mới.

Đợt đầu giữ định dạng văn bản/heading an toàn hiện có, bổ sung renderer cho liên kết và bảng có cấu trúc nếu cần. Không mở raw HTML. Nếu sau này dùng Markdown giàu định dạng, tắt HTML và lọc URL/nội dung theo allowlist.

## 7. Tìm kiếm, SEO và lỗi

Chuẩn hóa Unicode, bỏ dấu, đổi đ/Đ, trim và gộp khoảng trắng. Thứ tự xếp hạng: đúng tên → tiền tố tên → aliases → từ khóa mô tả; đồng điểm sắp theo key để phân trang ổn định. MVP chưa cần fuzzy search hoặc dịch vụ tìm kiếm ngoài.

Tối đa 120 ký tự truy vấn, 20 kết quả/trang; nhóm không hợp lệ trả 400; truy vấn rỗng hiển thị danh mục. Form GET hoạt động khi tắt JS; JS chỉ nâng cấp trải nghiệm. Không đưa toàn bộ catalog vào HTML hoặc tải chỉ mục lớn khi mở trang chủ.

Trang thực thể trả sẵn HTML với title, description, canonical, breadcrumb và JSON-LD đúng loại; chỉ dùng thuộc tính phản ánh nội dung thật. Sitemap chỉ có trang đã xác minh và bài đã xuất bản, `lastmod` là thời điểm nội dung thay đổi. Kết quả tìm kiếm và trang nháp `noindex`; 404 có ô tìm và liên kết về danh mục. API lỗi không trả stack trace hoặc câu SQL.

## 8. Bảo mật và hiệu năng

Kiểm tra quyền tại server cho mọi thao tác; giữ chống cross-origin và bổ sung test thiếu/null Origin theo chính sách hiện hành. Không dùng SameSite như biện pháp CSRF duy nhất. Đăng nhập giới hạn theo IP và tài khoản với phản hồi không tiết lộ tài khoản tồn tại; không khóa vĩnh viễn tài khoản chỉ vì IP ngoài thử sai. Đổi mật khẩu/khóa tài khoản tiếp tục thu hồi phiên cũ.

Upload chỉ cho vai trò được phép, hạn 8MB hiện có, kiểm tra chữ ký file và kích thước ảnh; chặn SVG/HTML, file giả MIME và ảnh có kích thước giải nén vượt ngưỡng được đo trên staging. Không fetch URL tùy ý ở server để tạo ảnh preview. Audit ghi người thực hiện, hành động, mục tiêu và revision; không ghi mật khẩu, cookie/token.

HTML có tài khoản/nháp: `private, no-store`, không đưa vào shared cache. Wiki JSON công khai giống nhau cho mọi người, không set cookie; cache theo dataVersion. HTML wiki ẩn danh cache tối đa 60 giây, khóa gồm catalog version và content revision; cookie request bỏ qua shared HTML cache. Bài bị ẩn: kiểm tra trạng thái public trước khi dùng cache nội dung, tránh lộ bài đã gỡ. Asset có hash dùng cache dài; asset không hash giữ TTL có giới hạn.

Mục tiêu nghiệm thu (chưa phải số đo hiện tại):

| Tiêu chí | Mục tiêu |
|---|---|
| Core Web Vitals thực tế, p75 | LCP ≤2,5s; INP ≤200ms; CLS ≤0,1 |
| Trang chủ lần đầu mobile | Transfer tổng ≤1,2MB trong kịch bản tải trang chuẩn, không tương tác gallery |
| Trang wiki thông thường | Transfer tổng ≤500KB; không tải bundle game |
| CSS + JS portal | Tổng nén ≤150KB cho trang chủ, ≤100KB cho trang wiki |
| Kiểm thử lab | 5 lượt cùng thiết bị/profile mạng, lưu từng lượt và median; không dùng lab thay kết quả thực tế |
| Nội dung public | 100% trang dữ liệu có nguồn nội bộ, phiên bản, ngày xác minh |
| Liên kết | Không có đích nội bộ gãy trong catalog/bộ bài phát hành |

Các budget là ràng buộc thiết kế; điều chỉnh phải có bằng chứng đo và quyết định ghi lại. Không báo đạt INP thực tế nếu chưa đủ tương tác/lưu lượng. Thu thập số liệu tổng hợp về mở trang, bấm Chơi ngay/Bắt đầu chơi, tìm không thấy; không ghi truy vấn nguyên văn mặc định vì người dùng có thể nhập thông tin cá nhân.

## 9. Phát hành và quay lại bản trước

Cờ cấu hình mặc định tắt: `PORTAL_V2_ENABLED`, `PORTAL_WIKI_ENABLED`, `PORTAL_WIKI_SHARED_CLIENT_ENABLED`. Cờ đọc ở server; không đưa bí mật vào public. Bật giao diện và wiki độc lập trên staging. Chuyển client sang adapter chung sau cùng.

Thay đổi DB theo hướng thêm bảng/cột, không drop/rename bảng tài khoản hoặc nhân vật. Mỗi migration có bài kiểm schema từ bản mới và bản đang dùng; ghi mapping staging/production vì thứ tự hiện khác nhau. Backup và kiểm tra khôi phục trước đợt có thay đổi DB.

Rollback: tắt cờ phần mới, đưa Worker/catalog về artifact đã xác minh trước đó; giữ migration bổ sung để mã cũ còn chạy. Không dùng khôi phục toàn bộ DB game làm bước rollback mặc định vì sẽ mất tiến độ người chơi. Mỗi lần phát hành ghi Worker version, catalog hash, content revision và migration đã áp. Khi rollback phần game, wiki phải đi kèm catalog phù hợp hoặc tạm tắt.

## 10. Chia phần và tiêu chí hoàn tất

1. Baseline và kiểm kê nguồn: biết bản đang chạy, đường dữ liệu, schema, điểm nghẽn; không có thay đổi hành vi.
2. Nền dữ liệu chung: validator, manifest, catalog public; test adapter nhưng chưa chuyển client.
3. Wiki đọc được: HTML, tìm kiếm, liên kết bài, lịch có trạng thái nguồn.
4. Trang chủ và hệ thống hình ảnh: hai hành trình hoàn chỉnh, mobile và hiệu năng đạt budget.
5. CMS, quyền và nội dung: tám bài được đối chiếu, revision/preview/quyền hoạt động.
6. Phát hành: test hồi quy tài khoản/game, kiểm tra cache/asset/routes, diễn tập rollback, bật từng cờ và theo dõi.

Mỗi phần có thể review và nghiệm thu riêng. Không coi việc tạo đủ trang là hoàn tất nếu chưa đối chiếu nội dung và thử luồng thực tế.

## 11. Tài liệu tham khảo

- Định hướng sản phẩm: `../PRODUCT.md`, `../DESIGN.md` (từ gốc WEB VERSION).
- Báo cáo lịch sử: `portal/docs/BAO-CAO-TOI-UU.md`, không dùng số đo cũ làm kết quả mới.
- Cloudflare Worker/static routing: https://developers.cloudflare.com/workers/static-assets/routing/worker-script/
- Cloudflare D1 migration commands: https://developers.cloudflare.com/workers/wrangler/commands/d1/
- OWASP CSRF: https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
- OWASP XSS: https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
- Core Web Vitals: https://web.dev/articles/vitals

Các tài liệu Cloudflare/OWASP được đối chiếu ngày 14/11/2026; áp dụng cụ thể vẫn phải được test trên dự án.
