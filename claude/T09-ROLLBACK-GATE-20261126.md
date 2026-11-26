# T09 — Cổng rollback bằng SQL chỉ đọc (Mức 0), 26/11/2026

Áp dụng cho **mọi** rollback production về bản trước PR #104 (publisher cũ, ví dụ `56199fdc`) sau khi bản có T09 đã chạy ở production. Thiết kế: `claude/DESIGN-t09-rollback-20261126.md`. Chỉ `SELECT`/export, không ghi D1 (trừ việc bật bảo trì ở bước 2). Không bỏ bước nào.

Vì sao: publisher cũ ACK (xóa khỏi outbox Durable Object) grant mà publisher mới giữ lại. Nội dung grant chỉ còn trong D1: `room_reward_quarantine.payload` (grant đã ghim) và `room_reward_conflicts.grant` (mọi conflict từ Mức 1, mỗi phiên bản grant một hàng theo `(id, grant_hash)`). Rollback không có bản dump = mất nội dung vĩnh viễn.

**Điều cổng này KHÔNG làm được:** repo không có công tắc dừng riêng publisher room-reward. Công tắc gần nhất là **bảo trì** (`cau_hinh.bao_tri`, bật qua `POST /api/quan-tri/bao-tri`, `backend/src/api/quantri.js`): mọi yêu cầu `/api/*` của người không phải admin trả 503 (`index.js` dòng ~327), tức dừng đường người chơi (claim, hành động mới). Nó **chưa được chứng minh** là dừng publisher trong Durable Object (alarm/pulse vẫn có thể flush outbox đã có). Vì vậy quy trình dưới đây dựa vào cửa sổ bảo trì + kiểm ổn định bằng hai lần đọc + dump sau chuyển, không dựa vào việc "đã dừng publisher".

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

**Q4 — receipt tương ứng của mọi hàng quarantine `receipt-mismatch`, mọi receipt `claimed=2`, và mọi receipt có hàng sổ conflict chưa resolved (kể cả `claimed=1` lệch)**

```sql
SELECT r.id, r.user_id, r.slot, r.character_id, r.zone, r.exp, r.claimed, r.payload
FROM room_rewards r
WHERE r.claimed = 2
   OR r.id IN (SELECT id FROM room_reward_quarantine WHERE reason = 'receipt-mismatch')
   OR r.id IN (SELECT id FROM room_reward_conflicts WHERE resolved = 0)
ORDER BY r.id;
```

(Nếu chưa có bảng `room_reward_conflicts` — bản chạy chưa có Mức 1 — bỏ dòng thứ ba.) Kèm hàng vị trí của các receipt đó:

```sql
SELECT p.receipt_id, p.producer, p.sequence FROM room_reward_positions p
WHERE p.receipt_id IN (SELECT id FROM room_reward_quarantine WHERE reason = 'receipt-mismatch')
   OR p.receipt_id IN (SELECT id FROM room_rewards WHERE claimed = 2)
ORDER BY p.receipt_id;
```

**Q5 — sổ conflict (chỉ khi bảng đã có; Mức 1 đã deploy)**

```sql
SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'room_reward_conflicts';
SELECT reason, resolved, COUNT(*) AS n FROM room_reward_conflicts GROUP BY reason, resolved;
SELECT id, grant_hash, reason, grant, first_seen, last_seen, resolved FROM room_reward_conflicts ORDER BY id, first_seen;
```

## 2. Checklist trước rollback

1. **Chốt cửa sổ bảo trì.** Xác định thời điểm rollback; thông báo người chơi; dừng mọi deploy khác. Ghi giờ UTC và phiên bản đang chạy (`node tools/deploy/lay-version.mjs`) vào `GATE.md` của bước 3.
2. **Dừng luồng ghi mới.** Bật bảo trì (`POST /api/quan-tri/bao-tri {"bat":true,"den":<ms>,"loi":"..."}` bằng tài khoản admin; hoặc `cau_hinh.bao_tri`). Chờ ít nhất 5 phút cho yêu cầu đang bay và alarm/pulse của Durable Object chạy hết. Nếu không thể bật bảo trì thì **không rollback**: không có cách nào khác trong repo để dừng đường ghi.
3. Tạo thư mục evidence **ngoài thư mục được Wrangler phục vụ và không commit**: `logs/t09-rollback/<UTC yyyymmdd-hhmm>/` (đã `.gitignore`, `.assetsignore` loại). Dump chứa dữ liệu người chơi: không dán vào chat/PR.
4. **Dump cuối SAU khi đã dừng (bước 2)**: chạy đủ Q1–Q5 (kể cả hàng sổ conflict chưa resolved và receipt `claimed=1` lệch trong Q4), mỗi truy vấn một file JSON thô: `q1-quarantine-reasons.json`, `q2-claimed2.json`, `q3-quarantine-dump.json`, `q4-receipts.json` (+ `q4-positions.json`), `q5-conflicts.json` (Q5 ghi "không có bảng" nếu chưa có). Thêm `d1 export` đầy đủ nếu chủ dự án yêu cầu: `npx --yes wrangler@4.162.0 d1 export <DB> --remote --config <CONFIG> --output logs/t09-rollback/<stamp>/d1-full.sql`. Ghi `sha256sum` của mọi file vào `GATE.md` và chép cả thư mục ra nơi lưu ngoài repo (chủ dự án chỉ định); không xóa bản gốc.
5. **Kiểm ổn định.** Chờ ≥ 2 phút rồi chạy lại Q1, Q2 và `SELECT COUNT(*), MAX(last_seen) FROM room_reward_conflicts` (nếu có bảng). Khác bước 4 → publisher vẫn đang ghi: quay lại bước 4 (dump mới), lặp đến khi hai lần liên tiếp giống nhau. Không qua bước 6 khi chưa ổn định.
6. Đọc kết quả:
   - Q1 không có `receipt-mismatch`, Q2 = 0, Q5 không có hàng `resolved=0`, Q4 rỗng → cổng **xanh**.
   - Có `receipt-mismatch`, `claimed=2`, hàng conflict `resolved=0` hoặc receipt `claimed=1` lệch → cổng **đỏ**: grant ghim/conflict sẽ bị publisher cũ ACK. Chỉ rollback khi chủ dự án chấp nhận bằng văn bản sau khi dump đủ; xử lý từng id theo mục 4 (dry-run công cụ đối soát trước; `--apply` từng hàng, hai người duyệt).
   - `reason` khác `receipt-mismatch` (`payload-corrupt`, `receipt-value-invalid`, `owner-not-found`, ...) cũng là bằng chứng cần dump; công cụ không gỡ chúng.
