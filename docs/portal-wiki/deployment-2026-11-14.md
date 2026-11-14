# Phát hành portal V2, wiki và CMS — 14/11/2026

## Đã phát hành

- Production: https://vltk-web.khoa-vnd92.workers.dev/ ; wiki: /wiki/ .
- Worker version: `a975f632-79a2-4562-8b8e-359b2d9256b3`, deployment `663c9155-edd9-4998-9548-99574dceb97f`, 100% lưu lượng.
- Staging riêng: https://vltk-web-portal-staging.khoa-vnd92.workers.dev/ ; version `6d319864-0560-40be-ada2-98232745c1c2`.
- Commit: `4f8400f` upload/phân trang; `9615045` chờ CMS sẵn sàng; `825dbb4` revalidate ETag sau nén; `b51ee70` kiểm tra guest GET chịu lỗi kết nối tạm thời.
- Bật portal V2, wiki và CMS V2. Wiki công khai 15 mục thuốc đã xác minh. Cờ chuyển tra cứu trong client game vẫn tắt.
- Giữ game từ bản `7b85c2b78a8c05741607ae9ccd79a72ff00121cf`: đã đối chiếu 181 nguồn với Worker production cũ. Gói tách riêng giữ Phong/PveWorld, migration tags và cấu hình vận hành. Không đưa thay đổi game đang làm song song vào lần phát hành này.

## Dữ liệu và kiểm chứng

- Backup production mới đã xuất riêng, phục hồi lên bản sao, áp migration, đóng/mở lại và kiểm integrity. Backup hash và số dòng tại `evidence/cms-production-migration-copy.json`. Backup/khóa/tài khoản QA thô không nằm trong Git hoặc tài nguyên website.
- Chỉ áp `0018_cms_revisions.sql` trên staging và `0014_cms_revisions.sql` trên production; không chạy lại chuỗi migration cũ. Production sau migration vẫn 18 bài, 7 tài khoản, 4 nhân vật và có đủ 4 bảng CMS mới.
- 53/53 kiểm thử trên chính gói phát hành đạt; trong đó script portal thực hiện thêm 27 assertion. Không cộng thành 80 test độc lập.
- Trình duyệt staging đạt toàn luồng editor/admin/guest: upload; nháp; xuất bản; xung đột409; sửa nháp giữ public; phục hồi; ẩn; liên kết wiki; phân trang/tìm kiếm; giữ chữ đang gõ khi POST/GET trả muộn; module tải chậm. `evidence/cms-staging-browser.json` complete=true.
- Staging asset/MIME 72/72 đạt sau kiểm lại hai GET/HEAD bị lỗi mạng tạm thời. Bộ kiểm tra chỉ retry bounded GET; không tự lặp thao tác ghi.
- Production đạt 20 kiểm tra chỉ đọc: trang chủ V2, wiki, tìm kiếm không dấu, ETag304 qua nén, sitemap, auth, private paths404 và /play/. Hash main.js/net.js không đổi.
- Production browser ở390px/1440px: trang chủ và wiki trả200, không overflow, không lỗi ảnh phía trên màn hình, không pageerror/HTTP>=400 trong lượt kiểm. Ảnh tại `evidence/production-home-*.png`, `production-wiki-*.png`.
- Bốn tài khoản được tạo để kiểm staging đã bị khóa, bỏ admin và editor; truy vấn xác nhận số còn quyền hoặc chưa khóa bằng0. Không tạo tài khoản QA trên production.
- Các bản sửa runtime đã được review độc lập, không còn finding actionable trong phạm vi đã review.

## Giới hạn và vận hành tiếp

- Tám guide vẫn là bản draft trong nguồn; chưa nhập hoặc đăng lên production. Chưa gán editor cho tài khoản thật. Admin hiện tại có thể dùng CMS để phân quyền.
- Wiki chưa mở toàn bộ144 mục legacy còn lại; dữ liệu chưa đủ bằng chứng vẫn không công khai như dữ liệu verified. Chưa chuyển client game sang adapter chung và chưa E2E luồng đó.
- Chưa nghiệm thu field performance, shared HTML cache, toàn bộ accessibility/SEO hoặc audit bảo mật toàn hệ thống. HTML wiki đang no-store; không suy diễn kết quả lab local thành tốc độ thực tế của mọi người chơi.
- Trước rollback về Worker cũ phải dừng thao tác biên tập và chặn endpoint ghi nội dung, rồi đối chiếu public projection/head. Không cho mã CMS cũ ghi sau khi đã có revision mới. Giữ schema bổ sung/lịch sử, không drop bảng để rollback. Chưa tuyên bố diễn tập rollback Worker remote đã hoàn tất.
- Quy ước người dùng: mỗi phase hoàn thành đều commit, nghiệm thu staging, deploy production và kiểm tra lại origin thật trước chuyển phase.

- Asset/MIME production cuối cùng đạt72/72. Bốn HEAD bị lỗi kết nối trong lượt đầu đã được kiểm lại: đều200 và đúng MIME. Evidence giữ cả lỗi ban đầu và kết quả kiểm lại tại vidence/release-assets-production.json.
