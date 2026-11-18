# Báo cáo UI V5 + đề xuất phát hành

## 1. Trạng thái

- Nhánh `feat/ui-v5`, commit cuối `32ca021` (sau đó có thêm fix/tour chưa commit).
- Review: reviewer-strong APPROVE A5; reviewer routine APPROVE cuối (`50e7a79`).
- Test: `node tools/chay-tat-ca-test.mjs` → **111 đạt / 4 trượt nền / 52 bỏ qua**.
- Metrics runtime 3 view sạch: `minFont 12`, `serifSmall 0`, `overlap []`, `offscreen []`; boxes task/boss không giao.

## 2. Vòng chụp tính năng (staging, V5 mặc định)

Ảnh trong `docs/qa/ui-v5/tour/`:
- PC 1366×900: `pc-hud`, `pc-status`, `pc-items`, `pc-skills`, `pc-task`, `pc-options`.
- Mobile 390×844: `mb-hud`, `mb-chat`, `mb-map`, `mb-giangho`, `mb-task`, `mb-settings`.
- Landscape 1000×500: `landscape-hud`.
- Bổ sung từ runtime trước đó: giao dịch list-view (`runtime/staging-trade-390-*`), Tống Kim + kết quả (`runtime/staging-tongkim-*`), kết quả boss (`runtime/staging-btgkq-1280.png`), entry (`e02-login-1366/390`).

## 3. Vấn đề phát hiện khi mở game thật

1. **Blocker mới — `finalqa_20261114` không vào được game**: màn chờ báo `Lỗi: Cannot read properties of null (reading 'NaN')`; HUD không dựng. Lỗi phụ thuộc dữ liệu nhân vật (N14 vẫn vào được nhưng đang trọng thương). Chưa có stack vì app bắt lỗi chỉ hiện message.
2. **Nhân vật N14 đang trọng thương**, nút “Về thành dưỡng sức” không hồi sinh trong phiên headless; ảnh tour có hộp thoại trọng thương.
3. Map 37/53/380/225 chỉ có trên staging; deploy thường sẽ xoá (đã có script `tools/deploy/ui-v5-staging.sh`).

## 4. Đề xuất phát hành

**Không merge production ngay.** Đề xuất:
1. Merge `feat/ui-v5` vào nhánh tích hợp/staging (squash) để giữ tiến độ; production giữ V4.
2. Fix blocker #1 (load NaN) + #2 (revive) trên nhánh `fix/ui-v5-load-revive`, thêm test/ảnh.
3. Chạy lại tour sạch (nhân vật sống) + matrix, reviewer routine duyệt.
4. Khi ổn: release production, V5 mặc định; rollback `?ui=v4` / `localStorage.vl_uiV5=0`.

Điều kiện release tối thiểu:
- [ ] finalqa/N14 vào game không lỗi, HUD + cửa sổ mở được.
- [ ] Tour 13 ảnh không còn hộp thoại trọng thương/NaN.
- [ ] 4 test nền có `KNOWN_FAIL` trong CI hoặc fix môi trường.
- [ ] Map QA rebuild bằng script nếu cần kiểm cảnh.