7. **Giữ trạng thái bảo trì đến khi đổi phiên bản xong.** Ngay trước lệnh rollback chạy lại Q1, Q2 và đếm sổ conflict; **so với bước 4** (đã ổn định). Khác → quay lại bước 4. Chỉ bảo trì xong và đã kiểm lại phiên bản mới (`lay-version.mjs`) mới tắt bảo trì.
8. Rollback xong (vẫn trong bảo trì): chạy lại Q1–Q5 vào cùng thư mục (`after-*.json`), so với bước 4 và bước 7. Hàng mới xuất hiện giữa bước 7 và lúc phiên bản đổi hẳn (Durable Object cũ vẫn chạy publisher mới trong cửa sổ chuyển) phải được dump bổ sung. Quarantine không được giảm (publisher cũ không xóa quarantine); receipt `claimed=2` vẫn chặn claim. Ghi kết quả vào `TASKS.md` mục T09 rồi mới tắt bảo trì.

## 3. Giới hạn của cổng này

- Giữ được grant **đã ghim** (quarantine) và, từ Mức 1, grant đã báo conflict (sổ, mọi phiên bản). **Không** giữ được grant conflict chưa kịp ghi sổ hay chưa kịp publish: chúng chỉ ở outbox Durable Object (và log `room-reward-conflict-pending`, chỉ có id).
- Cổng không ngăn publisher cũ ACK; chỉ bảo đảm có bản sao để cấp bù. Chặn ACK cần Mức 3 (bản "sàn rollback"), chưa làm.
- Bảo trì chặn đường API người chơi; chưa chứng minh nó dừng publisher của Durable Object (xem đầu tài liệu). Mức ổn định ở bước 5 là kiểm chứng thực nghiệm, không phải chứng minh.
- Bảng `room_reward_conflicts` do migration `0029_room_reward_conflicts.sql` tạo, phải áp trước khi deploy bản có Mức 1 (bước 3c của `tools/deploy/prod-candidate-5.sh`).

## 4. Xử lý từng id bằng công cụ đối soát (`tools/ops/room-reward-reconcile.mjs`)

Luôn bắt đầu bằng dry-run: `node tools/ops/room-reward-reconcile.mjs --config <CONFIG> --db <DB> --remote --evidence logs/t09-rollback/<stamp>/evidence.jsonl`. Công cụ đọc bằng `--command` (không `--file`), không ghi D1. Lớp của từng id:

- `a-unpin` / `a-unpin-resume`: receipt **và** vị trí khớp grant đã ghim. Gỡ ghim: `--apply --id <id> --audit <file.jsonl>` (từng hàng). Kết quả `applied` / `noop-guard` / `partial` lấy từ `meta.changes`; `partial` in lệnh dọn (chạy lại cùng lệnh để hoàn tất; trạng thái dở dang vẫn an toàn vì quarantine còn chặn claim).
- `c-claimed`: receipt đã `claimed=1`; không bao giờ thu hồi.
- `position-mismatch`: hàng `room_reward_positions` lệch grant; sửa payload là không đủ; không gỡ ghim; xử lý thủ công như `b-verify-manual`.
- `b-verify-manual` (**kể cả ca B7**): receipt hiện có KHÁC grant đã lưu. Công cụ không gỡ ghim và không đề xuất cấp bù mặc định.

### Ca B7 — quy trình thủ công

Ca thật: receipt tốt A đã được publish; outbox sau đó bị ghi đè thành grant B cùng id; publisher ghim receipt A (claimed=2) và lưu B vào quarantine + sổ. Cấp bù B hay gỡ ghim A đều có thể sai. Với mỗi id `b-verify-manual`:

1. Lấy bằng chứng: `evidence.jsonl` (`receiptNow` = receipt A hiện có, `grantStored` = grant B, `evidence.diff` = các trường lệch, `versions` = mọi phiên bản grant trong sổ cho id này) và các dump Q3/Q4/Q5.
2. Xác định bản nào là ý định đúng: đối chiếu với nhật ký người chơi/hành động (`nhat_ky`), thời điểm `first_seen` của từng phiên bản trong sổ, và số EXP/vật phẩm người chơi đã nhận. Ghi kết luận kèm người xác minh vào `GATE.md`.
3. Nếu A đúng (B là bản ghi đè): **không cấp bù B**. Receipt A vẫn đang `claimed=2`; để người chơi nhận A phải gỡ ghim A bằng thao tác thủ công có hai người duyệt (SQL cụ thể do chủ dự án soạn từ bằng chứng; công cụ không làm thay) hoặc cấp A thủ công.
4. Nếu B đúng và A sai: cấp bù B thủ công từ `grantStored`, giữ A claimed=2.
5. Mọi quyết định + SQL đã chạy ghi vào `GATE.md`; sau khi xử lý, đặt `resolved=1` cho đúng hàng `(id, grant_hash)` đã xử lý.
