# Phase E2a — nội dung nháp và giao diện xem trước

## Đầu ra đã triển khai

Ngày 14/11/2026, tám cẩm nang đã nhập qua API biên tập thật ở staging và production. Đã review nội dung với 18 nguồn trong artifact game đang chạy, không phải bản game đang sửa song song. Ma trận tại `content-matrix.md`; hash/bản áp dụng tại `evidence/content-sources-e2.json`.

- Production: https://vltk-web.khoa-vnd92.workers.dev/admin/ ; Worker `51249cd0-ab3a-4a14-9b4a-7d2b97c1eff5`.
- Staging: Worker `a66e0fb1-22c0-45a6-8e35-c80ec1ff7769`, dùng origin portal riêng.
- Commit nhập nháp: RED `dde08f4`, GREEN `095c12f`; kiểm preview `c7d46fd`. Sửa badge: RED `6218c85`, GREEN `4959d89`.
- Bản nguồn nội dung được đối chiếu ở Worker `a975f632-79a2-4562-8b8e-359b2d9256b3`; bản sửa sau chỉ đổi trình bày preview, cả 18 tệp nguồn đã review giữ nguyên hash.

Hai bài `bat-dau-choi` (id2) và `ngu-hanh-co-ban` (id3) được thêm revision1 nháp; bản công khai và tác giả3 giữ nguyên. Sáu bài mới ở draft. Production có24 bài, vẫn18 bài published; cả8 head mới là draft revision1. Bản legacy của hai bài cũ được lưu ở revision0.

Nhập lại ở cả hai môi trường đều skip8, không thêm revision trùng. Trong lần nhập nháp, hash/status của8 URL cẩm nang, sitemap và trang thuốc liên quan trước/sau giống nhau. Việc deploy CSS sau đó có đổi URL phiên bản tài nguyên trong HTML, không đổi public projection của bài viết. Evidence: `content-import-{staging,production}-first.json` và bản không có hậu tố first.

## Quyền và dữ liệu

Mỗi môi trường có một tài khoản nhập liệu riêng, chỉ được gán editor tạm thời, không gameadmin. Tài khoản production được thêm vào7 tài khoản có sẵn, thành8; đây là tài khoản vận hành bị khóa, không tạo nhân vật. Số nhân vật production vẫn4. Sau nhập và sau kiểm preview đều chạy cleanup trong finally: khóa tài khoản, xóa editor, tăng phiên bản phiên đăng nhập, ghi audit. Kiểm D1 cuối xác nhận admin0/editor0/locked1. Không ghi đè hoặc xóa tài khoản/người chơi để rollback nội dung.

Đã xuất backup riêng trước thao tác ghi. Phase này không thêm migration và không đổi schema. Không lưu mật khẩu, cookie, backup SQL hay URL tải backup trong Git/tài nguyên website. Actor ID trong history/audit giúp phân biệt thao tác nhập tự động với tác giả cũ.

## Kiểm chứng

- 61/61 test đạt; tám test mới gồm CMS thật trên SQLite, CAS409, không ghi đè nháp khác, giữ public/author, nhập lại không tăng revision, nguồn entity thật, chặn admin/nguồn ngoài và không tự retry POST. Bộ test có sẵn kiểm quyền publish ở HTTP.
- Coverage riêng `guide-import.mjs`:100% dòng,90,85% nhánh; không dùng tỷ lệ này để nói toàn dự án được phủ.
- 16 preview staging ở390px và1440px đạt: tiêu đề, đoạn nội dung, revision đúng; private/no-store, noindex, không overflow. Kiểm trực tiếp nhãn phiên bản phải nhìn thấy, không chỉ tồn tại trong DOM.
- Tìm ra `inner.css` ẩn toàn bộ eyebrow, khiến nhãn xem trước không hiện. Đã giữ class riêng và badge tương phản; test đỏ xác nhận display:none, test xanh local và16 preview staging xác nhận nhìn thấy.
- Production sau deploy đạt20 kiểm tra chỉ đọc (auth, wiki/search/ETag/sitemap/private paths/play và hash main.js/net.js). Gói phát hành vẫn giữ game đã xác minh, Phong/PveWorld và cấu hình vận hành.
- Asset gate local72/72; hai file CSS mới được kiểm HTTP/hash ở cả staging và production, HTML trỏ đúng CSS_V `2a62a3c159`. Không lặp lại đo toàn bộ asset/performance vì phase chỉ đổi preview/CSS; bằng chứng72 tài nguyên origin trước vẫn là checkpoint trước.
- Review độc lập nội dung và công cụ đã xử lý hết finding trong phạm vi. Chấp thuận nội dung chỉ cho nhập nháp, chưa xuất bản.

## Còn lại

Đây là E2a, chưa phải nghiệm thu bảo mật E2 toàn bộ hoặc F. Tiếp theo kiểm thiếu/null Origin, giới hạn body, URL/upload/quyền và audit; rồi cache/SEO/accessibility/hiệu năng, mở rộng nhóm wiki và E2E client dùng catalog chung. Tám bài chưa được xuất bản; client dùng adapter chung vẫn tắt. Chưa diễn tập rollback Worker đầy đủ hoặc có số đo field.

- Kiểm guest trên cả8 URL preview mỗi môi trường:16/16 đều bị từ chối/đưa về đăng nhập sau khi đã kiểm preview có đăng nhập; không nhận HTML nháp qua cache. Evidence: `content-preview-guest-denials.json`.
