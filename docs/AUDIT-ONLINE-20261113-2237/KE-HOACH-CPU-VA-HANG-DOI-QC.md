# F24 — đo CPU thật của queue/QC/claim

Tiếp nối F23 702ddc1. Full profile còn9vòng/63,67s, QCwaitmax5703ms. Đồng hồ trong Worker có thể không tiến trong đoạn CPU đồng bộ nên trace thời gian chờ chưa chứng minh capture/serialize hay D1 là gốc. Chưa chọn sửa actor/auth hoặc bỏ checkpoint từ suy đoán.

1. Thêm CPU profiler tùy chọn vào harness local: bật inspector ngẫu nhiên chỉ khi PROFILE_CPU=1 và PROFILE_LOAD đã bật; chọn đúng user Worker, lấy mẫu1ms sau setup, stop khi phase kết thúc/lỗi, lưu raw cpuprofile và summary. Không thay Worker bundle hay ngưỡng60vòng/1Hz/HTTP10s. Test native nhỏ phải thấy frame thực, summary không cộng trùng recursive frame.
2. Đo100người và đối chiếu CPU với SQL/queue trace trên cùng report. Phân biệt self/inclusive, idle/GC, CPU đồng bộ và I/O; không coi lần có inspector là benchmark capacity. Chỉ sửa sản phẩm nếu có bằng chứng định vị được chi phí và giữ cùng quyền actor/receipt/commit.
3. Nếu sửa: RED/GREEN phù hợp, snapshot queue/restart/rollback/reward hồi quy, native nhiều tài khoản và fullprofile lại không inspector. Review, commit riêng, bàn giao giới hạn/rollback. Nếu chưa đủ nguyên nhân thì lưu kết quả/chọn bước đo tiếp, không sửa chỉ để có diff. Staging luồng kia, goal tổng và toàn gate còn mở.

Kết quả: công cụ/check/review đạt; raw81acda8c có25.872samples,10vòng/65,2s, vẫnFAILEDcadence. Phần lớn mẫu thiếu source, chưa đủ quy nguyên nhân; không sửa sản phẩm. Chi tiết/hash/giới hạn/rollback ở KIEM-CHUNG-CPU-VA-HANG-DOI-QC.md. Tiếp tục gate chuyển bãi/ledger trong thiết kế, giữ gate tải mở.
