# Chi tiết mảng 4 — Quái và bộ sinh quái

Sinh bởi `tools/chuan-hoa/quai.mjs` ngày 2026-11-13. So **100%** 339 mẫu quái web (`mobstats.json`) × 5 hệ × cấp 1–200 (bước 1) với `npcs.txt` + LevelScript của **máy chủ PC** chạy bằng trình Lua `lua.mjs`. Mã mẫu = chỉ số dòng `npcs.txt` (đã đối chiếu: script + hệ khớp 339/339). Tên quái web lấy từ client nên khác tên trong `npcs.txt` của máy chủ ở nhiều mẫu — không tính là lệch.

## 1. Chỉ số theo cấp và thuộc tính mẫu

Tổng 4.388.068 phép so, khớp 100.0%. Riêng 78 mẫu quái ở bãi luyện chính/phụ: 1.012.936 phép so, khớp **100.0%**.

| Chỉ số | Khớp (mọi mẫu) | Tổng | Tỉ lệ | Mẫu ở bãi luyện |
|---|---|---|---|---|
| script | 339 | 339 | 100.0% | 78/78 (100.0%) |
| hệ | 339 | 339 | 100.0% | 78/78 (100.0%) |
| kháng tối đa | 1695 | 1695 | 100.0% | 390/390 (100.0%) |
| tốc đánh | 339 | 339 | 100.0% | 78/78 (100.0%) |
| hồi đòn | 339 | 339 | 100.0% | 78/78 (100.0%) |
| võ công 1–4 (cột) | 328 | 339 | 96.8% | 69/78 (88.5%) |
| RunSpeed | 311 | 339 | 91.7% | 78/78 (100.0%) |
| VisionRadius | 305 | 339 | 90.0% | 63/78 (80.8%) |
| Exp | 339000 | 339000 | 100.0% | 78000/78000 (100.0%) |
| Life | 339000 | 339000 | 100.0% | 78000/78000 (100.0%) |
| AttackRating | 339000 | 339000 | 100.0% | 78000/78000 (100.0%) |
| Defense | 339000 | 339000 | 100.0% | 78000/78000 (100.0%) |
| MinDamage | 339000 | 339000 | 100.0% | 78000/78000 (100.0%) |
| MaxDamage | 339000 | 339000 | 100.0% | 78000/78000 (100.0%) |
| LifeReplenish | 339000 | 339000 | 100.0% | 78000/78000 (100.0%) |
| Kháng (FireResist) | 339000 | 339000 | 100.0% | 78000/78000 (100.0%) |
| Kháng (ColdResist) | 339000 | 339000 | 100.0% | 78000/78000 (100.0%) |
| Kháng (LightResist) | 339000 | 339000 | 100.0% | 78000/78000 (100.0%) |
| Kháng (PoisonResist) | 339000 | 339000 | 100.0% | 78000/78000 (100.0%) |
| Kháng (PhysicsResist) | 339000 | 339000 | 100.0% | 78000/78000 (100.0%) |
| Sát thương nền (phys) | 284000 | 284000 | 100.0% | 76000/76000 (100.0%) |
| Sát thương nền (cold) | 12000 | 12000 | 100.0% | — |
| Sát thương nền (light) | 12000 | 12000 | 100.0% | — |
| Sát thương nền (fire) | 1000 | 1000 | 100.0% | — |
| Sát thương nền (poison) | 7000 | 7000 | 100.0% | — |

Mọi LevelScript chạy được.

### Mẫu lệch (mẫu đầu tiên của mỗi chỉ số; 11 mẫu có lệch)

| Mã | Tên web | Tên npcs.txt | Lệch |
|---|---|---|---|
| 32 | Xá Lị | Xá Lị | skill@-: PC 197,197,197,197 / web 53,53,53,53 |
| 38 | Kim Tơ Hầu | Kim Tơ Hầu | skill@-: PC 196,196,196,196 / web 53,53,53,53 |
| 52 | Bát Bì | Kim Bộ khoái 2 | skill@-: PC 53,234,234,234 / web 53,53,53,53 |
| 168 | sơn tặc 06 | sơn  tặc 06 | skill@-: PC 101,242,53,53 / web 53,53,53,53 |
| 169 | sơn tặc 07 | sơn  tặc 07 | skill@-: PC 53,242,53,53 / web 53,53,53,53 |
| 536 | Tật Vũ | sơn  tặc 01 | skill@-: PC 41,101,53,53 / web 53,53,53,53 |
| 552 | Thứu thần | Boss Đại Điêu | skill@-: PC 40,421,421,421 / web 53,53,53,53 |
| 556 | Xích Luyện Xà | Kim Hoàn Mãng Xà | skill@-: PC 200,200,200,200 / web 53,53,53,53 |
| 558 | Bọ cạp | Bò cạp | skill@-: PC 238,53,53,53 / web 53,53,53,53 |
| 674 | Thủy Tặc | Thủy Tặc | skill@-: PC 53,236,53,236 / web 53,53,53,53 |
| 708 | Lãnh Thương | Lãnh Thương Phong Lăng Độ | skill@-: PC 1,233,1,233 / web 53,53,53,53 |

