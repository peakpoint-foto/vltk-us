# Chi tiết mảng 5 — Rơi đồ

Sinh bởi `tools/chuan-hoa/roi.mjs` ngày 2026-11-13. Nguồn chuẩn: `settings\maplist.ini` (`<bãi>_NormalDropRate`) + `settings\droprate\*.ini` + cột `Treasure` của `npcs.txt` (máy chủ PC). Web: `backend/src/drops.json` (máy chủ web, `api/nhip.js`) và `assets/data/roi-dac-biet.json`.

## 1. Phạm vi rơi đồ của web

- `api/nhip.js` chỉ tung các món **ms (Genre 6/Detail 1)** và **qk (Genre 4)** trong `drops.json` — mỗi món 1 lần/con. Từ bản chuẩn hoá, xác suất trong bảng = tỉ lệ *mỗi con* = 1−(1−RandRate/RandRange)^Treasure (trước đó: tỉ lệ một lượt, bỏ qua Treasure).
- **Tiền rơi từ quái**: CÓ (từ vòng 6) — `GH.roi` trong `gioihan.js`: mỗi lượt Treasure 4%, số lượng = cấp quái × 50 × ngẫu nhiên 0,5–1,5, cộng vào `hero.gold` ở `nhip.js`. Đây là **hệ số web chọn**, vì cách engine chia lượt giữa tiền và đồ nằm trong `jx_linux_y` (không có trong script); đo `so_nhip.vang` rồi chỉnh. **Trang bị (Genre 0)**: CÓ (từ vòng 6b) — tỉ lệ mỗi con lấy đúng bảng PC (`drops-tb.json`: 1-(1-tổng RandRate Genre 0/RandRange)^Treasure); món chọn theo `do-goc.json` cùng loại + tầng cấp gần cấp quái, dòng xanh gieo theo `dong-xanh.json` (luật 1,3,5 tiền tố / 2,4,6 hậu tố, trọng số theo loại món) — `backend/src/trangbi.js`. Ba hệ số engine không có: `GH.roi.trangBi` (lechCap, xanh, soDong).. Bản PC cũ dùng máy chủ `may-chu` (đã bỏ) trả `dat` (tiền/đồ trên đất) — client `main.js` vẫn còn nhánh vẽ `j.dat` nhưng Cloudflare không gửi.
- Bỏ qua số lượt `Treasure`: PC tung *Treasure* lượt/con, web 1 lần cho mỗi món.

## 2. Bảng món ms theo bãi × quái (so 100%: 491 cặp bãi–quái–món)

Khớp 491/491 (100.0%); PC có web thiếu 0; web có PC không 0; lệch tỉ lệ > 1%: 0; số lượt (Treasure) client ghi khác PC: 0.

Không có lệch.

## 3. Cơ cấu bảng rơi của PC theo bãi (tỉ lệ mỗi lượt = tổng RandRate/RandRange)

