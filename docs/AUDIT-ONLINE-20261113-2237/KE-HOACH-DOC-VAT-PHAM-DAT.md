# F23 — gom lượt đọc vật phẩm cùng bãi đang chờ

F22 4f7a1f6 loại SELECT phong_tt, nhưng profile100 vẫn failed10vòng/67s. SELECT ground_items1000lần là nhóm room SQL có tổng thời gian cao nhất. Mục tiêu giảm đọc trùng, không giảm kiểm quyền hay độ tươi của yêu cầu mới.

Thiết kế: nhóm giới hạn128yêu cầu cùng DB/bãi chờ trước khi query bắt đầu; một caller khởi query sau cửa sổ5ms, tách nhóm ngay lúc dispatch. Caller tới sau phải có query mới. Chia sẻ trạng thái và hàng dữ liệu thuần, không callbacks/Promise ACK giữa request. Mỗi caller tự poll/timeout30s, giữ I/O bằng waitUntil; không có context thì đọc riêng. Lọc expires lúc trả từng caller, parse object riêng. Không cache kết quả hoàn tất hoặc nhập caller mới vào query đã chạy.

Kiểm RED strict40pulse hiện đọc40thay1; hồi quy mới đến sau dispatch, drop/pickup đã commit, khác bãi/DB, expiry trong lúc chờ, lỗi/retry và ACK hỏng. Native cold40/phòng thật, cancellation phù hợp và profile100; giữ nguyên claim SQL/transaction, review code/JS/SQL và bàn giao/commit riêng. Không deploy staging, luồng kia phụ trách. Không gọi đây là bảo đảm đạt100Hz từ component xanh.

Trạng thái14/11 15:08: strict/helper/deadline30s/native100->1query/cancel40, nativeinventory12/presence3 và ground10/cleanup đạt, review clear. Tuy nhiên hai fullprofile F23 timeout ở vòng0/1; đối chứng F22 đi8vòng/60s (cuối lỗi thu profile). CHƯA CHỐT F23. Chi tiết raw/hash và bước đo queue/service tiếp theo ở KHAC-PHUC-DOC-VAT-PHAM-DAT.md; không commit sản phẩm hoặc triển khai trước khi hiểu/chữa chênh lệch full-flow.