## 2. Bộ sinh quái theo bãi (web)

- Vùng thành/thôn có quái trong dữ liệu: **0** (`main.js` vẫn chặn ở lúc nạp). Bãi luyện (chính/phụ) không có quái: **0/39**. Mã quái không có trong `monsters.json`: 0.
- **Chưa kiểm chứng — vị trí/số lượng/thời gian hồi sinh quái của PC**: dữ liệu đặt quái nằm trong `server1\pak\maps.pak` (`*_region_s.dat`, 87.245 tệp, nén kiểu cờ `0x20` không phải UCL/BZIP2 thường) — không giải nén được nếu không có thư viện engine. Vì vậy chưa so được "bãi thiếu quái / quái sai toạ độ" với PC; web tự đặt trần 16 con/bãi (`MOB_CAP`) và cấp quái theo khoảng `lo–hi` của bãi.

| Bãi | Tên | Loại web | Cấp | Loại PC (maplist) | Số mẫu | Quái | Ghi chú |
|---|---|---|---|---|---|---|---|
| 140 | Dược Vương Cốc | chính | 1–10 | Cave | 3 | 34 Linh Miêu, 42 Hươu đốm, 38 Kim Tơ Hầu |  |
| 2 | Hoa Sơn | chính | 10–20 | Field | 4 | 12 Nhím, 11 Heo rừng, 33 Hoán hùng, 34 Linh Miêu |  |
| 3 | Kiếm Các Tây Bắc | chính | 20–30 | Field | 3 | 5 Sói xám, 6 Sói đỏ, 7 Sói xanh |  |
| 92 | Thục Cương sơn | chính | 30–40 | Field | 3 | 17 Trâu rừng, 36 Khỉ xám, 37 Hắc Diệp Hầu |  |
| 21 | Thanh Thành sơn | chính | 40–50 | Field | 3 | 24 Kim Điêu, 25 Thương ưng, 26 Kền Kền |  |
| 42 | Thiên Tâm động | chính | 50–60 | Cave | 3 | 154 Lưu Lương, 162 Đoản Kích, 149 Trường Thương |  |
| 56 | Hoành Sơn Phái | chính | 60–70 | Field | 3 | 24 Kim Điêu, 26 Kền Kền, 37 Hắc Diệp Hầu |  |
| 319 | Lâm Du Quan | chính | 70–80 | Field | 2 | 588 Bôn Lôi, 589 Ngân Nha |  |
| 320 | Chân núi Trường Bạch | chính | 80–90 | Field | 4 | 591 Độc Bộ, 590 Đông Bắc hổ, 592 Xích Chưởng, 593 Tuyết ảnh |  |
| 225 | Sa Mạc 1 | chính | 90–100 | ? | 3 | 559 Thanh Phong, 561 Lưu Vân, 560 Lưu Quang |  |
| 226 | Sa Mạc 2 | chính | 100–110 | ? | 3 | 561 Lưu Vân, 560 Lưu Quang, 559 Thanh Phong |  |
| 93 | Tiến Cúc động | chính | 110–120 | Cave | 3 | 146 Đoạt Mệnh Liêm, 147 Đao khách, 148 Báo đốm |  |
| 75 | Khoả Lang động | chính | 120–130 | Cave | 3 | 155 Hắc Cân, 156 Ảnh Côn, 157 Đông Bắc sơn tặc 1 |  |
| 227 | Sa Mạc 3 | chính | 130–140 | ? | 5 | 536 Tật Vũ, 535 Tật Phong, 538 Tật Điện, 537 Tật Viêm, 534 Tật Vũ |  |
| 321 | Trường Bạch sơn Nam | chính | 140–150 | ? | 4 | 598 Sương Đao, 599 Lãnh Cung, 601 Sãn Vũ, 600 Giáng Chùy |  |
| 322 | Trường Bạch sơn Bắc | chính | 150–160 | ? | 4 | 596 Hàn Thương, 595 Lạc Quang, 594 Đao Trảm, 597 Đoạt Phách |  |
| 336 | Phong Lăng độ | chính | 160–170 | Cave | 2 | 707 Thần Tý, 708 Lãnh Thương |  |
| 340 | Mạc Cao Quật | chính | 170–180 | Cave | 4 | 704 Tẩu Thạch, 703 Phi Sa, 705 Sa Đạo, 706 Mạc Tặc |  |
| 201 | Băng Hà động | chính | 180–190 | ? | 3 | 169 sơn tặc 07, 159 Hoa Bắc sơn tặc 1, 149 Trường Thương |  |
| 205 | Dương Trung động | chính | 190–200 | ? | 3 | 159 Hoa Bắc sơn tặc 1, 169 sơn tặc 07, 149 Trường Thương |  |
| 195 | Nhạn Đãng sơn | phụ | 10–20 | Field | 4 | 9 Hồ ly, 7 Sói xanh, 37 Hắc Diệp Hầu, 45 Nhện |  |
| 7 | Tần Lăng | phụ | 20–30 | Field | 3 | 12 Nhím, 33 Hoán hùng, 11 Heo rừng |  |
| 19 | Kiếm Các Tây Nam | phụ | 20–30 | Field | 2 | 12 Nhím, 11 Heo rừng |  |
| 70 | Vũ Lăng sơn | phụ | 20–30 | Field | 3 | 25 Thương ưng, 26 Kền Kền, 10 Hỏa Hồ |  |
| 43 | Kiếm Các Trung Nguyên | phụ | 20–30 | Field | 3 | 6 Sói đỏ, 5 Sói xám, 7 Sói xanh |  |
| 179 | La Tiêu sơn | phụ | 20–30 | Field | 3 | 5 Sói xám, 4 Báo trắng, 6 Sói đỏ |  |
| 90 | Phục Ngưu Sơn Đông | phụ | 30–40 | Field | 3 | 7 Sói xanh, 8 Sói tuyết, 10 Hỏa Hồ |  |
| 193 | Vũ Di sơn | phụ | 30–40 | Field | 3 | 4 Báo trắng, 6 Sói đỏ, 5 Sói xám |  |
| 74 | Miêu Lĩnh | phụ | 30–40 | Field | 3 | 17 Trâu rừng, 35 Tàng Vực hầu, 37 Hắc Diệp Hầu |  |
| 145 | Tuyết Báo động tầng 1 | phụ | 30–40 | ? | 2 | 3 Kim Tiền báo, 4 Báo trắng |  |
| 41 | Phục Ngưu Sơn Tây | phụ | 40–50 | Field | 3 | 7 Sói xanh, 8 Sói tuyết, 10 Hỏa Hồ |  |
| 122 | Hoàng Hà Nguyên Đầu | phụ | 40–50 | Field | 3 | 2 Bạch Hổ, 4 Báo trắng, 26 Kền Kền |  |
| 167 | Điểm Thương sơn | phụ | 40–50 | Field | 3 | 32 Xá Lị, 37 Hắc Diệp Hầu, 20 Nhãn Kính Mãng xà |  |
| 68 | Thanh Loa đảo | phụ | 60–70 | Field | 3 | 161 Thiết Trảo, 168 sơn tặc 06, 141 Tây Nam sơn tặc đầu lĩnh |  |
| 342 | Vi sơn đảo | phụ | 60–70 | Field | 3 | 711 Phục Ba Kim sơn đảo, 712 Phá Lang Kim sơn đảo, 713 Thừa Phong Kim sơn đảo |  |
| 341 | Mạc Bắc Thảo Nguyên | phụ | 60–70 | Cave | 2 | 709 Liệt Không Mạc Bắc Thảo Nguyên, 710 Kinh Phong Mạc Bắc Thảo Nguyên |  |
| 224 | Sa mạc địa biểu | phụ | 70–80 | Cave | 3 | 558 Bọ cạp, 556 Xích Luyện Xà, 557 Kên đất |  |
| 123 | Lão Hổ động | phụ | 80–90 | ? | 3 | 140 Khoái Thối, 149 Trường Thương, 150 Thanh Mi |  |
| 37 | Biện Kinh | thành | – | Capital | 0 |  |  |
| 3360 | Phong Lăng độ - bờ Bắc | chính | 160–170 | ? | 1 | 674 Thủy Tặc |  |
| 337 | Bến thuyền 1 | thuyền | 160–170 | ? | 1 | 724 Thủy Tặc |  |
| 338 | Bến thuyền 2 | thuyền | 160–170 | ? | 1 | 724 Thủy Tặc |  |
| 339 | Bến thuyền 3 | thuyền | 160–170 | ? | 1 | 724 Thủy Tặc |  |
| 464 | Thách thức thời gian (Sơ cấp) | ải | 75–75 | ? | 32 | 975 Sương Đao, 976 Phi Sa, 977 Sương Liêm, 994 Vượt ải, 995 Vượt ải, 996 Vượt ải |  |
| 480 | Thách thức thời gian (Cao cấp) | ải | 75–95 | ? | 32 | 1007 Sương Đao, 1008 Phi Sa, 1009 Sương Liêm, 1026 Vượt ải, 1027 Vượt ải, 1028 Vượt ải |  |
| 242 | Đảo Tẩy Tủy | đảo | 50–200 | ? | 0 |  |  |
| 580 | Chiến trường phe Kim | chiến | 90–200 | ? | 0 |  |  |
| 325 | Điểm báo danh Tống Kim | thành | – | Battlefield | 0 |  |  |
| 380 | Chiến trường Tống Kim | tongkim | 100–200 | Battlefield | 0 |  |  |
| 853 | Bảo tàng Viêm Đế | viêm đế | 95–95 | ? | 31 | 1299 Môn đệ Thiên Vương Bang, 1289 Cổ Thiên Khuyết, 1300 Đệ tử Thiếu lâm, 1290 Chứng Ngôn, 1301 Ngũ Độc giáo đồ, 1291 Chiếu Nhật Miện |  |
