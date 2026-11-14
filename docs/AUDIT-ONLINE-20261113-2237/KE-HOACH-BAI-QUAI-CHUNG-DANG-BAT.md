# Kế hoạch thống nhất bãi quái chung đang bật

Spec: KHAC-PHUC-QUAI-THUONG.md, mục Việc phải tiếp tục số 3: profile 45 map nhưng chỉ 319 đang bật ở svInfo; cần giữ luật thống nhất khi bật thêm map. Hiện `svInfo().luat.quaiChung.bai=[319]`, còn QUAI_CHUNG.sinh chỉ cần profile tồn tại; vao/dam/bo không kiểm danh sách bãi đang bật.

- [x] Thêm test RED dùng một profile hợp lệ ngoài 319, actor đúng bãi/chủ/UID, spawn ở ô walkable thật: không được tạo owner/state/quái ở bãi chưa bật. Kiểm legacy state tại bãi đó không bị xóa hoặc sinh thêm reward/budget bởi lệnh client. Bãi 319 vẫn hoạt động. Kiểm toàn bộ các profile ngoài danh sách. Commit RED trước sửa.
- [x] Tạo backend/src/quai-chung-rules.js làm nguồn duy nhất danh sách đang bật (319), tách khỏi profile dữ liệu. util.js trả bản sao danh sách cho client. QUAI_CHUNG áp dụng guard cho vao/gui/laChu/dam; sinh/bo dùng laChu. Không thay lay/trangThai hoặc đọc/flush outbox để vẫn phục hồi thưởng đã có ở bãi được tắt.
- [x] Native WS/D1/DO: nhân vật ở bãi có profile nhưng chưa bật, gửi qcVao/qcSinh rồi đối chiếu snapshot durable/control bãi 319. Không chặn WS thông thường ở bãi đó; chỉ tính năng QC bị tắt. Chạy unit mới, QC authority/permission/combat/storage, quaicung và ws-runtime. Review code/JS trước GREEN commit.
- [x] Ghi bàn giao danh sách bãi bật và cách mở thêm: thêm map chỉ khi profile/nguồn/cổng/trò chơi đã kiểm, không tự bật cả 45 map. Lệnh client không được chọn danh sách này. Giữ tất cả pending receipt đã kiếm được để publisher/claim xử lý bình thường. Chưa deploy vì staging do luồng kia phụ trách.

Không dùng phase này để tuyên bố hoàn tất actor HP/chiêu/tầm đánh/AI hoặc gate tải. Không xóa dữ liệu cũ nhằm làm kiểm quyền xanh. Việc bật thêm bãi phải đi cùng dữ liệu đã kiểm, không chỉ có profile.

Đã hoàn tất các bước: RED 05e2545, unit cuối 8 nhóm (44 profile tắt và room 0/37/53), native enabled-zone 3 nhóm, ws-runtime 16 nhóm cùng các bộ hồi quy đạt. Review code/JavaScript không có blocker. Bàn giao tại KHAC-PHUC-BAI-QUAI-CHUNG-CHUA-BAT.md. Chưa deploy, các gate ngoài phase vẫn mở.
