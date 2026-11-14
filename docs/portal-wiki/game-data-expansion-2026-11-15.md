# B1/C1 — mở rộng dữ liệu game đã đối chiếu

Tiếp tục thiết kế đã duyệt, không sửa công thức hoặc cấu hình gameplay. Nguồn là artifact production5406ba5/version4cc38fa8 đã phát hành, không dùng checkout game đang sửa song song. Dữ liệu full-map nằm trong bộ asset hiện hữu; build cho phép chỉ định WIKI_SOURCE_ROOT tới artifact, vẫn kiểm hash từng nguồn và ghi target ở repository hiện tại.

Đã truy vết main.js nạp map/maplist/monsters/full-index, mergeFullMaps gộp theo map key, bỏ quái thường ở thành/thôn và chỉ dùng zone-mobs fallback khi danh sách gốc không có mẫu hợp lệ. Có55 zone sau gộp;46 thuộc khu vực chính/phụ/thành/thôn,9 zone hoạt động cần tiếp tục kiểm điều kiện. World.spawnMob ưu tiên maplist.autoLevel; nhip dùng bai-cap để chuẩn hóa quái thường. Ghi cấp theo hai bảng này khi khớp, không dùng dải gợi ý giao diện làm cấp quái. Ví dụ Dược Vương Cốc hiển thị1–10 nhưng hai bảng runtime đều15.

Quái công khai phải xuất hiện trong danh sách quái thường hiệu lực của một map đã xác minh và có pool sinh lực hợp lệ mà mobhp.js đọc. Dùng mốc so sánh cấp50,5 ngũ hành, ghi rõ là sinh lực gốc; không tuyên bố là HP trùm/tinh anh hoặc HP sau cân bằng bãi. Không công khai mã animation hoặc đường dẫn nguồn. Các mẫu trùng tên hiển thị được giữ review đến khi phân biệt được đúng ý nghĩa, không tạo hàng loạt trang gần trùng để tăng số lượng.

Thổ địa phù lấy tên từ vat-pham.json; itemdb/main.dungPhu xác định bùa về thành và giới hạn nơi dùng, backend.thanh.phu trừ1 tấm. Không sao chép diễn giải PC về chọn tùy ý điểm đến hoặc giá chưa đối chiếu. Liên kết map↔quái chỉ trỏ entry đã public; báo cáo review bao phủ các ID legacy chưa có bằng chứng, zone hoạt động và dữ liệu mơ hồ.

Adapter game giữ toàn bộ159 ID cũ và nhóm cũ, bổ sung mục verified mới trong đúng nhóm. Cờ client chung vẫn tắt đến phase E2E; default API tiếp tục dữ liệu cũ. Wiki có trang danh mục/phân trang và tra cứu nhanh đa nhóm, mô tả/ghi chú công khai giải thích phạm vi số liệu. Build có hash ổn định, dữ liệu/nguồn thiếu hoặc thay đổi làm dừng trước ghi artifact.

Kiểm RED/GREEN bằng fixture nguồn nhỏ và đối chiếu toàn bộ artifact thật; kiểm tham số HP với helper máy chủ, bảo toàn ID/private projection, nguồn đổi, quan hệ, duplicate, deterministic build. Review độc lập, commit/freeze, staging→production, crawl/SSR/mobile/asset và smoke trước chuyển phase. Không migrate DB hoặc xuất bản8 draft trong phase dữ liệu này.

## Quyết định riêng tư từ người dùng

Ngày15/11 người dùng trả lời **“không công khai”** cho tên đơn vị/cá nhân vận hành và kênh liên hệ hỗ trợ/dữ liệu. Giữ kín các thông tin đó; không suy đoán hoặc điền tên/email/kênh cá nhân. Hoàn thiện nội dung sử dụng/xử lý dữ liệu dựa trên hành vi thực tế ở phần nội dung tiếp theo; không tự tuyên bố tuân thủ pháp lý đầy đủ.

## Đã phát hành cùng phase UI

Production1c46890e-09fb-4d86-b2e8-48b1d07aa9e3/runtime9e97670 đã phục vụ137 mục; API mỗi nhóm và crawl173 trang/164 URL sitemap đạt. Source manifest23 đầu vào vẫn khớp artifact game đã đóng băng;380 phép đối chiếu HP và hành vi tiêu hao phù đạt trong game-data-verification.json. Adapter mặc định trong game vẫn dùng dữ liệu cũ theo cờ0; chưa tuyên bố E2E gameplay với adapter chung. Nghiệm thu phát hành và các giới hạn được ghi ở ui-release-2026-11-15.md.

Phase tiếp theo đã hoàn tất: runtime d3daf35/production5c00b376 bật cờ chung1 sau full game local và API/module staging thật, có diễn tập230→159→230. Game trả230 mục gồm137 verified cùng93 mục legacy riêng được bảo toàn; wiki public vẫn chỉ137 verified. Không nâng93 mục đó thành đã xác minh hoặc công khai chúng lên wiki chỉ để đồng nhất số lượng. Chi tiết và giới hạn remote/local tại client-release-2026-11-15.md.
