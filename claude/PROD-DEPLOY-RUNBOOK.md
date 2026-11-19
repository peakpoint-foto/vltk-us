# PROD DEPLOY RUNBOOK — vltk-web (18/11/2026)

## Trước khi chạy

- P0 đã merge vào `origin/main`; `git rev-parse HEAD` = `git rev-parse origin/main`.
- Chủ dự án có mặt; `wrangler login` đúng account; 2FA sẵn.
- Payload `BAO CAO/tai-san-lon/payload-static-20461b7/assets` + overlay `overlay-media-80-100-162/assets`.
- Đĩa trống ≥6 GB; đã dọn `~/vltk-deploy-prod-*` cũ (giữ 2 bản gần nhất).
- Đã đọc `claude/prod-parity-20261118.md`; `SESSION_KEY` prod có; admin prod có.
- Bảng 27 công tắc ngày 1 đã được chủ dự án ký.

## Cửa sổ

21/11/2026, 02:00–05:00 giờ VN. Không bảo trì toàn game.
**Đóng băng thao tác công tắc** từ lúc preset đến khi verify xong; không bật/tắt qua tab Công tắc trong cửa sổ này.

## Các bước

0. Trên máy có `../server clone/server1` và `../Client_VLTK`, sau khi P0 đã merge:
   ```bash
   SHA=$(git rev-parse HEAD)
   node tools/deploy/ghi-bang-chung-release.mjs --out "$HOME/vltk-release-gate.json"
   ```
   - Generator chạy test trong snapshot `git archive <SHA>`, kiểm lại HEAD/tracked-clean, tự kiểm schema/SHA/registry/skip rồi ghi file tạm và đổi tên.
   - Khóa HMAC nằm ở `$HOME/.vltk-release-gate.key` (regular file, thuộc user hiện tại, mode 600, không symlink; không commit); `RELEASE_GATE_KEY` đổi đường dẫn. Manifest không có proof hợp lệ sẽ bị cổng từ chối.
   - Không dùng `~/vltk-release-gate.txt` cũ; marker `252/0/2` bị từ chối. Nếu generator lỗi, sửa môi trường rồi chạy lại; không tự viết manifest.
1. `DRY=1 RELEASE_GATE_SHA="$SHA" P0_SHA="$SHA" bash tools/deploy/prod-candidate-5.sh`
   - Kiểm log: source SHA, release gate, asset ≥22.993, 5 icon mẫu, `SESSION_KEY`, dry-run sạch, `rollback-target.txt`.
2. Review `deployments-before.json` + `rollback-target.txt`.
3. `RELEASE_GATE_SHA="$SHA" P0_SHA="$SHA" bash tools/deploy/prod-candidate-5.sh`, nhập `y` rồi `DEPLOY`.
4. Script tự chạy preset công tắc **trước deploy**, ghi snapshot `cong-tac-before.json`, verify read-back, rồi mới deploy.
   - Preset có thể tắt tính năng trên Worker cũ vài phút. Nếu deploy lỗi, script **giữ nguyên OFF**, không tự restore; chủ dự án kiểm `deployments-after-failed.txt` rồi quyết định.
   - Snapshot chỉ dùng để tham chiếu/restore tay khi đã xác nhận Worker cũ đang phục vụ.
   - Kiểm log `cong-tac.txt`.
5. Edge checks trong script là **assert**: sai bất kỳ mục nào → exit khác 0, phải rollback/contain.
6. Ghi `claude/prod-deploy-20261121.md`: version id, SHA, giờ, người chạy, kết quả từng check.
7. Bắt đầu quan sát 24h (`wrangler tail` 2h đầu, kiểm 6h/24h).

## Abort / rollback

Rollback trong **30 phút** nếu:
- `POST /api/nv/0` anon trả 503; login thật 5xx.
- `PUT /api/nv/*` hoặc `POST /api/nhip` của QA trả 5xx hai lần liên tiếp.
- `/ws` không phải 426/401.
- `/claude/ma-hoa-main-20261117.txt` trả 200.
- users/characters **giảm** hoặc dữ liệu hỏng (không dùng mốc cứng 8/4).

Lệnh (dùng đúng `$OUT` của lần deploy, không dùng glob):

```bash
OUT="$HOME/vltk-deploy-prod-YYYYMMDD-HHMMSS"   # thay bằng thư mục thật trong log
cat "$OUT/rollback-target.txt"
cd "$OUT/deploy-src/backend"
npx --yes wrangler@4.162.0 rollback "$(cat "$OUT/rollback-target.txt")" --config wrangler.toml
```

`wrangler rollback` chỉ đổi code, **không hoàn tác** D1/DO writes. Sau khi rollback, kiểm users/characters và journal/receipts trước khi mở lại.

Sau 30 phút: **không rollback mù**; chạy `bash tools/deploy/prod-contain.sh` (tắt 16 khoá gồm `uy-thac`), rồi hotfix từ `origin/main`. Chỉ đóng game khi có dấu hiệu mất dữ liệu.

## Sau deploy

- 24h ổn → chủ dự án bật `uy-thac` qua tab Công tắc; reviewer-strong duyệt.
- Bật 16 khoá kinh tế dần, mỗi lần một khoá, cách ≥30 phút, ghi log.
- QA A–G đầy đủ; T010 UI máy thật; gỡ `audit_ui_161111` sau QA.
- Weekly/supporter 503 là known issue (0014–0019 chưa áp).

## Bằng chứng

`deploy.log`, `d1-before.sha256`, `rollback-target.txt`, `deployments-before/after`, `dryrun.txt`, `cong-tac.txt`, `claude/prod-deploy-20261121.md`.
