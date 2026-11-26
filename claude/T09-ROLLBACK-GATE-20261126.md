# T09 — Cổng rollback bằng SQL chỉ đọc (Mức 0), 26/11/2026

Áp dụng cho **mọi** rollback production về bản trước PR #104 (publisher cũ, ví dụ `56199fdc`) sau khi bản có T09 đã chạy ở production. Thiết kế: `claude/DESIGN-t09-rollback-20261126.md`. Chỉ `SELECT`/export, không ghi D1. Không bỏ bước nào.

Vì sao: publisher cũ ACK (xóa khỏi outbox Durable Object) grant mà publisher mới giữ lại. Nội dung grant chỉ còn trong D1: `room_reward_quarantine.payload` (grant đã ghim) và `room_reward_conflicts.grant` (mọi conflict từ Mức 1, nếu bản chạy đã có Mức 1). Rollback không có bản dump = mất nội dung vĩnh viễn.

## 1. Truy vấn cổng (chỉ đọc)

Lệnh mẫu (thay `<DB>`, `<CONFIG>`; production là `vltk-web` + `backend/wrangler.toml`, staging dùng DB/config staging; luôn nêu `--remote` và `--config` rõ ràng):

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

**Q4 — receipt tương ứng của mọi hàng quarantine `receipt-mismatch` và mọi receipt `claimed=2`**

```sql
SELECT r.id, r.user_id, r.slot, r.character_id, r.zone, r.exp, r.claimed, r.payload
FROM room_rewards r
WHERE r.claimed = 2
   OR r.id IN (SELECT id FROM room_reward_quarantine WHERE reason = 'receipt-mismatch')
ORDER BY r.id;
```

**Q5 — sổ conflict (chỉ khi bảng đã có; Mức 1 đã deploy)**

```sql
SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'room_reward_conflicts';
SELECT reason, resolved, COUNT(*) AS n FROM room_reward_conflicts GROUP BY reason, resolved;
SELECT id, reason, grant, first_seen, last_seen, resolved FROM room_reward_conflicts ORDER BY id;
```

## 2. Checklist trước rollback

1. Chốt cửa sổ: dừng mọi deploy khác; ghi giờ UTC bắt đầu và phiên bản đang chạy (`wrangler versions view` hoặc `node tools/deploy/lay-version.mjs`) vào file `GATE.md` của bước 3.
2. Tạo thư mục evidence **ngoài thư mục được Wrangler phục vụ và không commit**: `logs/t09-rollback/<UTC yyyymmdd-hhmm>/` (đã `.gitignore`, `.assetsignore` loại). Dump chứa dữ liệu người chơi: không dán vào chat/PR.
3. Chạy Q1–Q5 và lưu **mỗi truy vấn một file JSON thô** (đầu ra `--json` nguyên văn): `q1-quarantine-reasons.json`, `q2-claimed2.json`, `q3-quarantine-dump.json`, `q4-receipts.json`, `q5-conflicts.json` (Q5 ghi "không có bảng" nếu chưa có). Thêm `d1 export` đầy đủ nếu chủ dự án yêu cầu: `npx --yes wrangler@4.162.0 d1 export <DB> --remote --config <CONFIG> --output logs/t09-rollback/<stamp>/d1-full.sql`.
4. Ghi `sha256` của từng file vào `GATE.md` (`sha256sum *`) và chép cả thư mục sang nơi lưu ngoài repo (chủ dự án chỉ định); không xóa bản gốc.
5. Đọc kết quả:
   - Q1 không có `receipt-mismatch`, Q2 = 0, Q5 không có hàng `resolved=0` → cổng **xanh**: rollback được, vẫn giữ dump.
   - Có `receipt-mismatch`, hoặc `claimed=2`, hoặc hàng conflict `resolved=0` → cổng **đỏ**: grant ghim/conflict sẽ bị publisher cũ ACK. Chỉ rollback khi chủ dự án chấp nhận bằng văn bản, sau khi dump đủ ở bước 3; xử lý từng id bằng `tools/ops/room-reward-reconcile.mjs` (dry-run trước; `--apply --id <id> --audit <file>` từng hàng, hai người duyệt ở production) hoặc cấp bù thủ công từ dump.
   - Lưu ý: `reason` khác `receipt-mismatch` (`payload-corrupt`, `receipt-value-invalid`, `owner-not-found`, ...) cũng là bằng chứng cần dump; chúng không bị gỡ bằng công cụ.
6. Ngay trước khi chạy lệnh rollback chạy lại Q1+Q2 một lần nữa và so với bước 3. Số khác → quay lại bước 3 (dump mới), vì publisher mới vẫn có thể ghim thêm trong lúc chờ.
7. Rollback xong: chạy lại Q1–Q3 lên cùng thư mục (`after-*.json`), so với bản trước. Quarantine không được giảm (publisher cũ không xóa quarantine); receipt `claimed=2` vẫn chặn claim. Ghi kết quả vào `TASKS.md` mục T09.

## 3. Giới hạn của cổng này

- Giữ được grant **đã ghim** (quarantine) và, từ Mức 1, grant đã báo conflict (sổ). **Không** giữ được grant conflict chưa kịp ghi sổ hay chưa kịp publish: chúng chỉ ở outbox Durable Object (và log `room-reward-conflict-pending`, chỉ có id).
- Cổng không ngăn publisher cũ ACK; chỉ bảo đảm có bản sao để cấp bù. Chặn ACK cần Mức 3 (bản "sàn rollback"), chưa làm.
- Bảng `room_reward_conflicts` do migration `0029_room_reward_conflicts.sql` tạo, phải áp trước khi deploy bản có Mức 1 (bước 3c của `tools/deploy/prod-candidate-5.sh`).
