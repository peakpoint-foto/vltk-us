# T09 — Thu bằng chứng và đối soát sau sự cố (Mức 0–2), 26/11/2026

## 0. CHÍNH SÁCH BẮT BUỘC (đọc trước)

**Mức 0, 1, 2 KHÔNG làm cho việc rollback sâu (về bản trước PR #104, ví dụ `56199fdc`) trở nên an toàn sau khi một bản có T09 đã chạy ở production.** Chúng chỉ là hai thứ: (1) **thu bằng chứng** (dump Q1–Q5 + sổ `room_reward_conflicts`) và (2) **công cụ đối soát sau sự cố** (`tools/ops/room-reward-reconcile.mjs`). Chúng không chặn publisher cũ ACK grant, và không có cách nào chứng minh hệ thống đã yên tĩnh:

- Bảo trì (`cau_hinh.bao_tri`) chỉ chặn `/api/*` của người không phải admin (`index.js` ~dòng 327). Nó **không dừng `/ws` và `/api/ws`**: socket đang mở vẫn sinh grant mới, và alarm retry của Durable Object chạy tới ~5 phút.
- "Hai lần đọc giống nhau" chỉ nói rằng trong khoảng giữa hai lần đọc không có hàng mới được ghi; không chứng minh outbox của DO rỗng hay không còn grant đang bay. Grant chưa từng được ghi vào sổ (conflict chưa kịp báo, grant còn trong outbox DO) vẫn có thể mất khi publisher cũ ACK.

**Chính sách duy nhất, không có ngoại lệ:** một khi bản có T09 đã phục vụ production — dù chỉ một phút — thì **chỉ roll-forward hoặc contain (công tắc)** cho đến khi có bản "sàn rollback" (Mức 3 của thiết kế: bản trung gian mang guard ACK của publisher mới) do chủ dự án duyệt. Mức 3 **chưa làm**. Rollback về bản trước T09 chỉ được phép khi chưa từng có bản T09 nào phục vụ production. Điều kiện này xét theo **lịch sử deployments** (`wrangler deployments list`, handoff, nhật ký deploy), KHÔNG theo bản đang chạy: một hotfix không chứa T09 chạy sau một bản T09 vẫn là "đã từng có bản T09 phục vụ".

**Không có ngoại lệ "D1 sạch / rollback ngay sau deploy":** grant có thể còn nằm trong outbox của Durable Object hoặc đang được publish nên chưa xuất hiện ở D1, kể cả ngay sau lần deploy đầu tiên; Q1–Q5 sạch không chứng minh điều ngược lại. Mọi chỉ dẫn rollback ở `tools/deploy/prod-candidate-5.sh`, `tools/deploy/tat-nhanh.sh`, `tools/deploy/canary.mjs`, `claude/PROD-DEPLOY-RUNBOOK.md`, `claude/ke-hoach-go-20261118.md` mang cảnh báo này. Q1–Q5 vẫn nên chạy để có bằng chứng, nhưng kết quả của chúng không mở khóa rollback.

Áp dụng tài liệu này khi: cần bằng chứng trước/sau một sự cố hoặc deploy; hoặc cần xử lý id đã bị ghim/ghi sổ conflict. Thiết kế: `claude/DESIGN-t09-rollback-20261126.md`. Chỉ `SELECT`/export, không ghi D1 (trừ khi chạy công cụ ở mục 4 với `--apply`).

Vì sao cần bằng chứng: publisher cũ ACK (xóa khỏi outbox Durable Object) grant mà publisher mới giữ lại. Nội dung grant chỉ còn trong D1: `room_reward_quarantine.payload` (grant đã ghim) và `room_reward_conflicts.grant` (mọi conflict đã kịp ghi từ Mức 1, mỗi phiên bản grant một hàng theo `(id, grant_hash)`).

**Giới hạn không khắc phục được:** repo không có công tắc dừng riêng publisher room-reward. Bảo trì chặn đường API người chơi nhưng không dừng WebSocket/alarm (xem trên).

## 1. Truy vấn cổng (chỉ đọc)

Lệnh mẫu (thay `<DB>`, `<CONFIG>`; production là `vltk-web` + `backend/wrangler.toml`, staging dùng DB/config staging; luôn nêu `--remote` và `--config` rõ ràng). Dùng `--command` (một câu lệnh mỗi lần), **không** dùng `--file` với `--remote` (wrangler@4.162.0: đường import, không trả hàng và DB không phục vụ truy vấn trong lúc import):

```bash
npx --yes wrangler@4.162.0 d1 execute <DB> --remote --config <CONFIG> --json --command "<SQL>"
```

**Q1 — số quarantine theo lý do**

```sql
SELECT reason, COUNT(*) AS n FROM room_reward_quarantine GROUP BY reason ORDER BY reason;
```

**Q2 — số receipt đang bị cô lập (`claimed=2`)**

```sql
SELECT COUNT(*) AS claimed2 FROM room_rewards WHERE claimed = 2;
```

**Q3 — dump toàn bộ quarantine** (`payload` là grant đầy đủ hoặc bằng chứng claim)

```sql
SELECT id, reason, payload FROM room_reward_quarantine ORDER BY id;
```

**Q4 — receipt và vị trí của CÙNG một tập id: mọi receipt `claimed=2`, mọi id có hàng quarantine (mọi `reason`), và mọi id có hàng sổ conflict chưa resolved (kể cả `claimed=1` lệch và conflict `room-reward-receipt-position` không tạo ghim)**

```sql
SELECT r.id, r.user_id, r.slot, r.character_id, r.zone, r.exp, r.claimed, r.payload
FROM room_rewards r
WHERE r.claimed = 2
   OR r.id IN (SELECT id FROM room_reward_quarantine)
   OR r.id IN (SELECT id FROM room_reward_conflicts WHERE resolved = 0)
ORDER BY r.id;
```

Hàng vị trí **cùng tập id** (cùng ba điều kiện, không thu hẹp hơn Q4):

```sql
SELECT p.receipt_id, p.producer, p.sequence FROM room_reward_positions p
WHERE p.receipt_id IN (SELECT id FROM room_rewards WHERE claimed = 2)
   OR p.receipt_id IN (SELECT id FROM room_reward_quarantine)
   OR p.receipt_id IN (SELECT id FROM room_reward_conflicts WHERE resolved = 0)
ORDER BY p.receipt_id;
```

(Nếu chưa có bảng `room_reward_conflicts` — bản chạy chưa có Mức 1 — bỏ dòng thứ ba của MỖI truy vấn.)

**Q5 — sổ conflict (chỉ khi bảng đã có; Mức 1 đã deploy)**

```sql
SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'room_reward_conflicts';
SELECT reason, resolved, COUNT(*) AS n FROM room_reward_conflicts GROUP BY reason, resolved;
SELECT id, grant_hash, reason, grant, first_seen, last_seen, resolved FROM room_reward_conflicts ORDER BY id, first_seen;
```

## 2. Checklist thu bằng chứng (KHÔNG phải điều kiện an toàn để rollback)

Checklist này chỉ để có bản sao nội dung grant trước/sau một sự cố hoặc deploy. Làm xong checklist **không** biến rollback sâu thành an toàn (xem mục 0); chính sách vẫn là roll forward.

1. Ghi giờ UTC và phiên bản đang chạy (`node tools/deploy/lay-version.mjs`) vào `GATE.md`.
2. Tùy chọn: bật bảo trì (`POST /api/quan-tri/bao-tri {"bat":true,"den":<ms>,"loi":"..."}` bằng admin) để giảm lưu lượng `/api/*` của người chơi. Nó **không** dừng `/ws`/`/api/ws` và alarm DO, nên không được coi là dừng luồng ghi.
3. Tạo thư mục evidence **ngoài thư mục được Wrangler phục vụ và không commit**: `logs/t09-rollback/<UTC yyyymmdd-hhmm>/` (đã `.gitignore`, `.assetsignore` loại). Dump chứa dữ liệu người chơi: không dán vào chat/PR.
4. Chạy đủ Q1–Q5 (kể cả hàng sổ conflict chưa resolved và receipt `claimed=1` lệch trong Q4), mỗi truy vấn một file JSON thô: `q1-quarantine-reasons.json`, `q2-claimed2.json`, `q3-quarantine-dump.json`, `q4-receipts.json` (+ `q4-positions.json`), `q5-conflicts.json` (Q5 ghi "không có bảng" nếu chưa có). Thêm `d1 export` đầy đủ nếu chủ dự án yêu cầu: `npx --yes wrangler@4.162.0 d1 export <DB> --remote --config <CONFIG> --output logs/t09-rollback/<stamp>/d1-full.sql`. Ghi `sha256sum` của mọi file vào `GATE.md` và chép cả thư mục ra nơi lưu ngoài repo (chủ dự án chỉ định); không xóa bản gốc.
5. Lặp lại dump sau sự kiện (`after-*.json`) và so với bản trước. Hàng mới phải được dump bổ sung. Hai lần đọc giống nhau chỉ là một quan sát tại hai thời điểm, **không** chứng minh quiescence.
6. Đọc kết quả: `receipt-mismatch`, `claimed=2`, hàng conflict `resolved=0`, receipt `claimed=1` lệch là bằng chứng cần xử lý theo mục 4. `reason` khác `receipt-mismatch` (`payload-corrupt`, `receipt-value-invalid`, `owner-not-found`, ...) cũng là bằng chứng cần dump; công cụ không gỡ chúng. Kết quả "sạch" **không** cho phép rollback sâu: grant chưa vào sổ vẫn có thể mất.

## 3. Giới hạn (không có điều gì ở đây làm rollback sâu an toàn)

- Giữ được grant **đã ghim** (quarantine) và, từ Mức 1, grant đã báo conflict (sổ, mọi phiên bản). **Không** giữ được grant conflict chưa kịp ghi sổ hay chưa kịp publish: chúng chỉ ở outbox Durable Object (và log `room-reward-conflict-pending`, chỉ có id).
- **Không có trần ghim; sổ bị chặn cứng `LEDGER_PER_FLUSH = 25` upsert mỗi flush.** Receipt lệch chưa claim luôn bị ghim ngay (claimed=2 + quarantine) như trước PR này. Chi phí cộng thêm của sổ `room_reward_conflicts` tối đa 25 statement mỗi flush, bất kể backlog và bất kể đường đọc (SELECT tra character, lệnh legacy, statement phát lại không ảnh hưởng con số này), nên tổng không vượt chi phí trước PR quá 25 statement, **cộng tối đa 1 statement DDL (`CREATE TABLE IF NOT EXISTS`) ở flush có conflict đầu tiên trên mỗi isolate/đối tượng DB** (kể cả khi migration 0029 đã tạo bảng; flush kế tiếp không còn DDL). Backlog lớn được ghi sổ dần theo kiểu cố gắng (xem giới hạn con trỏ ngay dưới; trong điều kiện thứ tự ứng viên ổn định thì 700 grant cần 28 flush, nhưng đó không phải cam kết). Grant chưa kịp ghi sổ vẫn ở outbox chưa ACK (log `room-reward-ledger-deferred`) và nếu receipt lệch thì đã bị ghim (nội dung nằm trong quarantine). **Lỗi ghi sổ không bao giờ làm hỏng đường publish/save**: log `room-reward-ledger-error` (chỉ id), không throw. **DDL bảng sổ tách khỏi batch khởi tạo bắt buộc** (`roomRewardSchema`): lỗi riêng của DDL này làm việc ghi sổ bị bỏ qua (log `room-reward-ledger-schema-error`, không throw) chứ không reject publisher/claim; migration 0029 vẫn là đường chính. Khi điều tra, tìm các log `room-reward-conflict-pending`, `room-reward-ledger-deferred`, `room-reward-ledger-error`, `room-reward-ledger-schema-error`.
- **Phép đo là SỐ STATEMENT, không phải quota.** Các test đếm số statement (mỗi statement của một `db.batch()` tính một đơn vị) để chứng minh trần 25 upsert/flush. Đó là cận trên BẢO THỦ của quota "query mỗi invocation": tài liệu D1 (https://developers.cloudflare.com/d1/platform/limits/, mục Batch limits) tính mỗi `db.batch()` là MỘT query. Test in thêm số lần gọi `db.batch` và số `prepare().run/first/all` riêng (cận dưới). Kết luận "dưới ngưỡng 1000" từ số statement vì vậy chỉ là cận trên, không phải đo quota thật.
- **Giới hạn của con trỏ sổ — KHÔNG có bảo đảm phủ hết backlog**: mỗi flush chỉ ghi tối đa 25 conflict, bắt đầu từ một con trỏ theo CHỈ SỐ trong danh sách ứng viên (xoay vòng theo chỉ số, không ưu tiên theo tuổi; chỉ duyệt tối đa 25 phần tử, không sao chép cả backlog). Danh sách đó không ổn định giữa các flush (`queueRoomRewards` xóa rồi chèn lại khóa tài khoản nên thứ tự đổi; grant được ACK rời danh sách; grant mới vào), nên chỉ số cũ có thể bỏ sót hoặc lặp grant; con trỏ lại chỉ nằm trên instance Durable Object (không lưu bền, không có alarm lưu nó) và nạp nguội đưa nó về 0. Vì vậy ghi sổ cho backlog > 25 là **cố gắng; không có cam kết** rằng mọi grant conflict đều vào sổ. Chấp nhận: sổ chỉ là bản sao phụ (quarantine và outbox vẫn là chủ); không thêm cơ chế lưu bền hay đổi thứ tự. Grant lệch luôn bị ghim ngay (quarantine giữ nội dung) bất kể sổ; phần có thể thiếu trong sổ là các conflict chưa ghim (position lệch, `claimed=1` lệch...), mà người vận hành phải coi là chưa được sao lưu.
- **Một hạn mức cho MỌI loại conflict**: conflict legacy (tổng hợp legacy không xác nhận được chủ) và conflict grant dùng CHUNG một danh sách + hạn mức `LEDGER_PER_FLUSH` và con trỏ; tổng upsert sổ mỗi flush ≤ 25. Việc ghi sổ nằm SAU mọi thao tác publish/ghim của flush (grant tốt vẫn publish trong flush đó, không bị sổ tiêu ngân sách trước). Con trỏ được khóa theo phạm vi flush (toàn phòng hoặc một tài khoản). Conflict vượt hạn mức hoãn sang flush sau (vẫn chưa ACK) theo kiểu cố gắng nêu trên.
- Không ngăn publisher cũ ACK; chỉ bảo đảm có bản sao (đã ghi sổ) để cấp bù. Chặn ACK cần Mức 3 (bản "sàn rollback"), **chưa làm**.
- Bảng `room_reward_conflicts` do migration `0029_room_reward_conflicts.sql` tạo, phải áp trước khi deploy bản có Mức 1 (bước 3c của `tools/deploy/prod-candidate-5.sh`).

## 4. Xử lý từng id bằng công cụ đối soát (`tools/ops/room-reward-reconcile.mjs`)

Luôn bắt đầu bằng dry-run: `node tools/ops/room-reward-reconcile.mjs --config <CONFIG> --db <DB> --remote --evidence logs/t09-rollback/<stamp>/evidence.jsonl`. Công cụ đọc bằng `--command` (không `--file`), không ghi D1. Lớp của từng id:

> **ĐIỀU KIỆN BẮT BUỘC TRƯỚC MỌI `--apply` TRÊN PRODUCTION (thiết kế Mức 2 mục 3): hai người duyệt độc lập.** Trước khi chạy lệnh `--apply` đầu tiên, phải có **hai người duyệt độc lập** (không phải người chạy lệnh, không phải nhau) đã đọc dry-run `--id <id>` của đúng id và bằng chứng độc lập về outbox. Ghi vào file audit/PR/`TASKS.md` TRƯỚC khi chạy: (1) **tên hai người duyệt**; (2) **đường dẫn bằng chứng** (`evidence.jsonl`, dump DO/outbox, dump Q3–Q5); (3) **đúng dry-run đã đối chiếu** (đường dẫn/đầu ra JSON, kèm `grantHash`, `quarantineHash`, `receiptHash`). Cờ `--confirm-outbox-checked` và `--grant-hash` **KHÔNG thay thế phê duyệt này**: chúng chỉ là lời xác nhận của người chạy gắn với một phiên bản grant; công cụ không kiểm chứng được và không biết ai đã duyệt. Công cụ cũng KHÔNG kiểm tra có hai người duyệt hay không (không có tham số `--approved-by`): đây là điều kiện quy trình, không có hồ sơ duyệt thì không chạy `--apply`.

Cách công cụ đọc/ghi: `--apply --id` chỉ truy vấn ĐÚNG id đích (receipt, quarantine, position, nhân vật chủ sở hữu, mọi hàng sổ của id), không tải toàn bộ quarantine/sổ (backlog không liên quan có thể vượt giới hạn kích thước kết quả D1). Phản hồi wrangler là JSON hợp lệ nhưng sai cấu trúc (`[]`, `[{}]`, `results` không phải mảng khi đọc; phần tử đầu không phải object khi ghi) là lỗi `unreadable-response`, KHÔNG phải "không có hàng" hay "ghi thành công": lúc đọc trước S1 thì dừng, không ghi gì (thoát 2); sau khi đã gửi lệnh ghi thì `unknown-result`. **Mọi lệnh ghi (S1/S2/S3, `paid-cleanup`, `ledger-resume`) phải trả `success === true` cùng `meta.changes` nguyên**: thiếu `success` (kể cả khi có `meta.changes` hợp lệ) là `unknown-result` và chuỗi ghi DỪNG ngay, không ghi tiếp. **Trước khi báo `applied`, công cụ đọc lại bằng MỘT câu SELECT (một snapshot)** gồm receipt, quarantine, position, chủ sở hữu (nhân vật + user) và mọi hàng sổ chưa resolved của id, cho MỌI nhánh (kể cả khi lúc đọc chưa có hàng sổ). `applied` sạch chỉ khi: receipt khớp grant ở `claimed` 0/1 và không còn quarantine; position khớp producer/sequence của grant (hoặc vắng đúng như lúc inspect); chủ sở hữu còn đúng (`user_id`, `slot`, `character_id` như lúc inspect, nhân vật và user còn tồn tại); không còn hàng sổ chưa resolved. Lệch bất kỳ điều kiện đầu → `partial`; còn hàng sổ mở → `applied-ledger-pending`; cả hai kèm chạy lại `dry-run --id`. **Định danh đích D1**: đầu ra dry-run (`target`) và MỌI dòng audit (`target`) mang `db`, `config`, `mode` (`remote`/`local`) và `databaseIds` (các khối `d1_databases` của config khớp `--db`, kèm `database_id`) để đối chiếu với hồ sơ duyệt và phân biệt staging với production có cùng `grantHash`; hồ sơ duyệt phải ghi đúng `database_id` của đích.

- **Position và ánh xạ chủ sở hữu (vòng 13)**: công cụ LUÔN đọc hàng `room_reward_positions` của receipt (mọi nhánh apply). Grant mang `producer/sequence`: hàng khác là `position-mismatch`, thiếu hàng thì không. Grant KHÔNG mang `producer/sequence` mà receipt đã có hàng position (nguồn khác, grant không chứng minh được) → `b-verify-manual`, từ chối apply; vắng thì phải còn vắng (guard `NOT EXISTS` trong S1/S2/S3, `p_present` ở snapshot cuối; xuất hiện giữa chừng → `noop-guard`/`partial`). Grant KHÔNG mang `uid`: chủ sở hữu suy từ `users.ten = grant.account` (cùng vị từ với publisher), nên S1/S2/S3 guard thêm `EXISTS(users WHERE id = <user_id của receipt> AND ten = <grant.account>)` và snapshot cuối đọc `owner_account_matches` trong cùng câu SELECT; tên chuyển sang user khác giữa chừng → S2 không xóa ghim (`noop-guard`/`partial`).
- `a-unpin` / `a-unpin-resume`: receipt **và** vị trí khớp grant đã ghim. Dry-run in cho mỗi id `grantHash` (cùng `quarantineHash`, `receiptHash`) và, ở `target`, `databaseId`. Gỡ ghim: `--apply --id <id> --audit <file.jsonl> --confirm-outbox-checked --grant-hash <grantHash> --database-id <databaseId>` (từng hàng). **Mọi lớp apply (`a-unpin`, `a-unpin-resume`, `paid-cleanup`, `ledger-resume`) từ chối nếu thiếu `--confirm-outbox-checked`, `--grant-hash` HOẶC `--database-id`**, và công cụ đọc lại trạng thái rồi từ chối (không ghi gì, không dòng audit) nếu `grantHash` hiện tại khác hash được cung cấp (outbox/quarantine đã đổi sang phiên bản B sau dry-run, hoặc đối chiếu nhầm phiên bản). Audit lưu `grantHash`, `quarantineHash`, `receiptHash`, cờ, operator và `target.databaseId`. **Cặp tham số `--confirm-outbox-checked`/`--grant-hash` là LỜI XÁC NHẬN CỦA NGƯỜI VẬN HÀNH, công cụ không kiểm chứng được bằng máy**: nó không thấy outbox của Durable Object, và các log `room-reward-conflict-pending` / `room-reward-ledger-deferred` / `room-reward-ledger-error` chỉ có id, KHÔNG phân biệt phiên bản grant nên KHÔNG chứng minh outbox không đổi từ A sang B. Chỉ dùng khi có bằng chứng độc lập từ nguồn có thẩm quyền: nội dung/phiên bản outbox lấy từ dump/storage của Durable Object của phòng, hoặc hồ sơ sự kiện sinh grant, cho thấy chỉ có đúng phiên bản grant có `grantHash` đó (ghi nguồn bằng chứng vào `GATE.md`). **Không có bằng chứng đó thì KHÔNG dùng và đi đường thủ công `b-verify-manual` (ca B7 ở dưới).** Kết quả `applied` / `noop-guard` / `partial` / `unknown-result` lấy từ `meta.changes`; `partial` yêu cầu chạy lại dry-run `--id` đọc lại trạng thái. **S2 và S3 trả `meta.changes=0` KHÔNG chứng minh trạng thái** (một lần apply khác có thể đã xóa quarantine hoặc resolve/xóa hàng sổ): thông điệp chỉ nói "guard không khớp", không khẳng định quarantine còn, claim bị chặn hay sổ đang ở trạng thái nào. **`unknown-result`**: lệnh ghi đã được gửi mà wrangler lỗi/mất phản hồi/JSON không đọc được nên lệnh CÓ THỂ đã commit; công cụ không khẳng định gì — đọc lại bằng `--id <id>` trước khi làm gì. Chỉ khi D1 từ chối câu lệnh (JSON hợp lệ `success=false`) mới là lỗi xác định.
- **Khóa đích D1 (`--database-id`)**: `--db`/`--config` chỉ chỉ đích; công cụ xác định MỘT `database_id` duy nhất từ khối `[[d1_databases]]` **cấp cao nhất** của `--config` khớp `--db` (theo `database_name` hoặc `binding`; khối trong `[env.*]` không dùng vì `d1 execute` không truyền `--env`). Không có / nhiều id khác nhau / không phải UUID → từ chối cả dry-run lẫn apply (không spawn wrangler). Dry-run in `target.databaseId`; người duyệt đối chiếu UUID này với hồ sơ duyệt (staging vs production), apply bắt buộc `--database-id <uuid>` đúng bằng nó (sai/thiếu → từ chối trước mọi lệnh, không ghi, không audit). Mọi lệnh wrangler của MỘT lần chạy dùng **một bản config đóng băng** (thư mục tạm, đúng một khối `d1_databases` mang UUID đã khóa; xóa sau khi chạy; `--local` dùng `--persist-to <thư mục config gốc>/.wrangler/state`) nên đổi `--config` giữa các lệnh không đổi đích; thêm lưới an toàn: trước MỖI lệnh ghi công cụ đọc lại config gốc và từ chối (chưa gửi) nếu `database_id` đã đổi. Giới hạn: không chống được việc tráo DB phía Cloudflare hay đăng nhập sai tài khoản; wrangler nhận `account_id` từ `account_id` của config gốc (nếu có) hoặc môi trường. Đã kiểm bản config đóng băng với `wrangler d1 execute --local` thật; đường `--remote` chưa chạy lại sau thay đổi này.
- `ledger-resume`: **không còn quarantine nào** (S1/S2 xong) nhưng S3 chưa resolve sổ; receipt (claimed 0/1) khớp grant, đúng MỘT phiên bản grant chưa resolved. Chỉ resolve sổ (S3 với đủ guard), không đụng receipt. Receipt khớp mà còn quarantine lý do khác (không phải `receipt-mismatch`) → `b-verify-manual` (chỉ báo cáo, từ chối `--apply`). Đây là đường duy nhất hoàn tất S3: **công cụ không in lệnh SQL bỏ guard**; khi S3 không qua guard hãy chạy lại dry-run `--id <id>`, đọc lại receipt/quarantine/sổ/phiên bản cạnh tranh, rồi chạy lại cùng lệnh apply với `--grant-hash` hiện tại (S3 áp lại đúng các guard).
- **Dry-run `--id <id>`** (không `--apply`): đọc TRỰC TIẾP receipt, quarantine, position và mọi hàng sổ (kể cả đã resolved) của id, kể cả khi id không còn thuộc tập conflict/quarantine (ví dụ S2 đã commit mà chưa có hàng sổ). Không ghi gì.
- `paid-cleanup`: receipt đã `claimed=1`, khớp grant đã ghim và quarantine `receipt-mismatch` còn (một claim của bản cũ bỏ qua quarantine, hoặc claim chen vào giữa lúc gỡ ghim). `--apply --id <id>` chỉ dọn quarantine và resolve sổ; **không** đụng receipt, không cấp lần hai, không thu hồi. Gặp `partial` sau khi một claim chen giữa thì chạy lại: lần chạy lại sẽ là `paid-cleanup`.
- `c-claimed`: receipt đã `claimed=1` mà không có quarantine khớp, hoặc khác grant đã ghim; không bao giờ thu hồi, chỉ ghi nhận.
- `position-mismatch`: hàng `room_reward_positions` lệch grant; sửa payload là không đủ; không gỡ ghim; xử lý thủ công như `b-verify-manual`.
- `b-verify-manual` (**kể cả ca B7**): receipt hiện có KHÁC grant đã lưu, **hoặc** sổ còn nhiều phiên bản grant chưa resolved cho cùng id (một `grant_hash` khác grant đang xét). Công cụ không gỡ ghim, không dọn, từ chối `--apply`, và việc kiểm phiên bản khác được lặp lại trong chính câu lệnh ghi (phiên bản xuất hiện sau khi đọc cũng chặn).
- `b-verify-manual` do **owner mất**: nhân vật (`character_id`) của receipt không còn tồn tại hoặc không còn thuộc đúng `(user_id, slot)` (`room_rewards` không có FK tới `characters`; API xóa nhân vật vẫn cho phép khi receipt `claimed=2`). Dry-run in `owner.present=false`; công cụ từ chối `--apply`; và S1/S2/S3 đều guard chủ sở hữu còn tồn tại trong chính câu lệnh ghi (nhân vật bị xóa giữa dry-run và S1 → `noop-guard`, giữa S1 và S2 → `partial`, quarantine giữ nguyên chặn claim). Xử lý thủ công theo ca B7 dưới đây.
- `applied-ledger-pending`: trước khi báo `applied`, công cụ đọc lại sổ theo id; còn hàng chưa resolved mà S3 không xử lý (ví dụ publisher ghi hàng sổ sau lúc đọc, khi đó chưa có hàng nào) thì KHÔNG báo `applied` sạch: conflict vẫn mở. Chạy `dry-run --id`; nếu là `ledger-resume` thì chạy lại cùng lệnh apply với `--grant-hash` hiện tại; nếu là `b-verify-manual` (nhiều phiên bản) thì xử lý thủ công.

Bước ghi (một câu lệnh mỗi lần, mỗi câu tự guard bằng đúng nội dung đã đọc): S1 `claimed 2→0`, S2 xóa quarantine, S3 resolve sổ. Trước S3 công cụ **đọc lại receipt** và chỉ tiếp tục nếu receipt vẫn khớp đúng grant theo vị từ của sản phẩm (payload byte-exact, hoặc chỉ khác annotation hợp lệ `baseExp/awardedExp/policyVersion` do claim thêm) ở claimed 0/1; câu lệnh S3 lại guard đúng hàng sổ đã đọc (`id`, `grant_hash`, `resolved=0`, `last_seen`) VÀ đúng receipt vừa đọc lại VÀ vị trí VÀ không có phiên bản grant khác chưa resolved. Không khớp (receipt đổi payload/EXP khi còn claimed=0, conflict mới, vị trí đổi, phiên bản grant mới) → `partial` kèm yêu cầu chạy lại dry-run `--id` rồi apply lại (KHÔNG có lệnh SQL bỏ guard), sổ giữ nguyên chưa resolved, không báo `applied`. `grant_hash` là SHA-256 của chuỗi `JSON.stringify(identity(grant))` đúng thứ tự khóa (không sắp xếp), vì publisher so payload theo byte: hai grant chỉ khác thứ tự khóa metadata là hai phiên bản, hai hàng sổ, và reconcile phân loại `b-verify-manual`. Công cụ không dùng shell; mọi đối số `--config/--db/--audit/--evidence` bị từ chối nếu chứa ký tự ngoài `[\w .:\\/@+=,()[\]~-]` hoặc bắt đầu bằng `-`. Trên Windows nó chạy `node <wrangler.js>` tìm trong cache npx (nạp bằng lệnh tĩnh `npx --yes wrangler@4.162.0 --version` nếu thiếu).

### Ca B7 — quy trình thủ công

Ca thật: receipt tốt A đã được publish; outbox sau đó bị ghi đè thành grant B cùng id; publisher ghim receipt A (claimed=2) và lưu B vào quarantine + sổ. Cấp bù B hay gỡ ghim A đều có thể sai. Với mỗi id `b-verify-manual`:

1. Lấy bằng chứng: `evidence.jsonl` (`receiptNow` = receipt A hiện có, `grantStored` = grant B, `evidence.diff` = các trường lệch, `versions` = mọi phiên bản grant trong sổ cho id này) và các dump Q3/Q4/Q5.
2. Xác định bản nào là ý định đúng: đối chiếu với nhật ký người chơi/hành động (`nhat_ky`), thời điểm `first_seen` của từng phiên bản trong sổ, và số EXP/vật phẩm người chơi đã nhận. Ghi kết luận kèm người xác minh vào `GATE.md`.
3. **Bước bắt buộc trước khi gỡ ghim hay cấp bù: xử lý grant B còn trong outbox DO.** Dùng bằng chứng độc lập (dump/storage của Durable Object của phòng, hồ sơ sự kiện sinh grant) để xác định outbox còn giữ B hay không. Nếu B còn chờ: gỡ ghim A khi B còn trong outbox thì publisher thấy receipt A ≠ B và **ghim lại A** (và ghi lại sổ B); cấp bù thủ công mà không xử lý B thì lần ghi sổ sau của publisher **mở lại hàng `resolved=1`**. Nếu chưa xử lý được outbox: ghi nhận ca **VẪN MỞ** vào `GATE.md`, không gỡ ghim, không cấp bù, không đặt `resolved=1`.
4. Khi outbox đã được xử lý và A đúng (B là bản ghi đè): **không cấp bù B**. Receipt A vẫn đang `claimed=2`; để người chơi nhận A phải gỡ ghim A bằng thao tác thủ công có hai người duyệt (SQL cụ thể do chủ dự án soạn từ bằng chứng; công cụ không làm thay) hoặc cấp A thủ công.
5. Khi outbox đã được xử lý và B đúng, A sai: cấp bù B thủ công từ `grantStored`, giữ A claimed=2.
6. Mọi quyết định + SQL đã chạy ghi vào `GATE.md`. Chỉ đặt `resolved=1` cho đúng hàng `(id, grant_hash)` **sau khi xác minh nguồn conflict đã được xử lý** (outbox không còn bản gây conflict, receipt đúng ý định); chưa xác minh được thì để hàng ở `resolved=0` và ghi ca vẫn mở.

## 5. Diễn tập staging (orchestrator đã chạy một lần ngày 26/11/2026 trên `vltk-web-staging`, kết quả ở `TASKS.md` T09-B10; các lệnh dưới là quy trình lặp lại)

Diễn tập staging không cần hai người duyệt nêu ở mục 4, nhưng mọi lệnh `--apply` trên **production** thì cần (xem mục 4); không sao chép lệnh dưới đây sang production khi thiếu hồ sơ duyệt.

Kết quả phải được ghi vào `TASKS.md` **trước khi merge #110**. Chỉ chạy trên D1 **staging**; `<DB>`/`<CONFIG>` là DB và config staging, luôn `--remote` + `--config` tường minh.

1. Tạo bảng sổ cho staging bằng ĐÚNG DDL của `0029_room_reward_conflicts.sql`, **bằng `d1 execute`, KHÔNG bằng `migrations apply`** khi config là staging hiện tại: `backend/wrangler.staging.toml` và `backend/wrangler.portal-staging.toml` dùng `migrations_dir = "staging-migrations"` (`backend/staging-migrations`, KHÔNG chứa 0029), nên `d1 migrations apply` không tạo bảng cần diễn tập và còn có thể áp các migration staging khác đang chờ. Chạy `npx --yes wrangler@4.162.0 d1 execute <DB> --remote --config <CONFIG> --command "<nội dung 0029_room_reward_conflicts.sql>"`, một câu lệnh mỗi lần (như lần diễn tập `TASKS.md` T09-B10). `d1 migrations apply` chỉ dùng cho config có `migrations_dir` chứa 0029 (production: `backend/wrangler.toml` → `../portal/migrations`) và chỉ SAU khi `d1 migrations list` cho thấy duy nhất 0029 đang chờ áp. Kiểm: `SELECT name FROM sqlite_master WHERE name='room_reward_conflicts'`.
2. Tạo dữ liệu thử có tiền tố `t09-rehearsal-` (receipt `claimed=2` có payload KHỚP grant, kèm quarantine `receipt-mismatch` chứa grant đầy đủ và hàng sổ conflict tương ứng). Cách chuẩn: để publisher của bản đã deploy ghim một receipt lệch rồi sửa payload receipt cho khớp grant; chỉ chèn tay nếu không có cách khác và ghi rõ vào `TASKS.md`.
3. Dry-run: `node tools/ops/room-reward-reconcile.mjs --config <CONFIG> --db <DB> --remote --evidence logs/t09-rollback/<stamp>/evidence.jsonl`, rồi `... --remote --id t09-rehearsal-1` (đọc trực tiếp). Kỳ vọng: id thử là `a-unpin`; ghi lại JSON, đặc biệt `grantHash`.
4. Apply: `node tools/ops/room-reward-reconcile.mjs --config <CONFIG> --db <DB> --remote --apply --id t09-rehearsal-1 --audit logs/t09-rollback/<stamp>/audit.jsonl --confirm-outbox-checked --grant-hash <grantHash ở bước 3> --database-id <target.databaseId ở bước 3>` (id thử chèn tay: không có outbox DO nào cần kiểm). Thử thêm một lần với `--grant-hash` sai và một lần với `--database-id` sai (UUID của DB khác): kỳ vọng từ chối, không ghi gì. Kỳ vọng `applied`, `changes {receipt:1,quarantine:1,ledger:1}` — **đây là lần đầu quan sát `meta.changes` thật của D1 remote; nếu thiếu `meta.changes` công cụ phải báo `unknown-result`, ghi lại nguyên văn**.
5. Xác minh D1: receipt `claimed=0`, không còn quarantine, hàng sổ `resolved=1`, publisher ACK ở lần flush sau.
6. Apply lần hai cùng lệnh: kỳ vọng từ chối (id không còn thuộc quarantine/sổ chưa resolved) hoặc `noop-guard`; không đổi hàng nào.
7. Dọn dữ liệu thử `t09-rehearsal-*` ở staging, ghi kết quả (lệnh, đầu ra, giờ UTC, người chạy) vào `TASKS.md`.
