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

1. **ĐÃ SỬA — `finalqa_20261114` không vào được game**: stack là `GameMap.nearestCell` đọc `grid[NaN]` khi map tạm QA không có lưới vật cản (`map.js`), gọi từ `revivePoints` khi vào thành. Thêm guard `if (!this.grid) return -1` → finalqa vào game bình thường, tour sạch.
2. **N14 vẫn đang trọng thương** (trạng thái tài khoản QA sau đánh boss); không ảnh hưởng code. Tour dùng `finalqa_20261114` (cấp 1, sống).
3. Map 37/53/380/225 chỉ có trên staging; deploy thường sẽ xoá (đã có `tools/deploy/ui-v5-staging.sh`).

## 4. Đề xuất phát hành

**Đồng ý merge — theo thứ tự an toàn:**
1. Squash merge `feat/ui-v5` vào nhánh tích hợp/staging; deploy staging (đã có V5 mặc định).
2. QA staging 24h: tour 13 ảnh sạch, matrix 3 view, giao dịch list-view, Tống Kim/boss.
3. Merge vào `main` + release production; V5 mặc định, rollback `?ui=v4` hoặc `localStorage.setItem("vl_uiV5","0")`.
4. Khi release: chạy `tools/deploy/ui-v5-staging.sh` nếu cần map QA; CI đặt `KNOWN_FAIL` cho 4 test nền.

Điều kiện release tối thiểu:
- [x] finalqa vào game không lỗi, HUD + cửa sổ mở được (đã xác nhận sau fix `nearestCell`).
- [x] Tour 13 ảnh sạch (finalqa cấp 1, không NaN/trọng thương).
- [ ] 4 test nền có `KNOWN_FAIL` trong CI hoặc fix môi trường.
- [ ] Map QA rebuild bằng script nếu cần kiểm cảnh.
