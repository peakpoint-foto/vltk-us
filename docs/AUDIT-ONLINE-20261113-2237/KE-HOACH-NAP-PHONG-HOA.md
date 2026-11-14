# F22 — chỉ đọc trận Phong Hỏa tại bãi Phong Hỏa

Sau F21 4e78759, profile cho thấy SELECT phong_tt chạy cả ở phòng thường. fetch hiện gọi PHONG_HOA.nap trước mọi route; khi không có dòng lưu thì mỗi nhịp lại đọc. Không kết luận đây là toàn bộ nguyên nhân gate100 thất bại.

- Tái hiện RED trên schema khai báo: nhịp319 và chat/online/roi không được SELECT phong_tt; bãi580 vẫn khôi phục Map, giữ trạng thái sống và thử đọc lại khi trước đó chưa có dòng.
- Chuyển nap vào nhịp đúng bãi và handshake đúng bãi đã xác thực. Dùng mã bãi từ dữ liệu server; không cache kết quả rỗng, không sửa quyền combat hoặc cơ chế lưu PH.
- Kiểm native HTTP/WS khôi phục sau lạnh, handshake bị từ chối và phòng thường; hồi quy PH, presence và profile100 đúng source.
- Review, commit riêng, viết hand-off bằng chứng/giới hạn/rollback. Không deploy staging: luồng kia phụ trách. Goal tổng vẫn mở.

Đã thực hiện: RED c590b9b; strict/native HTTP+WS đạt, PH10/presence3 đạt, review code/JS clear. Profile100 40a2418a không còn phong_tt nhưng vẫn failed10vòng/67s. Chi tiết bằng chứng và phần còn mở tại KHAC-PHUC-NAP-PHONG-HOA.md.
