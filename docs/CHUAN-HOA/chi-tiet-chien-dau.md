# Chi tiết mảng 1 — Công thức chiến đấu và chỉ số

Sinh bởi `tools/chuan-hoa/chien-dau.mjs` ngày 2026-11-11.

## 1. Bảng dữ liệu nhân vật (so 100%)

| Nguồn | Khớp | Tổng | Tỉ lệ |
|---|---|---|---|
| level_add.txt | 75 | 75 | 100.0% |
| newplayerini | 70 | 70 | 100.0% |
| BaseValue.ini | 3 | 3 | 100.0% |
| ca thử hệ × cấp × vũ khí | 25 | 25 | 100.0% |

Không có lệch.

## 2. 25 ca thử (hệ × cấp × vũ khí; nam; điểm tiềm năng chia đôi Sức mạnh / Sinh khí)

PC tính tay theo `level_add.txt` + `newplayerini` + `meleeweapon.txt`/`rangeweapon.txt` của máy chủ; web gọi thẳng `rules.heroStats` với `char.json` + `do-goc.json`. Cột dạng PC/web.

| Ca | Vũ khí | Sinh lực | Nội lực | Sát thương | Kháng hỏa | Kết quả |
|---|---|---|---|---|---|---|
| hệ 0 cấp 1 | meleeweapon:1 | 204/204 | 16/16 | 11–14/11–14 | -25/-25 | khớp |
| hệ 0 cấp 30 | tay không | 904/904 | 45/45 | 22–23/22–23 | -25/-25 | khớp |
| hệ 0 cấp 60 | tay không | 1624/1624 | 75/75 | 37–38/37–38 | -25/-25 | khớp |
| hệ 0 cấp 90 | tay không | 2344/2344 | 105/105 | 52–53/52–53 | -25/-25 | khớp |
| hệ 0 cấp 120 | tay không | 3064/3064 | 135/135 | 67–68/67–68 | -25/-25 | khớp |
| hệ 1 cấp 1 | meleeweapon:5 | 103/103 | 77/77 | 25–43/25–43 | 0/0 | khớp |
| hệ 1 cấp 30 | meleeweapon:1 | 555/555 | 135/135 | 22–25/22–25 | 0/0 | khớp |
| hệ 1 cấp 60 | meleeweapon:1 | 1020/1020 | 195/195 | 37–40/37–40 | 0/0 | khớp |
| hệ 1 cấp 90 | meleeweapon:1 | 1485/1485 | 255/255 | 52–55/52–55 | 0/0 | khớp |
| hệ 1 cấp 120 | meleeweapon:1 | 1950/1950 | 315/315 | 67–70/67–70 | 0/0 | khớp |
| hệ 2 cấp 1 | meleeweapon:10 | 153/153 | 77/77 | 47–83/47–83 | 25/25 | khớp |
| hệ 2 cấp 30 | meleeweapon:5 | 678/678 | 135/135 | 40–58/40–58 | 25/25 | khớp |
| hệ 2 cấp 60 | meleeweapon:5 | 1218/1218 | 195/195 | 55–73/55–73 | 25/25 | khớp |
| hệ 2 cấp 90 | meleeweapon:5 | 1758/1758 | 255/255 | 70–88/70–88 | 25/25 | khớp |
| hệ 2 cấp 120 | meleeweapon:5 | 2298/2298 | 315/315 | 85–103/85–103 | 25/25 | khớp |
| hệ 3 cấp 1 | rangeweapon:1 | 213/213 | 41/41 | 8–13/8–13 | 0/0 | khớp |
| hệ 3 cấp 30 | meleeweapon:10 | 811/811 | 70/70 | 62–98/62–98 | 0/0 | khớp |
| hệ 3 cấp 60 | meleeweapon:10 | 1426/1426 | 100/100 | 77–113/77–113 | 0/0 | khớp |
| hệ 3 cấp 90 | meleeweapon:10 | 2041/2041 | 130/130 | 92–128/92–128 | 0/0 | khớp |
| hệ 3 cấp 120 | meleeweapon:10 | 2656/2656 | 160/160 | 107–143/107–143 | 0/0 | khớp |
| hệ 4 cấp 1 | tay không | 76/76 | 163/163 | 5–6/5–6 | 0/0 | khớp |
| hệ 4 cấp 30 | rangeweapon:1 | 324/324 | 250/250 | 7–12/7–12 | 0/0 | khớp |
| hệ 4 cấp 60 | rangeweapon:1 | 579/579 | 340/340 | 7–12/7–12 | 0/0 | khớp |
| hệ 4 cấp 90 | rangeweapon:1 | 834/834 | 430/430 | 7–12/7–12 | 0/0 | khớp |
| hệ 4 cấp 120 | rangeweapon:1 | 1089/1089 | 520/520 | 7–12/7–12 | 0/0 | khớp |

## 3. Hằng số engine — chưa kiểm chứng được từ dữ liệu

Các công thức sau nằm trong mã `jx_linux_y` (không có trong settings/script) nên chỉ đối chiếu được với mô tả trong `rules.js`, không đối chiếu được với máy chủ: chính xác = Thân pháp×4−28; né = Thân pháp/4; tỉ lệ trúng = AR/(AR+né) trong 5–95%; +5 tiềm năng/+1 kỹ năng mỗi cấp; kháng tối đa 75%. Web tự ghi các điểm "TẠM":

- `rules.js`: TẠM lấy sát thương nền lớn
- `rules.js`: TẠM — client độc sát là sát thương theo thời gian).
- `rules.js`: TẠM). Kinh nghiệm chênh cấp (client không ghi — anh chốt 23/10): máy chủ tính.
- `rules.js`: TẠM tới khi có võ công quái (M3)
- `rules.js`: TẠM)