| Bãi | Tên | Tệp | RandRange | MoneyRate | Nhóm món (tỉ lệ mỗi lượt) |
|---|---|---|---|---|---|
| 2 | Hoa Sơn | npcdroprate10.ini | 330000 | 10 | trang bị (genre 0) 6.061%; vật phẩm ms (6/1) 41.970% |
| 3 | Kiếm Các Tây Bắc | npcdroprate20.ini | 1000000 | 10 | trang bị (genre 0) 2.000%; vật phẩm ms (6/1) 5.200% |
| 7 | Tần Lăng | npcdroprate20.ini | 1000000 | 10 | trang bị (genre 0) 2.000%; vật phẩm ms (6/1) 5.200% |
| 19 | Kiếm Các Tây Nam | npcdroprate20.ini | 1000000 | 10 | trang bị (genre 0) 2.000%; vật phẩm ms (6/1) 5.200% |
| 21 | Thanh Thành sơn | npcdroprate40.ini | 1000000 | 10 | trang bị (genre 0) 2.000%; vật phẩm ms (6/1) 5.200% |
| 41 | Phục Ngưu Sơn Tây | npcdroprate40.ini | 1000000 | 10 | trang bị (genre 0) 2.000%; vật phẩm ms (6/1) 5.200% |
| 42 | Thiên Tâm động | npcdroprate50.ini | 3000000 | 10 | trang bị (genre 0) 0.667%; vật phẩm ms (6/1) 5.100%; genre 4/417 0.500% |
| 43 | Kiếm Các Trung Nguyên | npcdroprate20.ini | 1000000 | 10 | trang bị (genre 0) 2.000%; vật phẩm ms (6/1) 5.200% |
| 56 | Hoành Sơn Phái | npcdroprate60.ini | 3000000 | 10 | trang bị (genre 0) 0.667%; vật phẩm ms (6/1) 5.100%; genre 4/417 0.500% |
| 68 | Thanh Loa đảo | npcdroprate60.ini | 3000000 | 10 | trang bị (genre 0) 0.667%; vật phẩm ms (6/1) 5.100%; genre 4/417 0.500% |
| 70 | Vũ Lăng sơn | npcdroprate20.ini | 1000000 | 10 | trang bị (genre 0) 2.000%; vật phẩm ms (6/1) 5.200% |
| 74 | Miêu Lĩnh | npcdroprate30.ini | 1000000 | 10 | trang bị (genre 0) 2.000%; vật phẩm ms (6/1) 5.200% |
| 75 | Khoả Lang động | npcdroprate90.ini | 3000000 | 4 | trang bị (genre 0) 0.667%; vật phẩm ms (6/1) 5.133%; genre 4/417 0.500% |
| 90 | Phục Ngưu Sơn Đông | npcdroprate30.ini | 1000000 | 10 | trang bị (genre 0) 2.000%; vật phẩm ms (6/1) 5.200% |
| 92 | Thục Cương sơn | npcdroprate30.ini | 1000000 | 10 | trang bị (genre 0) 2.000%; vật phẩm ms (6/1) 5.200% |
| 93 | Tiến Cúc động | npcdroprate90.ini | 3000000 | 4 | trang bị (genre 0) 0.667%; vật phẩm ms (6/1) 5.133%; genre 4/417 0.500% |
| 122 | Hoàng Hà Nguyên Đầu | npcdroprate40.ini | 1000000 | 10 | trang bị (genre 0) 2.000%; vật phẩm ms (6/1) 5.200% |
| 123 | Lão Hổ động | npcdroprate70.ini | 3000000 | 10 | trang bị (genre 0) 0.667%; vật phẩm ms (6/1) 5.100%; genre 4/417 0.500% |
| 140 | Dược Vương Cốc | npcdroprate10.ini | 330000 | 10 | trang bị (genre 0) 6.061%; vật phẩm ms (6/1) 41.970% |
| 145 | Tuyết Báo động tầng 1 | npcdroprate30.ini | 1000000 | 10 | trang bị (genre 0) 2.000%; vật phẩm ms (6/1) 5.200% |
| 167 | Điểm Thương sơn | npcdroprate40.ini | 1000000 | 10 | trang bị (genre 0) 2.000%; vật phẩm ms (6/1) 5.200% |
| 179 | La Tiêu sơn | npcdroprate20.ini | 1000000 | 10 | trang bị (genre 0) 2.000%; vật phẩm ms (6/1) 5.200% |
| 193 | Vũ Di sơn | npcdroprate30.ini | 1000000 | 10 | trang bị (genre 0) 2.000%; vật phẩm ms (6/1) 5.200% |
| 195 | Nhạn Đãng sơn | npcdroprate10.ini | 330000 | 10 | trang bị (genre 0) 6.061%; vật phẩm ms (6/1) 41.970% |
| 201 | Băng Hà động | npcdroprate80.ini | 3000000 | 10 | trang bị (genre 0) 0.667%; vật phẩm ms (6/1) 5.100%; genre 4/417 0.500% |
| 205 | Dương Trung động | npcdroprate80.ini | 3000000 | 10 | trang bị (genre 0) 0.667%; vật phẩm ms (6/1) 5.100%; genre 4/417 0.500% |
| 224 | Sa mạc địa biểu | npcdroprate80.ini | 3000000 | 10 | trang bị (genre 0) 0.667%; vật phẩm ms (6/1) 5.100%; genre 4/417 0.500% |
| 225 | Sa Mạc 1 | npcdroprate90.ini | 3000000 | 4 | trang bị (genre 0) 0.667%; vật phẩm ms (6/1) 5.133%; genre 4/417 0.500% |
| 226 | Sa Mạc 2 | npcdroprate90.ini | 3000000 | 4 | trang bị (genre 0) 0.667%; vật phẩm ms (6/1) 5.133%; genre 4/417 0.500% |
| 227 | Sa Mạc 3 | npcdroprate90.ini | 3000000 | 4 | trang bị (genre 0) 0.667%; vật phẩm ms (6/1) 5.133%; genre 4/417 0.500% |
| 319 | Lâm Du Quan | npcdroprate70.ini | 3000000 | 10 | trang bị (genre 0) 0.667%; vật phẩm ms (6/1) 5.100%; genre 4/417 0.500% |
| 320 | Chân núi Trường Bạch | npcdroprate80.ini | 3000000 | 10 | trang bị (genre 0) 0.667%; vật phẩm ms (6/1) 5.100%; genre 4/417 0.500% |
| 321 | Trường Bạch sơn Nam | npcdroprate90.ini | 3000000 | 4 | trang bị (genre 0) 0.667%; vật phẩm ms (6/1) 5.133%; genre 4/417 0.500% |
| 322 | Trường Bạch sơn Bắc | npcdroprate90.ini | 3000000 | 4 | trang bị (genre 0) 0.667%; vật phẩm ms (6/1) 5.133%; genre 4/417 0.500% |
| 336 | Phong Lăng độ | npcdroprate_fenglindunan.ini | 2000000 | 0 | trang bị (genre 0) 1.000%; vật phẩm ms (6/1) 0.750%; genre 4/489 0.100% |
| 337 | Bến thuyền 1 | npcdroprate_boatthief.ini | 1000000 | 0 | trang bị (genre 0) 2.000%; vật phẩm ms (6/1) 1.500%; genre 4/489 0.050%; genre 1/2 5.000% |
| 338 | Bến thuyền 2 | npcdroprate_boatthief.ini | 1000000 | 0 | trang bị (genre 0) 2.000%; vật phẩm ms (6/1) 1.500%; genre 4/489 0.050%; genre 1/2 5.000% |
| 339 | Bến thuyền 3 | npcdroprate_boatthief.ini | 1000000 | 0 | trang bị (genre 0) 2.000%; vật phẩm ms (6/1) 1.500%; genre 4/489 0.050%; genre 1/2 5.000% |
| 340 | Mạc Cao Quật | npcdroprate90.ini | 3000000 | 4 | trang bị (genre 0) 0.667%; vật phẩm ms (6/1) 5.133%; genre 4/417 0.500% |
| 341 | Mạc Bắc Thảo Nguyên | npcdroprate90_visondao.ini | 3000000 | 4 | trang bị (genre 0) 0.667%; vật phẩm ms (6/1) 6.653%; genre 4/417 0.400% |
| 342 | Vi sơn đảo | npcdroprate90_visondao.ini | 3000000 | 4 | trang bị (genre 0) 0.667%; vật phẩm ms (6/1) 6.653%; genre 4/417 0.400% |
| 3360 | Phong Lăng độ - bờ Bắc | npcdroprate_fenglindubei.ini | 1000000 | 0 | trang bị (genre 0) 4.000%; genre 4/238 0.000%; genre 4/239 0.000%; genre 4/240 0.000%; vật phẩm ms (6/1) 7.343%; genre 4/489 0.100%; genre 1/2 3.000% |

