# E09/B5 — Thứ tự hành động và ACK bền trong world

Baseline fe9ad88, RED3fa643b (9ca chạy và thất bại với implementation stub). Nhánh audit/online-economy-replay. Phạm vi này là primitive nội bộ cho action của server, chưa có route công khai, client migration hoặc kích hoạt combat.

## Hợp đồng

issuePveActionStream nhận context do caller server cung cấp: CID, zone, visit, membership epoch, world epoch và hai hash nguồn. Caller tương lai phải lấy context từ nhân vật/membership D1 đã xác thực, kiểm hiện hành trước và sau các await cần thiết. Primitive không đọc D1 và không thể tự chứng minh quyền của người gửi. Không được truyền nguyên context do client khai vào primitive này.

Trong dedicated world đã admission, một CID có một stream UUID do server tạo. Xin lại đúng membership giữ UUID và số thứ tự; visit tăng mới thay stream. Visit lùi, cùng visit nhưng membership khác, world/source khác đều bị từ chối. State nằm ở row actor riêng trong qcDon, dùng trường stream để không xung đột trường id của serializer hiện hữu. Giới hạn256CID/world, chưa có chính sách thu hồi tự động. Hết chỗ từ chối, không xóa state cũ rồi vô tình mở lại action.

runPveAction nhận đúng stream, seq nguyên dương liên tiếp và intent attack gồm target/skill. Không nhận damage/crit từ client. Actor phải tồn tại đúng mã/generation trong world hiện tại, kind0 và HP>0 trước executor. Đây chỉ là kiểm identity/trạng thái tối thiểu; learned skill, tài nguyên, interval, range/LOS, RNG và native damage còn phải triển khai trong executor đáng tin.

qcEvent tuần tự hóa và commit mutation actor cùng seq/receipt. Exact replay trả clone outcome đã lưu, không gọi executor; đổi intent của seq cũ, gap, stream cũ và seq đã bị loại receipt đều từ chối. Giữ8receipt, outcome JSON hữu hạn tối đa4KiB. Sequence high-watermark vẫn giữ khi receipt cũ bị loại. Replay được xét trước guard target sống/chết để ACK đòn cuối vẫn đọc được sau khi HP về0.

Kiểm world chạy cả trước và sau executor. Executor trả outcome không hợp lệ, ném lỗi hoặc làm world sai invariant đều rollback mutation và ACK. Storage reject có thể đã commit: qcEvent nạp lại dữ liệu bền trước retry, tránh đoán trạng thái từ heap.

## Kiểm chứng

- 14/14 action-stream: cấp lại/reload, lost ACK, concurrency, đổi intent, packet lạ, stale visit/CID/world/source, rollback, ambiguous commit, loại receipt cũ, outcome hỏng/quá lớn, state hỏng, HP âm/epoch bị đổi, target giả/chết và replay đòn đưa HP về0.
- Review tìm được thiếu post-apply validation; ca bổ sung RED11đạt/1lỗi trước sửa, sau sửa đạt. Target guard có RED12đạt/1lỗi trước sửa. JS reviewer duyệt final logic và tự chạy13ca; ca14 bổ sung positive replay sau HP0 không đổi production code.
- 21/21 runtime Worker/auth/D1/DO: fixture-only routes chạy mutation cố định1HP để kiểm atomicity, dừng/tạo workerd lại trên cùng đĩa rồi gửi exact packet. Outcome và HP không bị áp dụng lần hai. Đó là fault-injection test nội bộ, không phải native damage hoặc chứng minh endpoint combat xác thực.
- Hồi quy shared world22/22 và API admission19/19 đạt. Logs current-b5-*.

## Việc còn lại

E09 vẫn OPEN. Primitive này chưa thay thế kill-only reward trong nhip. Không public/export route cho tới khi context D1/CID/visit được nối và kiểm chống race, executor dùng đủ quy tắc native, death/reward nguyên tử, client reconciliation và positive gameplay hoàn thành. Native multi-target/projectile/DoT/pet, AI/player death/revive, geometry, vòng đời/thu hồi stream, giới hạn tải và balance vẫn cần kiểm. Full-world validation hiện chạy trước/sau từng action; cần đo hiệu năng và tối ưu có bằng chứng trước khi mở tải thật.

Không deploy hoặc đổi dữ liệu production trong phase này.
