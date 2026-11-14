# Kế hoạch tiếp theo — hồi sinh Tống Kim bằng xác nhận máy chủ

Checkpoint relay trước chỉ khóa ghost-hit. Phase này chuyển hành động hồi sinh thực tế của backend Worker sang signed travel: CID/stream/seq/source epoch/death token, đợi ít nhất 8 giây theo death.luc máy chủ, chọn hậu doanh từ phe D1, HP/MP đầy theo hành vi TK web hiện có, xóa death/441 và tăng epoch cùng receipt/CAS. Không suy phần trăm từ PC. Không tuyên bố nguồn combat/death đã server-authoritative khi vẫn nhận báo cáo HP giới hạn từ client.

1. Viết RED `tk-revive.mjs` qua endpoint travel thật: hai phe, chưa đủ giờ/future/missing clock, unsigned/stale/death khác/thiếu phe, CAS/replay/rollback, phe đổi giữa read và commit, stale pulse sau hồi sinh. Dùng DB schema khai báo, không tạo bảng fixture chữa production.
2. Thêm helper policy TK riêng, không đặt ngoại lệ client vào `applyReviveState`. Backend revive dùng cùng transaction và guard phe D1. Legacy death không có clock hợp lệ giữ failclosed; cần đối soát, không tự cấp đủ máu.
3. Khi đã cấp TK revive mới, nhịp từ World cũ phải bị từ chối bằng CID/epoch trước mọi health/combat/resource/presence effect. Gắn frame vào World lúc dựng và tất cả pulse/leave Main; không lấy epoch mới để ký trạng thái World cũ. Gate chỉ bật cho TK khi đã có marker revive mới; raw entry/exit toàn TK cần phase riêng.
4. TongKim Worker mode gọi adapter travel của Main; local timer chỉ là lịch gửi yêu cầu, không tự đổi HP/MP/teleport. Reload corpse cũng phải lên lịch; coalesce request và bỏ kết quả của World cũ. Gateway Net.server giữ đường riêng đã tồn tại.
5. Native HTTP/D1 thật và restart trên persisted disk kiểm replay một lần, không grant từ client time/coordinates/health. Actual Main/World browser kiểm timer, signed ACK và mất ACK/reload; lưu ảnh game trước/sau, packet/source/build hashes. Fixture chỉ seed corpse, không coi là bằng chứng combat gây chết.
6. Review JS/SQL/Python theo phần thay đổi, chạy hồi quy các đường revive cũ và travel/client barrier. Commit explicit file trên nhánh đang dùng; bàn giao chi tiết có ảnh. Không deploy, final session giữ staging. Goal lớn giữ active.

Không đóng trong phase này: đồng bộ HP phòng RAM/D1, nguồn bot/NPC/skill và death, durable lifecycle TK, run/incarnation, quyền st/crit/range/cooldown, trap/exit/entry TK, tải100/Assets/edge/vận hành/restore. Không mở raw transition hoặc xóa lịch sử để làm test xanh.
