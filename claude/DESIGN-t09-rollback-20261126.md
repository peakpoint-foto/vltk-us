# Thiết kế: T09 room-rewards, rollback và công cụ gỡ quarantine (26/11/2026)

Trạng thái: **Mức 0, 1, 2 đã cài đặt (PR #110); Mức 3 không làm (chủ dự án chốt 27/11/2026).** Mã tham chiếu: `backend/src/room-rewards.js`, `backend/src/receipt-claim-state.js` (PR #104, merge `36e518d`); publisher cũ lấy từ `git show 36e518d^1:backend/src/room-rewards.js`. Diễn tập công cụ đối soát trên D1 staging: orchestrator đã chạy một lần (kết quả `TASKS.md` T09-B10; lệnh lặp lại: runbook mục 5).

**ĐÃ DUYỆT THAY TIÊU CHÍ (26/11/2026, chủ dự án, qua biểu mẫu xác nhận trong phiên làm việc):** tiêu chí gốc "diễn tập kịch bản rollback trên staging" được thay bằng ba kiểm chứng ở mục 5.4 (a) test DO thật hoán publisher cũ, (b) diễn tập công cụ đối soát trên D1 staging, (c) không diễn tập rollback phiên bản thật vì chính sách roll-forward-only. Lựa chọn của chủ dự án: "Duyệt thay tiêu chí". Việc này KHÔNG thay thế hai reviewer độc lập và các điều kiện khác ở mục 5 và 6.

**Chính sách duy nhất (bắt buộc, thay thế mọi câu "rollback an toàn nếu…" bên dưới):** Mức 0–2 chỉ là (1) thu bằng chứng và (2) công cụ đối soát sau sự cố; chúng **không** làm cho rollback sâu (về trước PR #104, ví dụ `56199fdc`) an toàn. Một khi một bản T09 đã phục vụ production — dù chỉ một phút — thì **chỉ roll-forward hoặc contain (công tắc)** cho đến khi có bản "sàn rollback" (Mức 3, chưa làm) do chủ dự án duyệt. **Không có ngoại lệ "D1 sạch / rollback ngay sau deploy đầu tiên"**: grant có thể còn trong outbox DO hoặc đang publish nên chưa thấy ở D1; bảo trì không dừng `/ws` và `/api/ws`; alarm retry của DO chạy tới ~5 phút; không chứng minh được yên tĩnh bằng số đếm. Rollback về trước T09 chỉ khi chưa từng có bản T09 phục vụ production.

Nội dung dưới đây là thiết kế gốc; chỗ lệch so với bản cài đặt:

- Mức 0 (`claude/T09-ROLLBACK-GATE-20261126.md`): checklist là thu bằng chứng, không phải cổng an toàn. Repo không có công tắc riêng dừng publisher; bảo trì (`cau_hinh.bao_tri`) không dừng publisher trong Durable Object.
- Mức 1: sổ khóa `(id, grant_hash)` (mỗi phiên bản grant một hàng; hash của chuỗi `JSON.stringify(identity(grant))` đúng thứ tự khóa vì publisher so payload theo byte), không phải `id` duy nhất như sơ đồ ở mục 3. **Không có trần ghim**: receipt lệch luôn bị ghim ngay như trước PR. Chi phí cộng thêm của sổ bị **chặn cứng `LEDGER_PER_FLUSH = 25` upsert mỗi flush cho MỌI loại conflict** (grant và legacy dùng CHUNG một danh sách + hạn mức + con trỏ; ghi SAU các thao tác publish/ghim của flush nên grant tốt vẫn publish; con trỏ là Map khóa theo phạm vi flush: toàn phòng hoặc một tài khoản), không phụ thuộc đường đọc nên tổng chi phí flush không vượt trước-PR quá 25 statement, **cộng tối đa 1 statement DDL (`CREATE TABLE IF NOT EXISTS`) ở flush có conflict đầu tiên trên mỗi isolate/đối tượng DB** (kể cả khi migration 0029 đã tạo bảng; flush kế tiếp không còn DDL). **Ghi sổ cho backlog > 25 là CỐ GẮNG, xoay vòng theo chỉ số (không ưu tiên theo tuổi), KHÔNG có bảo đảm phủ hết**: con trỏ theo chỉ số không ổn định vì danh sách ứng viên đổi giữa các flush (`queueRoomRewards` xóa rồi chèn lại khóa tài khoản nên thứ tự đổi; grant được ACK rời danh sách; grant mới vào), và con trỏ chỉ sống trên instance DO (không lưu bền; nạp nguội đưa về 0); mỗi flush chỉ duyệt tối đa 25 phần tử theo chỉ số vòng, không sao chép cả backlog. **Giới hạn đã chấp nhận**: chấp nhận vì sổ chỉ là bản sao phụ; không thêm cơ chế lưu bền hay đổi thứ tự. Grant/legacy chưa kịp ghi sổ vẫn ở outbox chưa ACK (và nếu lệch đã bị ghim). **Lỗi riêng của việc ghi sổ không bao giờ làm hỏng đường publish/save**: bị bắt ở một chỗ duy nhất (`writeLedger`), log `room-reward-ledger-error` (chỉ id), không throw; grant tốt vẫn ACK và save, grant conflict ở lại outbox và được ghi sổ ở flush sau nếu còn hạn mức. **DDL bảng sổ tách khỏi batch khởi tạo bắt buộc (`roomRewardSchema`)**: lỗi riêng của DDL này không được reject publisher/claim; tạo bảng trong một lệnh riêng được bắt, log `room-reward-ledger-schema-error` (không throw), việc ghi sổ bị bỏ qua tới khi bảng có mặt (thử lại ở flush sau); migration 0029 vẫn là đường chính. **Phép đo là SỐ STATEMENT** (mỗi statement của một batch là một đơn vị) — cận trên bảo thủ của quota query D1: tài liệu D1 (limits, Batch limits) tính mỗi `db.batch()` là MỘT query; số statement vẫn là phép đo đúng để chứng minh trần 25 upsert.
- Mức 2: đọc/ghi D1 bằng `wrangler d1 execute --command` (một câu lệnh mỗi lần, không shell), không phải một batch nguyên tử; ba lệnh tự guard chạy tuần tự, mọi tiền tố an toàn; S3 đọc lại receipt (khớp grant theo vị từ sản phẩm) rồi chỉ resolve đúng hàng sổ đã đọc (id, grant_hash, resolved=0, last_seen) + đúng receipt + vị trí + không có phiên bản grant khác chưa resolved (như S1/S2); không khớp thì `partial` và **không in lệnh SQL bỏ guard**: yêu cầu chạy lại dry-run `--id <id>` (đọc TRỰC TIẾP receipt, quarantine, position và mọi hàng sổ, kể cả khi id không còn trong tập conflict) rồi chạy lại cùng lệnh apply (lớp `ledger-resume`: KHÔNG còn quarantine nào, chỉ làm S3 với đủ guard; receipt khớp mà còn quarantine lý do khác là `b-verify-manual`); S2 trả `meta.changes=0` không chứng minh trạng thái nên thông điệp không khẳng định quarantine còn/claim bị chặn; lệnh ghi đã gửi mà lỗi/mất phản hồi là `unknown-result`; có kiểm `room_reward_positions`; ca B7 và ca nhiều phiên bản grant chưa resolved cùng id chỉ in bằng chứng (`b-verify-manual`); lớp `paid-cleanup` dọn quarantine khi receipt đã `claimed=1` khớp grant (không đụng receipt). **Mọi lớp apply cần `--confirm-outbox-checked` VÀ `--grant-hash <hash>`**: dry-run in `grantHash` (+ `quarantineHash`, `receiptHash`) cho mỗi id; công cụ đọc lại và từ chối (không ghi, không audit) nếu hash hiện tại khác hash đã cung cấp; audit lưu hash. Cặp tham số là lời xác nhận của người vận hành, KHÔNG kiểm chứng được bằng máy: công cụ không thấy outbox của DO và các log `room-reward-conflict-pending`/`ledger-deferred`/`ledger-error` chỉ có id (không phân biệt phiên bản grant) nên không chứng minh outbox không đổi A→B; chỉ dùng khi có bằng chứng độc lập (dump/storage của DO, hồ sơ sự kiện sinh grant) cho đúng phiên bản có hash đó, không thì đi đường thủ công `b-verify-manual`. Không thêm cơ chế mới để tự chứng minh điều này.
- Kiểm thử mục 5: (1) test Durable Object thật (`room-reward-conflict-ledger-runtime`, nhãn `workerd`): các assertion về outbox chạy trên instance DO MỚI sau khi dispose và tạo lại Miniflare trên cùng thư mục lưu trữ (nạp lại từ DO storage), không đọc heap của instance đã chạy publisher; giới hạn: đó là khởi động lại workerd, không phải mô phỏng cắt điện giữa hai lệnh ghi; (2) test reconcile (gồm hash khác bị từ chối, đổi sang phiên bản B sau dry-run bị từ chối; thay đổi chen ngay trước câu SELECT cuối duy nhất); (3) test ngân sách (250 receipt lệch lần đầu đều bị ghim và `claimRoomRewards` không trả receipt nào; backlog 700 conflict: sổ 25/flush; 350 grant thiếu characterId: tổng ≤ baseline + 25 (trên DB đã qua flush conflict đầu tiên; flush conflict đầu tiên của một đối tượng DB tốn thêm đúng 1 DDL, có test đo riêng); backlog legacy 60 và hỗn hợp legacy+grant ≤ 25 tổng, grant tốt publish trước khi ghi sổ; tài khoản tên `__proto__`/`*` không làm hỏng con trỏ). **Các test về việc backlog được ghi dần (700 grant sau 28 flush; flush toàn phòng/một tài khoản xen kẽ ghi đủ 50) chỉ khẳng định hành vi TRONG ĐIỀU KIỆN THỨ TỰ ỨNG VIÊN ỔN ĐỊNH, không phải bảo đảm phủ hết** (xem giới hạn con trỏ ở Mức 1). Cộng test lỗi sổ qua đường `qcEvent` thật và test DDL sổ lỗi; (4) hai reviewer độc lập **chưa làm**; diễn tập công cụ trên D1 staging đã chạy (kết quả: `TASKS.md` T09-B10). Chưa chạy trên production.
- Mức 2, vòng 13 (nguyên tắc P1 rộng: MỌI thứ ảnh hưởng quyết định "receipt này thuộc ai/đích nào/có position nào" phải được đọc, guard trong lệnh ghi VÀ có mặt trong snapshot cuối cùng câu SELECT): (1) hàng `room_reward_positions` luôn được đọc ở mọi nhánh; grant không mang producer/sequence mà receipt đã có position → `b-verify-manual`, vắng thì guard `NOT EXISTS`/`p_present`; (2) grant không mang `uid`: ánh xạ `users.ten = grant.account` → `user_id` của receipt được guard ở S1/S2/S3 và đọc ở snapshot cuối (`owner_account_matches`); (3) **khóa đích D1**: một `database_id` duy nhất (khối `[[d1_databases]]` cấp cao nhất khớp `--db`), mọi lệnh wrangler trong một lần chạy dùng một bản config đóng băng (không để wrangler phân giải lại `--db` từ config theo tên; đã đối chiếu mã `wrangler@4.162.0`: khối khớp có `uuid` thì dùng thẳng, không gọi API), apply bắt buộc `--database-id <uuid>` khớp dry-run đã duyệt, audit lưu uuid, và config gốc được đọc lại trước mỗi lệnh ghi (từ chối nếu `database_id` đổi); giới hạn: không chống được DB bị tráo phía Cloudflare hay đăng nhập sai tài khoản; (4) S3 `meta.changes=0` chỉ báo "guard của S3 không khớp", không khẳng định trạng thái hiện tại của sổ.
- Mức 2, vòng 14: (1) **chủ sở hữu đã đối soát (user_id, slot, character_id) được giữ nguyên đến S3**: lần đọc lại receipt trước S3 và snapshot cuối đòi đúng tuple lúc inspect (grant thiếu uid suy chủ từ tên tài khoản nên vị từ sản phẩm một mình không đủ khi tên đổi A→B kèm thay receipt cùng id), lệch → `partial` không gửi S3; S3 cũng guard tuple đó trong chính câu lệnh; (2) apply cần thêm `--receipt-hash <hash|none>` và `--quarantine-hash <hash|none>` (dry-run đã duyệt), từ chối nếu receipt/quarantine đã đổi, audit lưu cả ba hash; (3) guard hàng sổ so cả cột `grant` (cùng khóa/resolved/last_seen) ở S1/S2/S3, đổi lại câu ghi dài hơn (có kiểm giới hạn dòng lệnh).
- Mức 2, vòng 15: (1) **claim CAS theo nội dung đã đọc** (đường nóng `claimRoomRewards`): cả hai UPDATE `claimed = 1` (nhánh realm với `json_set` và nhánh không realm) thêm `typeof/CAST(zone)`, `typeof/CAST(exp)`, `payload` bằng đúng giá trị đã đọc, theo mẫu nhánh `claimed = 2`; `changes()` guard rollback batch khi không khớp (trước đây receipt bị sửa rồi gỡ ghim giữa đọc và ghi vẫn được trả theo nội dung cũ); (2) **toàn vẹn hàng sổ**: hash tính lại từ cột `grant` phải bằng `grant_hash` của chính hàng đó, lệch/không đọc được → `b-verify-manual` (`ledger-row-corrupt`); (3) **audit tách pha** đọc khỏi ghi: lỗi SELECT sau khi đã ghi là `unknown-result` ("đã ghi, chưa xác minh"), không `error`, không "S3 bị từ chối" khi S3 chưa gửi; (4) test CLI phải truyền đủ cờ và mọi hook chen ngang phải THỰC SỰ chạy (test trượt nếu hook không bao giờ chạy).
- Mức 2, vòng 16: (1) **ĐIỀU KIỆN TIÊN QUYẾT chặn mọi `--apply` trên production**: bản có claim CAS (vòng 15) phải phục vụ 100% TRƯỚC khi dùng công cụ (deploy bản CAS → chờ quá thời gian tối đa của request/lần gọi DO → xác minh `wrangler deployments list` 100% trên version có CAS → mới chạy công cụ); cấm dùng công cụ khi production còn bản trước T09 hoặc T09 trước CAS (claim cũ còn bay có thể ghi `claimed=1` đè lên trạng thái vừa gỡ ghim). Công cụ không kiểm chứng được bằng máy nên bắt buộc cờ xác nhận của người vận hành `--confirm-claim-cas-deployed` (thiếu → từ chối trước mọi lệnh, không ghi, không audit; audit lưu cờ); không đổi code claim; (2) snapshot cuối so khớp receipt–grant bằng dữ liệu trong snapshot qua vị từ thuần `grantReceiptMatchesOwner` (tách khỏi `roomGrantReceiptMatches`), nên kiểm tra cuối luôn đúng một SELECT kể cả grant thiếu `uid`/`characterId`; (3) `--target <remote|local>:<uuid>` thay `--database-id`: dry-run in `target.token`, apply đòi khớp CẢ chế độ lẫn uuid (cùng uuid mà đổi remote↔local bị từ chối trước mọi lệnh), audit lưu token; (4) lệnh ghi bị `beforeWrite` từ chối TRƯỚC khi gửi (config gốc đổi sau S2) được audit là `precheckRefused` ("S3 CHƯA được gửi"), không còn là "bị D1 từ chối"; chưa gửi lệnh ghi nào thì `error`, đã gửi thì `partial`.

## 1. Bối cảnh

- Production vẫn chạy `56199fdc` (22/11), tức **publisher cũ** (trước PR #104). Deploy bản mới đưa publisher mới lên production lần đầu. "Rollback" ở đây nghĩa là quay về `56199fdc`.
- Kho thật của grant chưa publish là **outbox trong Durable Object** (`ph.qcCho/snCho/mcvCho[...]._grants`). Một grant chỉ rời outbox khi publisher ACK nó. Bằng chứng bền duy nhất sau ACK nằm ở D1: `room_rewards` (receipt) và `room_reward_quarantine`.
- PR #104 không đổi schema (chỉ thêm đọc/ghi trên bảng đã có), nên rollback mã không cần hạ schema.

## 2. Vì sao rollback là rủi ro (so sánh publisher cũ và mới)

| Tình huống ở D1 khi grant còn trong outbox | Publisher mới | Publisher cũ (sau rollback) |
|---|---|---|
| Đã có receipt, `payload`/`zone`/`character` **lệch** grant nhưng `user_id`, `slot`, `exp` khớp | Ghim `receipt-mismatch` (quarantine + `claimed=2`), **giữ grant trong outbox**, báo conflict | Chỉ so `user_id/slot/exp` (và loại Tiểu Kỳ Nhi) → **ACK, grant bị xóa khỏi outbox** |
| Receipt `claimed=2` đã bị ghim | Không ACK nếu không có bằng chứng claim chính xác | Không đọc `claimed` → **ACK** |
| Receipt lệch vị trí (`room_reward_positions`) | Conflict, không ACK | `checkPosition(...,true)` cho phép position vắng → có thể ACK |
| Đã có quarantine cùng id nhưng bằng chứng khác | Conflict, không ACK | `INSERT OR IGNORE` rồi **ACK** (không đọc lại) |
| Receipt `claimed=1` lệch | Chỉ báo conflict, không thu hồi | ACK |
| >~250 grant/lần flush | ≤4 statement/grant | ~8 statement/grant; theo cách đếm statement (cận trên bảo thủ của quota query D1, vì tài liệu D1 tính mỗi `db.batch()` là một query) chạm trần 1000 sớm hơn (lỗi, không mất grant) |

Hệ quả:
- **Mất bản duy nhất của ý định thưởng** xảy ra khi grant ở trạng thái *conflict chưa ghim* (position lệch, `claimed=1` lệch, quarantine-conflict). Các trạng thái này chỉ tồn tại trong outbox của DO và log `console.error('room-reward-conflict-pending')` (chỉ có id, không có nội dung).
- Với trạng thái *đã ghim* (`receipt-mismatch`), quarantine lưu **toàn bộ grant** (`pinMismatchStatements(db,id,grant)`), nên nội dung còn. Cái thiếu là **công cụ** dùng nó (T09-B7).
- Receipt `claimed=2` do pin chặn mọi bản claim cũ (không đọc `claimed<>0`), nên rollback **không** làm cấp phần thưởng sai. Rủi ro là mất/không cấp phần thưởng đúng, không phải cấp thừa.
- Chưa có pin nào trên production vì publisher mới chưa chạy ở đó. Rủi ro chỉ phát sinh **sau** khi bản mới chạy và gặp dữ liệu lệch.

## 3. Phương án

> **Lưu ý: mọi chỉ dẫn "trước/rồi mới rollback" trong mục 3 và 4 này là thiết kế gốc và ĐÃ BỊ THAY THẾ bởi chính sách roll-forward-only ở đầu tài liệu.** Khi đã có bản T09 phục vụ production, KHÔNG có điều kiện nào ("D1 sạch", "đã dump", "cửa sổ ngắn") khiến rollback về trước T09 được phép: chỉ roll-forward hoặc contain. Các truy vấn dưới đây vẫn dùng được, nhưng chỉ để **thu bằng chứng**.

### Mức 0 — Thu bằng chứng bằng SQL chỉ đọc (không đổi mã; KHÔNG phải cổng cho phép rollback)

Chạy và lưu kết quả (để có bằng chứng trước/sau sự cố hoặc deploy):

```sql
SELECT reason, COUNT(*) FROM room_reward_quarantine GROUP BY reason;
SELECT COUNT(*) FROM room_rewards WHERE claimed = 2;
```

và dump toàn bộ `room_reward_quarantine` (payload là grant đầy đủ) ra file evidence. ~~Quy tắc gốc: nếu có `receipt-mismatch` hoặc `claimed=2`, dump rồi mới rollback~~ — **đã bị thay thế bởi chính sách roll-forward-only: dump KHÔNG làm rollback sâu trở nên được phép**; bản dump chỉ dùng để xử lý sau bằng tay (Mức 2 / ca B7). Giữ được grant **đã ghim**, nhưng **không** giữ được grant conflict chưa ghim còn trong outbox.

### Mức 1 (khuyến nghị): sổ conflict bền vững `room_reward_conflicts`

Bảng mới (schema cộng thêm, publisher cũ bỏ qua nên rollback không cần hạ schema):

```sql
CREATE TABLE IF NOT EXISTS room_reward_conflicts(
  id TEXT PRIMARY KEY, reason TEXT NOT NULL, grant TEXT NOT NULL,
  first_seen INTEGER NOT NULL, last_seen INTEGER NOT NULL, resolved INTEGER NOT NULL DEFAULT 0);
```

- `publishGrants`: mỗi lần `conflicts.push(...)` đồng thời `INSERT OR IGNORE`/cập nhật `last_seen` một hàng với **grant đầy đủ** (`identity(grant)`). Chỉ chạy ở nhánh conflict (hiếm), nên chi phí đường bình thường không đổi (vẫn ≤4 query/grant); nhánh conflict thêm 1 ghi/grant và nằm trong cùng ngân sách batch.
- Không ACK dựa vào sổ này: outbox vẫn là chủ. Sổ chỉ là bản sao bền, nên ACK nhầm do publisher cũ không còn làm mất nội dung.
- `resolved=1` chỉ do công cụ ở Mức 2 đặt.

### Mức 2: công cụ đối soát và gỡ quarantine (giải T09-B7)

Script chạy tay `tools/ops/room-reward-reconcile.mjs`, **mặc định dry-run**, ghi báo cáo, cần `--apply --id <id>` cho từng hàng:

1. Đọc `room_reward_quarantine` (reason `receipt-mismatch`) và `room_reward_conflicts` chưa giải quyết.
2. Với mỗi id, so receipt hiện có với grant lưu (dùng chính `storedReceiptMatches`/`sameStoredPayload`, import từ module sản phẩm để không lệch logic).
3. Phân loại:
   - Receipt khớp grant (ví dụ bản ghi outbox bị ghi đè cùng id, T09-B7) → có thể **gỡ ghim**: một batch nguyên tử `DELETE FROM room_reward_quarantine WHERE id=? AND reason='receipt-mismatch' AND payload=?` + `UPDATE room_rewards SET claimed=0 WHERE id=? AND claimed=2 AND payload=?`, guard bằng đúng nội dung đã đọc.
   - Receipt không khớp, chưa claim → giữ ghim; xuất báo cáo kèm grant để chủ dự án quyết cấp bù thủ công.
   - Receipt đã `claimed=1` → không thu hồi; chỉ ghi nhận.
4. Mỗi thao tác ghi một dòng audit (bảng hoặc file JSONL), cần hai người duyệt trước `--apply` ở production.

### Mức 3 (chỉ nếu bắt buộc phải rollback dưới T09 sau khi bản mới đã chạy production): bản "sàn rollback"

Phát hành trước một bản trung gian chứa **duy nhất** các guard ACK của publisher mới vào publisher cũ (không batch, không đổi hành vi khác): receipt phải `claimed IN (0,1)` và không có quarantine mismatch mới ACK; quarantine phải đọc lại đúng bằng chứng mới ACK. Rollback về bản trung gian này an toàn; rollback sâu hơn (về `56199fdc`) vẫn không an toàn. Chi phí: thêm một lần deploy production và một bộ test riêng. Không đề xuất làm trừ khi chủ dự án yêu cầu khả năng rollback về mốc cũ.

### Phương án loại bỏ: bảng shadow cho mọi grant

Ghi mọi grant vào shadow trước khi publish (thêm 1 ghi/grant ⇒ ≤5 query/grant, trần ~200 grant/flush). Bảo vệ đầy đủ hơn nhưng tốn ngân sách query và cần cơ chế dọn; Mức 1 đã bao các trường hợp có rủi ro thật (conflict) với chi phí thấp hơn nhiều.

## 4. Rolling deploy

- Workers/DO chạy song song hai phiên bản trong lúc chuyển. Phiên bản khác nhau cùng đọc/ghi D1. Mọi ghi của publisher mới đều idempotent theo id và dùng `INSERT OR IGNORE`, nên hai phiên bản không phá nhau; điểm lệch duy nhất là bảng ở mục 2 (ACK của bản cũ). Vì vậy trong cửa sổ deploy, **không** để bản cũ ACK các id đang conflict. ~~Thiết kế gốc: chấp nhận cửa sổ ngắn khi truy vấn Mức 0 báo chưa có conflict~~ — **đã bị thay thế**: truy vấn D1 sạch không chứng minh được không có grant đang nằm trong outbox DO hoặc đang publish, nên KHÔNG có "cửa sổ ngắn" cho phép bản cũ chạy lại sau khi bản T09 đã phục vụ production. Cách duy nhất để bản cũ không ACK các id conflict là Mức 3 (chưa làm, cần chủ dự án duyệt); nếu không có Mức 3 thì chỉ roll-forward hoặc contain.
- Kind lạ do bản mới sinh ra: claim đã coi là `deferred` (không ghim, không cấp), nên bản cũ/mới đồng tồn tại không làm cấp thừa.

## 5. Kiểm thử bắt buộc trước khi tích hợp

1. Test Durable Object thật (workerd/Miniflare): bơm grant lệch → publisher mới ghim/conflict → **hoán sang publisher cũ** (nạp `36e518d^1:room-rewards.js` làm fixture) → xác nhận cách nó ACK, và với Mức 1 xác nhận nội dung vẫn còn trong `room_reward_conflicts`.
2. Test reconcile: gỡ ghim khi receipt khớp; từ chối khi receipt đổi giữa lúc đọc và ghi (guard `payload=?`); không bao giờ đụng `claimed=1`.
3. Test ngân sách: 250 grant conflict trong một flush không vượt 1000 STATEMENT (cận trên bảo thủ của quota query D1; kể cả ghi sổ conflict), kèm số lần gọi `db.batch`/`prepare().run` riêng.
4. Hai reviewer độc lập (một người chuyên D1/DO) trước khi merge — **phần còn thiếu duy nhất; chưa làm**. Tiêu chí thay thế cho "kịch bản rollback được diễn tập trên staging" **ĐÃ ĐƯỢC chủ dự án duyệt ngày 26/11/2026** (xem đầu tài liệu và `TASKS.md` T09-B11): (a) test Durable Object thật hoán publisher cũ vào CHÍNH DO (đã có: `room-reward-conflict-ledger-runtime`, nhãn `workerd`; fixture tắt alarm nên chỉ các lượt publish tường minh chạy); (b) diễn tập CÔNG CỤ đối soát trên D1 staging (đã chạy: `TASKS.md` T09-B10, cùng lần chạy lại có `--grant-hash` do orchestrator thực hiện ngày 26/11/2026); (c) rollback phiên bản thật **KHÔNG diễn tập**: không có hai bản staging để đổi phiên bản thật, và chính sách roll-forward-only cấm rollback sau khi T09 đã phục vụ production.

## 6. Quyết định cần chủ dự án

1. Có cần khả năng rollback **dưới** T09 sau khi bản mới đã chạy production không? Nếu không (mặc định hiện tại): chỉ Mức 0 + Mức 1 + Mức 2 (thu bằng chứng + đối soát sau sự cố) và chính sách bắt buộc **roll forward** ngay từ lần T09 đầu tiên phục vụ production. Nếu có: phải làm Mức 3 (bản "sàn rollback") trước khi bản T09 đầu tiên lên production; chủ dự án duyệt.
   - **QUYẾT ĐỊNH (27/11/2026, chủ dự án): không cần — KHÔNG làm Mức 3.** Chính sách roll-forward/contain là vĩnh viễn cho đến khi chủ dự án mở lại quyết định; muốn rollback dưới T09 thì phải làm Mức 3 TRƯỚC deploy T09 đầu tiên (chưa có bản T09 nào phục vụ production tại thời điểm quyết định; production chạy `fef29f30`).
2. Duyệt thêm bảng `room_reward_conflicts` (schema cộng thêm, cần migration và áp trước deploy theo bước 3c của `prod-candidate-5.sh`).
3. (Đã duyệt 26/11: thay tiêu chí.) Ai là hai reviewer; tiêu chí thay thế "diễn tập rollback trên staging" bằng (a)/(b)/(c) ở mục 5.4 hay không.
