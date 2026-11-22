# PvE do server quyết định – thiết kế (chưa code)

## Vấn đề còn lại (E09 dư)
Sau F1, client gian lận gửi `hit` bịa vẫn có thể khai ≈30 kill ở nhịp đầu rồi tối đa 5 kill/s (bucket `srv.kb`, `srv.hd`). Nguyên nhân: kill và sát thương do client khai, server chỉ hạn mức.

## Mục tiêu
Phần thưởng PvE chỉ phát khi **server** đã thấy quái chết do sát thương server tính.

## Phương án đề xuất
1. **Quái do server giữ** (đã có `PveWorld`/`pve-world`, `pve-action`, `pve-claim`, migration 0022–0024): mỗi quái có id, HP, vị trí, thời điểm chết nằm trong DO.
2. **Đòn đánh = lệnh** `pve-action {id quái, skill}`: server kiểm khoảng cách (vị trí đã xác thực qua `private-position`), cooldown theo kỹ năng, mana; tự tính sát thương từ chỉ số nhân vật trong D1.
3. **Chết quái = biên nhận** (đã có `pve-claim`): thưởng chỉ phát từ biên nhận một lần, ghi sổ cái (`wallet_journal`).
4. **`/api/nhip` ngừng nhận `k[]` làm nguồn thưởng** cho PvE đã được server theo dõi; chỉ còn đồng bộ vị trí/HP.
5. Chuyển dần theo cờ `PVE_AUTHORITATIVE=1` từng bãi: bãi thử (nhóm QA) trước, so sánh thưởng cũ/mới 1 tuần, rồi mở rộng.

## Việc cần làm trước khi code
- Kiểm kho kỹ năng: công thức sát thương server phải khớp client (đã có `per()` trong nhip).
- Danh sách bãi/quái đã có mô hình server (`quai-chung`, `quai-canh`) và bãi còn thiếu.
- Chỉ tiêu độ trễ: đòn → kết quả ≤ 150 ms, tải DO theo bãi.
- Kế hoạch rollback DO: migration v2 khiến không quay về bản 14/11; chỉ tắt bằng cờ.

## Điều kiện production (không đổi)
PvE server quyết định hoặc bản vá được xác minh, CI, DDL đủ (xong ở 0025 cho staging; production cần port sang `portal/migrations`), kế hoạch rollback DO, QA đạt.