## 4. Mô phỏng 100.000 con mỗi mức cấp (bãi chính, quái đầu bảng)

PC: mỗi lượt bốc 1 số trong [0, RandRange) rồi dò bảng cộng dồn (theo cấu trúc tệp). **Chưa kiểm chứng**: cách engine chia lượt giữa tiền và đồ (`MoneyRate`, `MoneyScale`, `MagicRate`, cấp đồ `Min/MaxItemLevel(Scale)`) nằm trong mã `jx_linux_y` (`KNpc`/`KItemDropRate`), không có trong script — nên cột tiền PC chỉ ghi tham số, không ghi số.

| Bãi | Cấp | Quái | PC trang bị/con | Web trang bị/con | PC ms/con | Web ms/con | PC món khác/con | PC tiền | Web tiền |
|---|---|---|---|---|---|---|---|---|---|
| 140 Dược Vương Cốc | 1–10 | 31 ×1 lượt | 6.909% | 0 | 42.518% | 43.283% | 0.000% | MoneyRate=10 | 0 |
| 2 Hoa Sơn | 10–20 | 11 ×1 lượt | 6.912% | 0 | 42.536% | 43.281% | 0.000% | MoneyRate=10 | 0 |
| 3 Kiếm Các Tây Bắc | 20–30 | 5 ×1 lượt | 2.191% | 0 | 5.491% | 5.768% | 0.000% | MoneyRate=10 | 0 |
| 92 Thục Cương sơn | 30–40 | 17 ×1 lượt | 2.156% | 0 | 5.489% | 5.828% | 0.000% | MoneyRate=10 | 0 |
| 21 Thanh Thành sơn | 40–50 | 1 ×1 lượt | 2.198% | 0 | 5.510% | 5.779% | 0.000% | MoneyRate=10 | 0 |
| 42 Thiên Tâm động | 50–60 | 148 ×2 lượt | 1.297% | 0 | 11.459% | 11.347% | 1.033% | MoneyRate=10 | 0 |
| 56 Hoành Sơn Phái | 60–70 | 24 ×1 lượt | 0.651% | 0 | 5.721% | 6.265% | 0.521% | MoneyRate=10 | 0 |
| 319 Lâm Du Quan | 70–80 | 588 ×2 lượt | 1.298% | 0 | 11.479% | 11.352% | 1.032% | MoneyRate=10 | 0 |
| 320 Chân núi Trường Bạch | 80–90 | 590 ×2 lượt | 1.300% | 0 | 11.458% | 11.353% | 1.036% | MoneyRate=10 | 0 |
| 225 Sa Mạc 1 | 90–100 | 559 ×3 lượt | 1.952% | 0 | 17.267% | 16.607% | 1.455% | MoneyRate=4 | 0 |

## 5. Kết luận

- Món ms: dữ liệu web sinh từ bảng client, so với bảng máy chủ: xem mục 2.
- **P0 — thiếu hẳn trang bị và tiền rơi từ quái** ở bản Cloudflare. Cần quyết định của người dùng (thêm nhánh rơi tiền/trang bị vào `nhip.js` cần công thức engine hoặc chọn hệ số riêng cho web) — xem BAO-CAO mục "Quyết định cần chọn".
