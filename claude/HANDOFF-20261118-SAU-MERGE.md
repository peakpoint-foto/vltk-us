# HANDOFF — 18/11/2026 (sau khi merge toàn bộ đợt GO)

Kết thúc phiên: vá 16 hạng mục R1–R12/B5/T022/GO-C1/B1/B2/D-c, merge toàn bộ 17 PR vào `main`, chạy gate trên `main`.

## 1. Trạng thái phát hành

| Môi trường | Version / SHA | Nguồn |
|---|---|---|
| `main` | **`c2448e2`** | 17 PR squash-merge (#16–#31, #38) |
| Production | `89735df8-ed41-4a22-a01a-8d1d6a1ae5eb` (**chưa đổi**) | `main` @ `ec7635a` (PR #14) |
| Staging | `6bbaef32-8b39-44ad-9f98-412832883f5e` (**chưa đổi**) | `main` @ `ec7635a` + payload media |
| Rollback prod | `7f56696a-c8be-48cf-8407-2fd6cc023ead` | deployment trước đó |
| Rollback xa hơn | `c8315bf4` | **không** rollback về `ac140d57` |

- Prod vẫn 27/27 công tắc đúng trạng thái OFF; UI V5 trên prod **chưa bật** (bản đang chạy là `ec7635a`, trước D-c).
- Gate trên `main` @ `c2448e2`: **265 đạt / 0 trượt / 2 bỏ qua** (`phong`, `smoke`), exit 0. Log phiên: `/tmp/suite-main-c2448e2.log`; cách chạy lại bên dưới.
- `src/game/main.js`: 0 U+FFFD; `apDungUiV5` mặc định bật; `?ui=v4` và `sv.uiV5=false` tắt được.

## 2. Đã ship trong đợt này

| Nhóm | Nội dung | PR |
|---|---|---|
| R1 | Tống Kim: `ketTran/huyTran/ket` chỉ admin; điểm từ `tk_tran`; đóng trận có điều kiện; biên nhận `tk_thuong` theo uid/slot, khoá `tk:<tran>:<uid>:<slot>`; quyết toán chung HTTP/DO (`tong-kim-chot.js`); hàng chờ nhận khi túi đầy | #16 |
| R2 | `/api/nhip` chỉ nhận kind đặc biệt khi máy chủ biết: bản quái riêng, Sát thủ đúng bãi + cấp nhiệm vụ, kind 4 trong ải; bãi công khai/thuyền/quái chung ép 0 | #17 |
| R3 | Chợ + giao dịch tay + vứt đất + tin chợ cũ dùng chung `duocChuyenNhuong` | #18 |
| R4 | Thưởng boss thế giới theo uid:slot, cấp lấy từ server | #19 |
| R5 | Realm: chỉ hồi sinh ở bãi thành, chặn giả zone/đổi bãi khi chết | #20 |
| R7 | Script deploy chỉ dọn `deploy-src`, giữ `d1-before.sql`, `DRY=1` không xoá, log + kho ngoài | #21 |
| R8 | Portal suite (125 test) vào CI + gate; sửa test HUD base | #23 |
| R9 | `datCongTac` CAS, khoá hỏng từ chối ghi | #22 |
| R10–R12 | Xoá `wrangler.phase-deploy.toml`, `main.js.damaged`; thêm `AGENTS/CONTEXT/TASKS`; chép kế hoạch + báo cáo | #25 |
| B5 | Bảng boss thế giới chặn NaN/undefined | #24 |
| T022 | 0 U+FFFD trong `main.js` (bỏ/cắt comment hỏng, code đối chiếu 9.636/9.636 dòng) | #27 |
| R6 | Baseline D1 86 bảng/43 index/12 trigger + test D1 trống → migrate → smoke + script đối chiếu prod | #26 |
| GO-C1 | Tống Kim: đánh NPC đúng phe/tầm theo vị trí D1 (`dungBaiWS`) | #29 |
| C | Kiểm tham chiếu JSON + biên bản rà C | #30 |
| B2 | `sv.uiV5` từ xa, `tools/deploy/tat-nhanh.sh`, `tools/deploy/canary.mjs` | #28 |
| D-c | Merge `main` vào UI V5, **V5 mặc định bật**, `?ui=v4`, công tắc từ xa, `tools/ui-v5-matrix.mjs` | #31 |

Chi tiết từng mục + verdict reviewer: `claude/GO-TIEN-DO-20261118.md`.

## 3. Gate / kiểm thử

```bash
cd "/Volumes/JXSERVER FULL/ALL JX/vltk-us-go"   # hoặc worktree bất kỳ có ../server clone/server1
git fetch origin main && git checkout --detach origin/main
node tools/chay-tat-ca-test.mjs
# Tổng: 265 đạt, 0 trượt, 2 bỏ qua
```
- Portal riêng: `node --import ./backend/test/register.mjs --test portal/test/*.test.mjs` (125/125).
- CI GitHub: mỗi PR đã chạy `test` xanh (41 file test mới đều đăng ký BO); `main` không có job push (workflow chỉ `pull_request` + `workflow_dispatch`).
- Release gate phải ghi đúng số đo trên SHA deploy (hiện 265/0/2); nếu máy không có dữ liệu PC chỉ được gọi “CI core 217”.

## 4. Cổng cứng còn lại (chưa làm — việc của chủ dự án)

1. **Đối soát D1 prod (R1/R2):**
   Script nằm trong `review-scratch/` — thư mục **untracked/local** (không nằm trong git, cố ý: không commit kết quả prod). Nếu máy khác không có, tạo lại theo mẫu trong `review-scratch/doi-soat-prod-20261118.md` hoặc chép thư mục từ máy này.
   ```bash
   bash review-scratch/doi-soat-prod-20261118.sh > review-scratch/doi-soat-prod-20261118.json
   ```
   Kết luận + script thu hồi (chưa chạy) ghi vào `review-scratch/doi-soat-prod-20261118.md`.
   Đối chiếu baseline: `node tools/migrations/so-khop-baseline.mjs <file-export>`.
2. **Staging cùng SHA `c2448e2` + payload media + smoke**, giữ allowlist `backend/wrangler.staging.toml`.
3. **Deploy production một đợt:**
   ```bash
   # ghi $HOME/vltk-release-gate.txt với SHA=c2448e2 và 265/0/2 trước
   RELEASE_GATE_SHA=c2448e2 bash tools/deploy/prod-candidate-5.sh
   ```
4. **Canary 24h → bật 16 công tắc → canary thêm 24h:**
   ```bash
   node tools/deploy/canary.mjs --auto --baseline-login=<n>
   ```
   Ngưỡng: 5xx > 1% request `/api/*`, `/play/` khác 200, đăng nhập lỗi > 3× nền 24h. Vượt ngưỡng: `CONFIRM=tat-nhanh bash tools/deploy/tat-nhanh.sh` rồi rollback.
5. **UI V5 trước khi mở cho người chơi:**
   ```bash
   npm i -D playwright && npx playwright install chromium
   node tools/ui-v5-matrix.mjs --url=https://vltk-web-staging.khoa-vnd92.workers.dev/play/ --cookie="phien=..."
   ```
   Giữ `ui_v5=false` sẵn sàng để tắt từ xa.

## 5. Nợ đã ghi nhận (chưa chặn merge, chặn gọi GO 100%)

1. **GO-C2**: thưởng boss thế giới mới là thông báo; chưa cộng EXP bền/idempotent, DO restart có thể mất hàng chờ.
2. **GO-C3**: hai đường Thần Hành Phù cùng tồn tại — `backend/src/api/than-hanh.js` + `backend/src/tui-phu.js` (menu “đặt điểm hồi sinh”, client `main.js` gọi `Net.thanHanh`) và `backend/src/than-hanh.js` + `api/travel.js` của main (đi lại). Chưa thống nhất.
3. **A2**: kill bãi thuyền/Sát thủ vẫn miễn bằng chứng sát thương ở kill đầu (ngân sách sát thương vẫn áp dụng).
4. **C**: chưa rà hết DO `phong/*` ngoài Tống Kim, mô phỏng thưởng `uy-thac`, xác minh shim rollback với hàng `qc v2` (cần wrangler xem version cũ).
5. **UI V5**: chưa QA máy thật; ma trận trình duyệt chưa chạy.

## 6. PR mở không thuộc đợt GO

`#32`–`#37` (cổng asset/thẩm mỹ G1–G10) đang mở, `CLEAN` nhưng **chưa có review decision** — không merge trong phiên này. Worktree `../vltk-us` đang ở nhánh `fix/g11-clamp-name` với 4 file sửa tay (công việc khác, không đụng).

## 7. Worktree / git

> Bảng chụp lúc ~13:45Z 18/11, ngay sau khi merge xong. Các phiên khác có thể đã đổi nhánh — kiểm `git -C <path> branch --show-current` trước khi dùng.

| Đường dẫn | HEAD | Ghi chú |
|---|---|---|
| `../vltk-us-go` | `chore/luoi-an-toan` (đã merge) | worktree chiến dịch, sạch |
| `../vltk-us-go2` | detached `origin/main` = `c2448e2` | sạch |
| `../vltk-us-go3` | `feat/ui-v5-main` @ `d60195c` (đã merge) | sạch |
| `../vltk-us` | `fix/g11-clamp-name` | công việc UI khác, 4 file sửa |
| `../vltk-us-c4` | `main` @ `ab38e07` | bản cũ, không dùng để deploy prod |

- Không xoá nhánh nào; tag lưu trữ: `archive/{feat-economy-port-20261118,integrate-portal-c5-20261118,feat-prod-readiness-20261118,fix-prod-live-parity-20261118,hotfix-prod-do-shim-20261118}`.
- Remote: `https://github.com/peakpoint-foto/vltk-us.git`.

## 8. Lưu ý vận hành

- `backend/wrangler.toml` production **không đổi** trong đợt này (không thêm `[triggers]`; retention vẫn tắt).
- Deploy prod dùng `git archive HEAD` + payload/overlay pinned; không dùng `../vltk-us-c4` (đã sync media staging).
- Nếu rollback sau khi D1 đã có hàng `qc v2`, cần version có shim DO (`hotfix/prod-do-shim-20261118`).
