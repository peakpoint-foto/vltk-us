# LỆNH DEPLOY PRODUCTION — bản chuẩn bị 28/11/2026

Bổ sung cho `claude/PROD-DEPLOY-CHECKLIST-20261127.md` và `claude/PROD-DEPLOY-RUNBOOK.md` (không thay). **Chưa deploy, chưa chạy lệnh nào dưới đây.** Chủ dự án chỉ cần: chốt cửa sổ, tạo khóa/bằng chứng release gate, gõ `DEPLOY`.

## 1. SHA cần điền (chưa điền được)

`<ĐIỀN SHA CUỐI>` trong `claude/todo-chay-mot-mach-20261126.md` mục 4 (file nằm trong Project `vltk.us`, không có trong repo) chỉ biết sau khi chủ dự án merge các PR dưới. Không đoán SHA: lấy tại lúc chạy bằng `SHA=$(git rev-parse origin/main)` (bước 2). **Cập nhật 28/11:** nếu không có file Project, bỏ qua bước điền file — SHA lấy tại lúc chạy là đủ.

| PR | Nội dung | Trạng thái 28/11 |
|---|---|---|
| [#135](https://github.com/peakpoint-foto/vltk-us/pull/135) | Chợ Trời mua trả 500 (`CAST(? AS INTEGER)`), thay #106 | **Đã merge** `608a643` |
| [#136](https://github.com/peakpoint-foto/vltk-us/pull/136) | Hardening công cụ đối soát T09-B13 | **Đã merge** `1aa04f4` (review độc lập 28/11; verify gate không chạy được — xem mục 3) |
| [#142](https://github.com/peakpoint-foto/vltk-us/pull/142) | Nền repo: realpath, CI main, T3 ops, 5 điểm hardening T09-B17 | **Đã merge** (lấy SHA mới sau merge) |
| PR A-F18 (nếu có) | Tách `main.js` | **KHÔNG** merge trước deploy T09 |

Sau khi merge xong: ghi SHA `main` thật vào `claude/prod-deploy-<ngày>.md` và vào mục 4 của todo (chủ dự án hoặc phiên sau).

## 2. Lệnh theo thứ tự (máy Windows của chủ dự án, Git Bash, cạnh `../server clone/server1`)

```bash
cd /e/vltk-us            # đường dẫn checkout thật; điều chỉnh
git fetch origin main && git checkout main && git reset --hard origin/main   # chỉ khi cây sạch
SHA=$(git rev-parse HEAD); echo "$SHA"
export BAO_CAO="E:/ALL JX/NEWEST/BAO CAO"
node tools/chay-tat-ca-test.mjs </dev/null      # kỳ vọng: 0 trượt, core >= MIN_PASS, 2 bỏ qua (phong, smoke)
node tools/harness-gate.mjs check </dev/null
```

Chặn cứng còn lại (chỉ chủ dự án làm được):

```bash
# a) khóa HMAC release gate: $HOME/.vltk-release-gate.key (file thường, mode 600)
node tools/deploy/ghi-bang-chung-release.mjs --out "$HOME/vltk-release-gate.json"
# b) backup D1 độc lập + sha256
npx --yes wrangler@4.162.0 d1 export vltk-web --remote --config backend/wrangler.toml --output "$HOME/d1-pre-0029.sql"
sha256sum "$HOME/d1-pre-0029.sql"
# c) xem migration còn thiếu (kỳ vọng chỉ 0029)
npx --yes wrangler@4.162.0 d1 migrations list vltk-web --remote --config backend/wrangler.toml
```

Áp migration `0029` có kiểm soát theo checklist mục E.3 (một câu `CREATE TABLE IF NOT EXISTS`, KHÔNG `migrations apply` mù). Rồi:

```bash
DRY=1 RELEASE_GATE_SHA="$SHA" P0_SHA="$SHA" bash tools/deploy/prod-candidate-5.sh
```

Đọc log dry-run (source SHA, release gate, asset >= 22993, 5 icon, `SESSION_KEY`, `d1-pending.txt` rỗng, `rollback-target.txt`). Thu Q1–Q5 trước deploy theo `T09-ROLLBACK-GATE-20261126.md` mục 1. Bước duy nhất của người quyết định:

```bash
RELEASE_GATE_SHA="$SHA" P0_SHA="$SHA" bash tools/deploy/prod-candidate-5.sh   # nhập y rồi DEPLOY
```

## 3. Rà soát checklist 27/11: mục đã cũ

- Mục A: `main` ghi `5d74288`; hiện là `1aa04f4` (#136), và sẽ đổi sau #142. Đừng dựa vào SHA trong checklist, dùng `SHA` ở bước 2.
- Mục J ghi HEAD `59bb756`: cũ, bỏ qua.
- Test kỳ vọng: sau #135 core 298 đạt (cục bộ cần 35 test PC cạnh `../server clone/server1` mới ra tổng 332+1). **28/11:** trên macOS, suite 298 đạt/0 trượt/37 bỏ qua sau khi sửa realpath guard (#142); CI Linux xanh trên #141/#142.
- `harness-gate verify` #114/#115: vẫn không approve; #136 đã merge `1aa04f4`. **28/11:** verify vẫn không chạy được (`omp models` không có credential, hai model `code=1`); review độc lập 2 verifier (1 approve + 1 changes nhẹ, 5 điểm đã sửa ở T09-B17/#142). Không chặn deploy theo quyết định 27/11.
- Công cụ đối soát `tools/ops/room-reward-reconcile.mjs` từ #142 trả **mã 3** khi **đã gửi lệnh ghi D1** (kể cả `paid-cleanup`/`applied-ledger-pending`, không chỉ `applied`) mà ghi audit thất bại (trước là 0): coi như **đã ghi**, đọc lại trạng thái rồi ghi tay dòng audit; không chạy lại mù.
- Nit F(1)–(4) chưa xử lý (không ảnh hưởng đường phục vụ): (1) chữ không dấu ở `tat-nhanh.sh` ~dòng 53; (3) `SAFE_ARG` từ chối đường dẫn có dấu; (4) `test-registry` `runtime.length == 43` đã xác nhận qua suite hiện tại là đạt (`test-registry: PASS`). Nit (2) `[wrangler:info]` đầu JSON vẫn mở.
- Ổ `C:` ~9,1 GB trống lúc 27/11 sát ngưỡng 6 GB: kiểm lại ngay trước deploy, dọn `vltk-deploy-prod-*`.
- Production `REALM_ID` cho weekly: chủ dự án chưa quyết; **không bật weekly** trên production nếu chưa quyết.

## 4. Chưa chứng minh

- Chưa chạy `DRY=1 prod-candidate-5.sh` (thiếu khóa release gate; 25 000 file ~6 GB).
- Claim CAS race thật và rollback `changes()` trên D1 thật: chỉ có SQLite + một lần QA staging (T09-B15).
- Fix #135 chưa xác nhận trên D1 thật.
