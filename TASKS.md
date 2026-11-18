# TASKS — chiến dịch GO 18/11/2026

Nhật ký tiến độ đầy đủ: `claude/GO-TIEN-DO-20261118.md`.
Kế hoạch: `claude/ke-hoach-go-20261118.md` (A9 chép vào repo).
Báo cáo review: `claude/bao-cao-review-code-20261118.md`.

## Nhóm A — vá lỗi đã xác nhận

| ID | Việc | Nhánh | Trạng thái |
|---|---|---|---|
| GO-A1 | R1 Tống Kim: quyền kết trận, điểm từ `tk_tran`, thưởng một lần theo uid/slot, hàng chờ nhận | `fix/r1-tongkim-ket-tran` | PR #16 — sửa theo review, chờ APPROVE |
| GO-A2 | R2 `/api/nhip` chỉ nhận loại quái máy chủ biết | `fix/r2-nhip-loai-quai` | PR #17 — chờ review |
| GO-A3 | R3 chợ chặn món cấm chuyển nhượng (`het`/`kbh`) | `fix/r3-cho-mon-cam` | chưa bắt đầu |
| GO-A4 | R4 thưởng boss thế giới theo uid+slot (cherry-pick `4e570f6`) | `fix/r4-boss-thuong-uid` | chưa bắt đầu |
| GO-A5 | R5 realm: hết `REALM_ID` không hồi sinh miễn phí ngoài bãi thành | `fix/r5-realm-hoi-sinh` | chưa bắt đầu |
| GO-A6 | R7 script deploy giữ `d1-before.sql` | `fix/r7-deploy-giu-backup` | chưa bắt đầu |
| GO-A7 | R8 portal suite vào CI/gate | `ci/r8-portal-suite` | chưa bắt đầu |
| GO-A8 | R9 `datCongTac` ghi có CAS | `fix/r9-cong-tac-cas` | chưa bắt đầu |
| GO-A9 | R10/R11/R12 dọn repo + tài liệu | `chore/r10-r11-r12-don-dep` | chưa bắt đầu |
| GO-A10 | B5 thanh boss thế giới chặn NaN | `fix/b5-boss-tg-guard` | chưa bắt đầu |
| GO-A11 | T022 mã hoá `main.js` | `fix/t022-ma-hoa` | chưa bắt đầu |

## Nhóm B

| ID | Việc | Nhánh |
|---|---|---|
| GO-B1 | R6 baseline lược đồ D1 + test D1 trống → migrate → smoke | `chore/r6-schema-baseline` |
| GO-B2 | Lưới an toàn: công tắc từ xa UI V5, `tat-nhanh.sh`, `canary.mjs` | `chore/luoi-an-toan` |

## Nhóm C (rà phần còn lại)

GO-C1 (mới): DO Tống Kim — đánh NPC Nguyên Soái không kiểm phe/tầm đánh/replay (`backend/src/phong/tongkim.js:217-283`), reviewer-strong yêu cầu, mức major.

## Nhóm D

| ID | Việc | Nhánh |
|---|---|---|
| GO-D-b | Tân Thủ Đan / Thần Hành Phù | `feat/tan-thu-dan-than-hanh-phu` |
| GO-D-c | UI V5 mặc định + matrix trình duyệt | `feat/ui-v5-main` |

## Nhóm E — lưu trữ nhánh (không xoá)

Tag `archive/<tên>-20261118` cho `feat/economy-port-20261118`, `integrate/portal-c5`, `feat/prod-readiness-20261118`, `fix/prod-live-parity-20261118`, `hotfix/prod-do-shim-20261118`.

## Nhóm F

GO-F: script đối soát D1 prod chỉ `SELECT` + báo cáo `review-scratch/doi-soat-prod-20261118.md`.
