# Một câu đọc quota SN, index riêng cho dữ liệu cần đối soát

Ngày 14/11/2026. Tiếp tục sau commit `6e70503` trên nhánh `audit/sn-mcv-combat-budget`. Không deploy production.

Trước sửa, mỗi `readSnQuota` sau bootstrap gọi bốn statement D1 riêng: receipt đúng ngày, legacy thiếu ngày, quarantine và JSON hỏng. Nhánh legacy/corruption có thể duyệt lịch sử trong UID/slot, kể cả phần lớn receipt đã có ngày hợp lệ. Regression đo đúng bốn statement và thất bại khi yêu cầu một, ở `sn-query-red.log`.

Nay một SELECT trả ID receipt đúng ngày và các cờ đối soát bằng scalar subquery/EXISTS. Tất cả thành phần được đọc trong cùng statement; không thêm cache và không giảm kiểm legacy. ID pending vẫn hợp/dedupe với ID D1; receipt claimed vẫn tính quota. Kết quả thiếu, JSON aggregate không hợp lệ hoặc lỗi D1 được báo lỗi, không biến thành quota rỗng.

Thêm partial index `room_rewards_sn_review(user_id,slot,character_id)`, chỉ chứa JSON hỏng hoặc receipt SN có ngày không phải số nguyên. CASE bảo vệ mọi thao tác JSON nên index không phá bootstrap khi gặp payload hỏng. Receipt hợp lệ có ngày, kể cả claimed, không nằm trong index này. Hai probe tách riêng nhân vật hiện tại và `character_id IS NULL`, dùng đủ ba khóa; không quét các ID nhân vật cũ chỉ vì chung slot. SQL yêu cầu index này bằng `INDEXED BY`: index thiếu sẽ fail-closed, không âm thầm quay sang quét lịch sử.

Index được tạo sau bước bổ sung cột `character_id` của runtime bootstrap, và append vào baseline mà không viết lại byte cũ. Việc tạo index lần đầu vẫn phải đọc dữ liệu để xây index; cần preflight/migration trước rollout, không coi chi phí khởi tạo là miễn phí.

## Bằng chứng

- `sn-quota-query.mjs`: sáu nhóm đạt. Đo một prepared read sau bootstrap; 15.000 receipt lịch sử hợp lệ; kế hoạch dùng daily index, đủ ba khóa của cả hai probe review và quarantine account index; giữ dedupe; legacy NULL/JSON hỏng đúng chủ; lỗi/query decision hỏng không cấp lượt mới.
- Query plan thực tế của SQLite local ở `sn-quota-query-plan.json`. Đây không phải phép đo rows-read/hóa đơn production.
- Chín nhóm quota hiện có vẫn đạt, gồm đổi nhân vật, claimed/pending, restart/wave, mốc ngày UTC+7, rollback, legacy/quarantine và JSON lỗi.
- Chín bộ exit 0: sn-quota-query, sn-quota, sn-storage, room-reward-atomic, room-reward-budget, mcv-storage, shared-combat-budget, qc-combat, migration-security. Log `sn-query-<tên bộ>.log`.
- Runtime quota bốn nhóm và SN restart/idle alarm hai nhóm vẫn đạt trên workerd + D1 + DO SQLite local. Log `sn-query-sn-quota-runtime.log`, `sn-query-sn-restart-runtime.log` ghi bundle thực sự được thử. Đổi SQL không làm reset quota, bỏ cờ đối soát hoặc nhân EXP.
- Coverage riêng `sn-quota.js`: 100% dòng, 90% nhánh, 100% hàm; `sn-query-coverage.log`.
- Code reviewer/JS reviewer không còn finding. Database reviewer so sánh 20 ca JSON/corruption và xác nhận predicate mới tương đương logic cũ; query plan dùng các index dự kiến. Runtime do agent chính chạy, reviewer kiểm độc lập SQL/unit.
- Cây xuất riêng từ Git index cũng đạt bốn bộ (query, quota, storage SN, atomic reward) và runtime quota bốn nhóm. Log `sn-query-staged-*.log` ghi đúng phiên bản được chuẩn bị commit, tách các sửa đồng thời chưa stage.

## Phần còn mở

Giảm 4 xuống 1 statement là số lời gọi D1 sau bootstrap, không phải cam kết giảm 75% hóa đơn. Chưa đo chi phí/CCU thực tế, thời gian build index trên DB lớn hoặc outage kéo dài. Admission SN vẫn đọc D1 trước khi domain áp dụng ngân sách đòn; kiểm spam/chi phí ở ranh giới đó cần tiếp tục. Quota và kiểm đối soát không được bỏ để giảm truy vấn.

Retention/checkpoint, cutover legacy, quyền skill/vị trí/phạm vi combat, mọi timer, secrets triage, manifest/build cuối và gate online trong tài liệu gốc vẫn mở. Giữ các thay đổi đồng thời của chat khác ngoài commit phase. Goal active.
