# Thiết kế: weekly-page pending và idempotency của requestId (26/11/2026)

Trạng thái: **phương án A đã được duyệt (26/11) và cài đặt** (nhánh `feat/weekly-request-id`). B và C không làm.

## 1. Hiện trạng (đã đọc mã)

Client `src/weekly-page.js`:
- Nhấn nút → ghi `pending` vào `sessionStorage` (`weekly:<realm>:<accountId>`) **trước** khi gửi: `{o, characterId, action, requestId, ambiguous:true}`.
- `requestId` là `crypto.randomUUID()` cho `deliver` và `claim-kills`; là `'pve-'+runId` cho `claim-pve` (đã tất định).
- Có `pending` hợp lệ khi tải lại → chỉ cho gửi lại đúng thao tác cũ, khóa ô chọn nhân vật.
- `pending` hỏng/sai cấu trúc → `blocked=true`: khóa mọi nút, không ghi/xóa storage, thông báo "liên hệ quản trị viên" (PR #99, test `backend/test/weekly-page-pending.mjs`). **Không có đường tự gỡ.**

Máy chủ `backend/src/weekly-progress.js` `awardWeeklyProgress`:
- Khóa idempotency là `weekly_receipts PRIMARY KEY(realm_id,user_id,run_id)`, `run_id = requestId`.
- `intent_hash = SHA256([realm,uid,slot,characterId,source,policyVersion])` (không chứa `runId`, tuần, hay bộ đếm). Cùng `requestId` khác nhân vật/nguồn → `weekly-receipt-conflict`.
- Receipt được tra **trước** mọi kiểm tra trần/vật tư → replay trả kết quả cũ (`replayed:true`) kể cả khi đã hết trần.
- Ghi nguyên tử một batch: tăng `weekly_totals`/`weekly_sources` có CAS (`marks=?`), trừ vật tư (thịt trong `taskPc[1065]` qua `activityWrite`, hoặc `weekly_kills.spent`, hoặc bump `pve_runs.ver`), rồi INSERT receipt. Thua CAS → `XungDot` → thử lại tối đa `SO_LAN_THU=6`, mỗi vòng tra lại receipt.

Kết luận về rủi ro thật:
- Cộng dấu luôn bị chặn bởi trần (8/nguồn, 12/tuần) và bởi vật tư thật (5 thịt, 100 kill đã xác nhận, hoặc một lượt Vượt Ải). Một `requestId` mới **không thể** cấp vượt trần hay cấp khi hết vật tư. Cái nó làm được: thực hiện **thêm một lần** thao tác hợp lệ mà người dùng có thể chỉ định làm một lần (trừ thêm 5 thịt, cộng thêm 2 dấu).
- `claim-pve` đã an toàn tuyệt đối (id tất định theo lượt).
- Vấn đề còn lại chỉ ở `deliver` và `claim-kills`, và là vấn đề **ý định người dùng + khả năng phục hồi**, không phải vượt trần.

## 2. Vấn đề cần giải

| # | Vấn đề | Hệ quả |
|---|---|---|
| W1 | `pending` hỏng → khóa vĩnh viễn trong phiên | Người dùng không thể nhận dấu cho đến khi xóa storage thủ công; "liên hệ quản trị" nhưng quản trị không có công cụ |
| W2 | Mất `requestId` (hỏng storage, đóng tab giữa chừng ở tab khác, đổi trình duyệt) | Không thể chứng minh lần gửi trước có tới máy chủ hay không |
| W3 | Hai tab cùng bấm | Hai UUID khác nhau → cả hai có thể thành công (nếu còn trần và vật tư) |
| W4 | Test PR #99 ghim hành vi "khóa" | Đổi hướng phải thay đổi hợp đồng test có chủ đích |

## 3. Các phương án

### A (khuyến nghị): requestId tất định theo "lần thứ n của nguồn trong tuần"

`requestId = 'w1-'+week+'-'+nguồn+'-'+n` với `n = marks_nguồn/2` đọc từ `GET /api/weekly` (`killMarks`, `npcMarks`), ví dụ `w1-2026-11-23-k-0`, `w1-2026-11-23-d-2`. `week` có dạng `YYYY-MM-DD`; toàn chuỗi vẫn khớp `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`.

Tính chất:
- Gửi lại cùng một ý định (cùng trạng thái) → cùng id → receipt dedupe: **không bao giờ cộng hai lần**, kể cả hai tab bấm cùng lúc (một INSERT receipt thắng, bên kia replay).
- Mất `pending`: không cần pending nữa. Tải lại → `GET` cho `marks` hiện tại → id tính lại. Nếu lần trước đã commit thì `n` đã tăng, UI hiển thị tiến độ mới; bấm tiếp là hành động mới và cố ý.
- Gỡ được trạng thái `blocked`: pending hỏng chỉ cần bỏ đi.

Thay đổi máy chủ:
1. `awardWeeklyProgress`: sau khi tra receipt (không có) và **trước** khi ghi, nếu nguồn là `verified-kill-objective` hoặc `verified-npc-objective` thì đòi `runId === 'w1-'+week+'-'+tên_ngắn+'-'+(sourceTotal/2)`; sai → `EconomyError('weekly-request-id')` (409, thông báo "Trạng thái đã đổi, hãy tải lại"). Chỉ từ chối trước mọi ghi, nên không bao giờ làm mất thao tác đã commit.
2. Replay receipt cũ (UUID cũ) vẫn được phục vụ vì tra receipt đứng trước kiểm tra định dạng. Vì vậy không cần cửa sổ chuyển tiếp ở máy chủ.
3. Bổ sung `requestId` gợi ý vào `GET` (`next:{kill:'…',deliver:'…'}`) để client không phải tự suy ra công thức; máy chủ là nguồn sự thật.

Thay đổi client:
- Dùng `next[...]` từ `GET`; giữ `ambiguous` chỉ để hiển thị thông báo, không còn khóa.
- `pending` hỏng → bỏ qua và xóa (không còn `blocked`). Mã lỗi `weekly-request-id` được coi là terminal: tải lại trạng thái.
- Pending UUID cũ còn trong sessionStorage (phiên đang mở lúc triển khai): vẫn gửi như hiện nay; nếu máy chủ đã có receipt → replay; nếu không có → `weekly-request-id` (chưa commit, an toàn) → client xóa pending và tải lại.

Rủi ro / giới hạn:
- Nếu lần gửi A commit nhưng phản hồi mất, rồi người dùng **chủ động** bấm lần nữa sau khi UI hiển thị tiến độ mới, đó là hành động thứ hai hợp lệ (cùng như bấm hai lần). Không còn trường hợp bấm "thử lại" vô tình nhân đôi.
- Tab B có thể giữ `n` cũ; nếu tab A đã tăng, B bị `weekly-request-id` (không ghi) và phải tải lại. Đúng ý (tránh nhân đôi) nhưng cần thông báo rõ.
- Đổi hợp đồng test PR #99: test "pending hỏng phải khóa" thay bằng "pending hỏng bị bỏ, id tính lại từ trạng thái, không bao giờ gửi UUID mới".

### B: giữ UUID, thêm API tra cứu receipt

`GET /api/weekly` trả thêm các receipt gần nhất của tuần (`runId`, `source`, `characterId`, `createdAt`). Client, khi pending hỏng, so sánh để suy đoán. Yếu: không có `requestId` thì không khớp được chắc chắn; chỉ cải thiện hiển thị. Không giải được W2/W3.

### C: giữ nguyên fail-closed, thêm công cụ quản trị gỡ khóa

Không đổi hành vi; thêm hướng dẫn xóa key `weekly:<realm>:<uid>` (người dùng tự làm trong devtools) hoặc nút "Bỏ thao tác đang chờ" sau khi tải `GET` và xác nhận. Rẻ nhất nhưng vẫn cho phép nhân đôi do người dùng chọn mà không có gì cảnh báo; không giải W3.

## 4. Kế hoạch kiểm thử (cho phương án A)

Test máy chủ (SQLite D1 harness có sẵn):
1. Hai lời gọi song song cùng id `deliver` → đúng 1 receipt, thịt giảm 5 một lần, `replayed:true` ở lời gọi kia.
2. Replay sau khi hết trần vẫn trả kết quả cũ (không 409).
3. Id sai `n` (cũ hoặc tương lai) → `weekly-request-id`, không ghi bất cứ hàng nào (so sánh toàn bộ bảng trước/sau).
4. UUID cũ đã có receipt → replay; UUID cũ chưa có receipt → `weekly-request-id`.
5. Đổi tuần: id tuần trước không tái sử dụng cho tuần mới.
6. `claim-pve` không đổi.

Test client (`backend/test/weekly-page-pending.mjs`, viết lại hợp đồng):
7. Pending hỏng không còn khóa; không gửi UUID; id gửi = `next[...]` từ `GET`.
8. Mất phản hồi rồi tải lại: `GET` cho `n` mới → không gửi lại thao tác cũ.

Staging: một tài khoản thật, `deliver` hai lần liên tiếp trong hai tab (kỳ vọng 1 thành công + 1 `weekly-request-id`/replay).

## 5. Quyết định cần chủ dự án

1. Chọn A, B hay C.
2. Với A: chấp nhận đổi hợp đồng test PR #99.
3. Thông điệp người dùng cho `weekly-request-id` (đề xuất: "Trạng thái đã thay đổi ở nơi khác. Hãy tải lại.").
