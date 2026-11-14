# F23 — gom lượt đọc vật phẩm cùng bãi đang chờ

F22 4f7a1f6 loại SELECT phong_tt, nhưng profile100 vẫn failed10vòng/67s. SELECT ground_items1000lần là nhóm room SQL có tổng thời gian cao nhất. Mục tiêu giảm đọc trùng, không giảm kiểm quyền hay độ tươi của yêu cầu mới.

Thiết kế cuối: nhóm giới hạn128yêu cầu cùng ACTUAL owner context/state, DB và bãi chờ trước query. Một timer5ms dispatch và tách nhóm ngay; caller tới sau có query mới. Chia sẻ Promise chỉ trong owner I/O thực tế: cùngDOstate được dùng chung, Workerctx khác được tách. Mỗi caller có timeout30s, giữ query/ACK bằng waitUntil; không context đọc riêng. Lọc expires lúc trả và parse object riêng; không cache kết quả hoàn tất/inflight. Bản thử polling từngcaller5ms trước đó gây latency và đã loại bỏ sau đo.

Kiểm RED strict40pulse hiện đọc40thay1; hồi quy mới đến sau dispatch, drop/pickup đã commit, khác bãi/DB, expiry trong lúc chờ, lỗi/retry và ACK hỏng. Native cold40/phòng thật, cancellation phù hợp và profile100; giữ nguyên claim SQL/transaction, review code/JS/SQL và bàn giao/commit riêng. Không deploy staging, luồng kia phụ trách. Không gọi đây là bảo đảm đạt100Hz từ component xanh.

Kết thúc14/11: strict/helper/owner isolation/deadline30s/native100->1query/cancel40trongDO, inventory12/presence3 và ground10/cleanup đạt, review code/JS/SQL clear. Trace định vị bản polling chờ helper~9,6s; bản Promise giới hạn owner cuối hoàn tất900pulse/900WS,15groundqueries,9vòng/63,67s, không cònHTTPtimeout nhưng vẫnFAILEDcadence60. Bằng chứng/giới hạn/rollback ở KHAC-PHUC-DOC-VAT-PHAM-DAT.md. F23local chốt, goal tải/không gian/edge tiếp tục; staging luồng kia triển khai.
