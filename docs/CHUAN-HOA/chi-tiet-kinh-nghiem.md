# Chi tiết mảng 3 — Kinh nghiệm và cấp

Sinh bởi `tools/chuan-hoa/kinh-nghiem.mjs` ngày 2026-11-11. Nguồn chuẩn: `settings\npc\player\level_exp.txt` (engine `jx_linux_y` nạp đúng tên tệp này; `level_exp_2006.txt` không được nạp), `PKPunish.txt`, `script\npclevelscript\*.lua`, `gamesetting.ini`.

## 1. Bảng EXP lên cấp (so 100%, 200 cấp)

| Web | Khớp | Lệch |
|---|---|---|
| `backend/src/exp-table.json` (máy chủ web tính cấp) | 200/200 (100.0%) | 0 |
| `assets/data/char.json` `exp` (client hiển thị thanh EXP) | 200/200 (100.0%) | 0 |

Không có cấp nào lệch.

## 2. Phạt khi chết (PKPunish.txt dòng PK 0 so `rules.js` `DEATH`)

| Mục | PC | Web |
|---|---|---|
| Mất EXP (‰ EXP cấp) | 10 | 10 |
| Trần mất EXP | 500000 | 500000 |
| Mất tiền mang theo (‰) | 50 | 50 |

## 3. EXP mỗi quái và số quái cần giết mỗi cấp

- PC: EXP của quái = `GetNpcKeyData(hệ, cấp, "Exp", ExpParam1..3)` trong LevelScript của dòng `npcs.txt` (chạy bằng trình Lua `tools/chuan-hoa/lua.mjs`), nhân `ExpRate=95` (giả định đơn vị % — `script\global\offlinelive.lua` chia `GetNpcExpRate()/100`). Số dưới đây là **trung vị** trên 339 mẫu quái web đang dùng (cột Kind=0), hệ Kim.
- Web: `nhip.js` **bỏ qua EXP của quái**, mỗi quái cùng cấp = 1/(150 + 12×cấp) thanh EXP (`gioihan.js GH.exp`), boss ×6, tinh anh ×2, sát thủ ×8.
- Chưa kiểm chứng: hệ số chênh cấp người–quái của engine (`KPlayer` trong binary, không có trong script/settings); web chỉ chặn cấp quái ≤ cấp người + `vuotCapQuai`.

| Cấp | EXP cần (PC) | EXP/quái PC (trung vị) | × ExpRate | Số quái/cấp PC | Số quái/cấp web | PC/web |
|---|---|---|---|---|---|---|
| 1 | 100 | 45 | 42 | 2 | 162 | 0.0× |
| 2 | 500 | 50 | 47 | 11 | 174 | 0.1× |
| 3 | 1.100 | 55 | 52 | 21 | 186 | 0.1× |
| 4 | 1.900 | 60 | 57 | 33 | 198 | 0.2× |
| 5 | 2.900 | 65 | 61 | 48 | 210 | 0.2× |
| 6 | 4.100 | 70 | 66 | 62 | 222 | 0.3× |
| 7 | 5.500 | 75 | 71 | 77 | 234 | 0.3× |
| 8 | 7.100 | 80 | 76 | 93 | 246 | 0.4× |
| 9 | 8.900 | 85 | 80 | 111 | 258 | 0.4× |
| 10 | 10.900 | 90 | 85 | 128 | 270 | 0.5× |
| 20 | 50.900 | 170 | 161 | 316 | 390 | 0.8× |
| 30 | 139.900 | 290 | 275 | 509 | 510 | 1.0× |
| 40 | 311.400 | 410 | 389 | 801 | 630 | 1.3× |
| 50 | 660.400 | 795 | 755 | 875 | 750 | 1.2× |
| 60 | 1.476.400 | 975 | 926 | 1.594 | 870 | 1.8× |
| 70 | 3.561.400 | 1155 | 1097 | 3.246 | 990 | 3.3× |
| 80 | 8.891.400 | 1275 | 1211 | 7.342 | 1110 | 6.6× |
| 90 | 21.878.400 | 1425 | 1353 | 16.170 | 1230 | 13.1× |
| 100 | 50.000.000 | 1575 | 1496 | 33.422 | 1350 | 24.8× |
| 110 | 60.000.000 | 1650 | 1567 | 38.290 | 1470 | 26.0× |
| 120 | 100.000.000 | 1800 | 1710 | 58.480 | 1590 | 36.8× |
| 130 | 160.000.000 | 1950 | 1852 | 86.393 | 1710 | 50.5× |
| 140 | 300.000.000 | 2100 | 1995 | 150.376 | 1830 | 82.2× |
| 150 | 800.000.000 | 2250 | 2137 | 374.357 | 1950 | 192.0× |

**Tổng số quái cùng cấp để từ cấp 1 lên 90:** PC ≈ 205.991 · web = 61.410 (web nhanh hơn ≈ 3.4×). Đây là **lệch có chủ đích** (mục tiêu "cấp 90 trong 1–2 tuần", HANDOFF §11 mục 2) — không sửa về PC.

## 4. Kết luận

- Bảng EXP và phạt chết: khớp 100%.
- Nhịp EXP/quái: lệch có chủ đích (mức chênh ở bảng trên).
