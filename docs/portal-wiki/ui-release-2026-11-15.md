# UI portal và wiki dùng dữ liệu game

Ưu tiên mới của người dùng: tối ưu và sửa toàn bộ lỗi UI trong portal hiện tại, bao gồm trang chủ, wiki, bài viết/cẩm nang, đăng nhập/đăng ký, tài khoản và CMS. Giữ mỹ thuật kiếm hiệp đồng–mực–giấy cổ, cải thiện độ rõ và thao tác thay vì thay giao diện sang một phong cách khác. Tiếp tục commit và deploy mỗi phase đã kiểm; không công khai danh tính hay liên hệ cá nhân của người vận hành.

Baseline 60 lượt kiểm trên 375/390/768/1280/1440 không phát hiện tràn ngang/ảnh hỏng, nhưng vùng bấm header nhỏ và điều hướng tablet chật. Audit bổ sung axe-core4.10.3 trên browser thật phát hiện nhãn nhóm wiki9px tương phản thấp, link thiếu dấu hiệu phân biệt và nút trong trang nền giấy cần màu nền rõ ràng. CMS có nút mặc định, nhãn trạng thái tiếng Anh và phản hồi lỗi cũ có thể cướp focus bài đang sửa. Báo cáo cũ chỉ là phạm vi các trang đã duyệt, không có nghĩa mọi UI đã sạch lỗi.

Sửa header với vùng bấm44px, menu gọn tới1000px, Escape/focus-out/resize và tên tài khoản20 ký tự; link bỏ qua chuyển focus vào main. Làm rõ chữ và placeholder, giữ tag tin tức trên một dòng, footer dễ bấm, form/input đủ cỡ, checkbox không giãn toàn chiều rộng. Account/CMS chuyển một cột ở tablet và zoom. Thêm mục lục wiki bên phải trên desktop, thu gọn trên điện thoại; anchor tới section thật, số liệu dài được xuống dòng.

CMS dùng bảng màu có sẵn, tách tiêu đề/trạng thái/thao tác, dịch trạng thái sang tiếng Việt và có kết quả rỗng rõ ràng. Lỗi mạng và phản hồi không đọc được có hướng dẫn thử lại; giữ dữ liệu đang nhập, báo trạng thái bận, lỗi hiện hành nhận focus. Bộ đếm ngữ cảnh editor phân biệt chuyển bài với tìm kiếm danh sách: lỗi của bài cũ không chen vào bài mới, lỗi lưu bài hiện hành vẫn hiện nếu người dùng tìm bài trong lúc chờ. Không tự gửi lại thao tác ghi khi mất mạng.

Phase phát hành kèm catalog137 mục đã xác minh (45 bản đồ,76 quái,15 thuốc,1 vật phẩm), giữ106 mục chưa đủ bằng chứng ở diện review. Chi tiết nguồn,380 phép so sinh lực cấp50 và hành vi tiêu hao phù có trong báo cáo game-data. Bảo toàn159 ID game cũ; cờ game dùng adapter chung vẫn0 đến khi nghiệm thu E2E game. Không sửa gameplay, schema DB hoặc xuất bản8 draft.

Kiểm chứng gồm118 test, browser luồng lỗi mạng/CMS/race/menu/ảnh môn phái, zoom thật200% bằng chrome.tabs.setZoom (1280→640 CSS px,DPR1→2), và audit nhiều viewport với axe. Script audit khởi tạo complete=false trước startup và ghi lại thất bại để không giữ báo cáo xanh cũ. Axe là kiểm tự động trong phạm vi; không thay đánh giá của người sử dụng công nghệ hỗ trợ. Hiện dùng Chromium, chưa xác minh Safari/iOS thật hoặc số đo hiệu năng ngoài thực địa.

Gói phát hành đóng băng từ production5406ba5/version4cc38fa8; overlay14 blob runtime đã review, kiểm cả hai cấu hình và các nguồn/metadata không đổi. Deploy từ artifact đầy đủ, không từ worktree có junction backups. Sau commit và kiểm artifact: staging, audit/crawl/smoke/cache trên origin thật; chỉ chuyển production khi đạt, rồi kiểm và commit bằng chứng.

Staging đầu4edc6dc3: crawl155 trang/147 URL sitemap,21 smoke và4 probe cache đạt. Audit95 lượt không có overflow/ảnh hỏng/axe finding;5 HTTP404 là cùng một guide chỉ tồn tại public trên production, chưa public staging. Chuyển chọn bài từ sitemap staging thật, giữ bản báo cáo thất bại để truy vết; không xuất bản nội dung nhằm làm test xanh. Đo lab tìm CLS0,08669 ở wiki mobile, attribution là thân bài dịch từy489 sangy349 khi script đóng mục lục. RED7d4fb1f trì hoãn script1200ms tái hiện; SSR đổi sang đóng sẵn, desktop được mở bằng script, và render cache đổi phiên bản. Native details vẫn thao tác được khi không có JS. Kiểm lại19 luồng và8 zoom thật đạt;118 test đạt. Tiếp tục staging cuối trước production.

## Trạng thái

Đang nghiệm thu trước phát hành. Các version triển khai và kết quả cuối sẽ bổ sung sau khi quan sát được trên staging/production.
