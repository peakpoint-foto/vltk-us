# Chi tiết mảng 6 — Vật phẩm và cửa hàng

Sinh bởi `tools/chuan-hoa/vat-pham.mjs` ngày 2026-11-11. Nguồn chuẩn: `settings\item\*.txt`, `settings\goods.txt`, `settings\buysell.txt` (máy chủ PC). Khoá kho đồ web `<tệp>:<n>` = dòng thứ n của `settings\item\<tệp>.txt`.

## 1. Trang bị (so 100% 721 món của `do-goc.json`)

Ghi chú: ô thuộc tính loại 31 của vũ khí (PC: độ bền) web ghi `indestructible_b`=0 và lấy độ bền vũ khí từ cấu hình `doBen.vuKhi` — không tính là lệch. Giá: web `do-goc.json` ghi `price` theo bảng client (vũ khí = 0).

| Thuộc tính | Khớp | Tổng | Tỉ lệ |
|---|---|---|---|
| có dòng máy chủ | 721 | 721 | 100.0% |
| tên | 711 | 721 | 98.6% |
| giá | 0 | 721 | 0.0% |
| cấp đồ | 721 | 721 | 100.0% |
| thuộc tính cơ bản | 650 | 721 | 90.2% |
| yêu cầu | 701 | 721 | 97.2% |

Món có trong bảng máy chủ (15 loại trang bị) mà web không có: **1115** (web đã bỏ đồ 3 phái Hoa Sơn/Võ Hồn/Tiêu Dao theo HANDOFF; đồ Hoàng Kim/Bạch Kim nằm ở tệp riêng, chưa so). Ví dụ: horse:56 Ô Vân Đạp Tuyết; horse:57 Xích Thố; horse:58 Tuyệt ảnh; horse:59 Đích Lô; horse:60 Chiếu Dạ Ngọc Sư Tử; horse:62 Bôn Tiêu; horse:63 Bôn Tiêu; horse:64 Bôn Tiêu; horse:65 Bôn Tiêu; horse:66 Bôn Tiêu; horse:67 Bôn Tiêu; horse:68 Bôn Tiêu; horse:69 Bôn Tiêu; horse:70 Bôn Tiêu; horse:72 Phiên Vũ; horse:73 Phiên Vũ; horse:74 Phiên Vũ; horse:75 Phiên Vũ; horse:76 Phiên Vũ; horse:77 Phiên Vũ.

| Khoá | Tên PC | Lệch |
|---|---|---|
| meleeweapon:1 | Thiết Trủy thủ | giá PC 100 / web 0 |
| meleeweapon:2 | Cang Kiếm | giá PC 1200 / web 0 |
| meleeweapon:3 | Thanh Phong Kiếm | giá PC 2700 / web 0 |
| meleeweapon:4 | Long Tuyền Kiếm | giá PC 4800 / web 0 |
| meleeweapon:5 | Trãm Mã Kiếm | giá PC 7500 / web 0 |
| meleeweapon:6 | Ô Kim Kiếm | giá PC 10800 / web 0 |
| meleeweapon:7 | Xỉ Khiếp | giá PC 15000 / web 0 |
| meleeweapon:8 | Thất Xích Kiếm | giá PC 20000 / web 0 |
| meleeweapon:9 | Thiên Nhận Kiếm | giá PC 25000 / web 0 |
| meleeweapon:10 | Huyền Thiết Kiếm | giá PC 30000 / web 0 |
| meleeweapon:11 | Yêu Đao | giá PC 100 / web 0 |
| meleeweapon:12 | Đơn Đao | giá PC 1200 / web 0 |
| meleeweapon:13 | Quỷ Đầu Đao | giá PC 2700 / web 0 |
| meleeweapon:14 | Nhạn Linh Đao | giá PC 4800 / web 0 |
| meleeweapon:15 | Nguyệt Nha Đao | giá PC 7500 / web 0 |
| meleeweapon:16 | Phá Phong Đao | giá PC 10800 / web 0 |
| meleeweapon:17 | Cổn Châu Bảo đao | giá PC 15000 / web 0 |
| meleeweapon:18 | Yển Nguyệt Đao | giá PC 20000 / web 0 |
| meleeweapon:19 | Thanh Long Đao | giá PC 25000 / web 0 |
| meleeweapon:20 | Đại Phong Đao | giá PC 30000 / web 0 |
| meleeweapon:21 | Thiêu Hỏa Côn | giá PC 100 / web 0 |
| meleeweapon:22 | Tề Mi Côn | giá PC 1500 / web 0 |
| meleeweapon:23 | Bàn Hoa Côn | giá PC 3000 / web 0 |
| meleeweapon:24 | Hổ Vĩ Côn | giá PC 5000 / web 0 |
| meleeweapon:25 | Tiêu Bổng | giá PC 7500 / web 0 |
| meleeweapon:26 | Can Bổng | giá PC 10000 / web 0 |
| meleeweapon:27 | Lang Nha Bổng | giá PC 15000 / web 0 |
| meleeweapon:28 | Hỗn Thiết Bổng | giá PC 21000 / web 0 |
| meleeweapon:29 | Giác Hải Bổng | giá PC 28000 / web 0 |
| meleeweapon:30 | Kim Cô Bổng | giá PC 36000 / web 0 |
| meleeweapon:31 | Thiết Thương | giá PC 100 / web 0 |
| meleeweapon:32 | Trường Thương | giá PC 1500 / web 0 |
| meleeweapon:33 | Điểm Cang Thương | giá PC 3000 / web 0 |
| meleeweapon:34 | Câu Liêm Thương | giá PC 5000 / web 0 |
| meleeweapon:35 | Hoàn tử Thương | giá PC 7500 / web 0 |
| meleeweapon:36 | Báo vĩ thương | giá PC 10000 / web 0 |
| meleeweapon:37 | Nhạn Linh Thương | giá PC 15000 / web 0 |
| meleeweapon:38 | Tú Cốt Thương | giá PC 21000 / web 0 |
| meleeweapon:39 | Hỏa Nhuệ Thương | giá PC 28000 / web 0 |
| meleeweapon:40 | Phá Thiên Kích | giá PC 36000 / web 0 |
| meleeweapon:41 | Toán Đầu chùy | giá PC 100 / web 0 |
| meleeweapon:42 | Bát Lăng chùy | giá PC 1200 / web 0 |
| meleeweapon:43 | Ngũ Tinh chùy | giá PC 2700 / web 0 |
| meleeweapon:44 | Tích Lịch chùy | giá PC 4500 / web 0 |
| meleeweapon:45 | Lượng Ngân chùy | giá PC 7500 / web 0 |
| meleeweapon:46 | Lang Nha chùy | giá PC 9000 / web 0 |
| meleeweapon:47 | Liệt Tâm chùy | giá PC 13500 / web 0 |
| meleeweapon:48 | Kim Qua chùy | giá PC 20000 / web 0 |
| meleeweapon:49 | Nghiệt Long chùy | giá PC 27000 / web 0 |
| meleeweapon:50 | Phá Thiên chùy | giá PC 32000 / web 0 |
| meleeweapon:51 | Nga Mi Thích | giá PC 100 / web 0 |
| meleeweapon:52 | Tấn Thiết Song Đao | giá PC 1200 / web 0 |
| meleeweapon:53 | Nguyệt Nha Thích | giá PC 2700 / web 0 |
| meleeweapon:54 | Hắc Bạch Song Đao | giá PC 4800 / web 0 |
| meleeweapon:55 | Tuyết Hoa Lượng Ngân Đao | giá PC 7500 / web 0 |
| meleeweapon:56 | Uyên Ương Đao | giá PC 10800 / web 0 |
| meleeweapon:57 | Phù Dung Đao | giá PC 15000 / web 0 |
| meleeweapon:58 | Hồ Điệp Song Đao | giá PC 20000 / web 0 |
| meleeweapon:59 | Thu Vũ Đao | giá PC 25000 / web 0 |
| meleeweapon:60 | Thôn Nhật Trãm | giá PC 30000 / web 0 |
| meleeweapon:61 | Phổ thông Triền Thủ | tên web "Thô Bố Triền Thủ" |
| meleeweapon:61 | Phổ thông Triền Thủ | giá PC 100 / web 0 |
| meleeweapon:61 | Phổ thông Triền Thủ | cơ bản PC [1,1,-30,20] / web [3,7,-10,"*"] |
| meleeweapon:62 | Phổ thông Triền Thủ | tên web "Cẩm Đoạn Triền Thủ" |
| meleeweapon:62 | Phổ thông Triền Thủ | giá PC 1200 / web 0 |
| meleeweapon:62 | Phổ thông Triền Thủ | cơ bản PC [1,1,-30,28] / web [7,15,-10,"*"] |
| meleeweapon:63 | Thô Mộc Triền Thủ | tên web "Hổ Bì Triền Thủ" |
| meleeweapon:63 | Thô Mộc Triền Thủ | giá PC 2700 / web 0 |
| meleeweapon:63 | Thô Mộc Triền Thủ | cơ bản PC [1,1,-30,36] / web [10,23,-10,"*"] |
| meleeweapon:64 | Hợp Kim Triền Thủ | tên web "Tinh Chế Triền Thủ" |
| meleeweapon:64 | Hợp Kim Triền Thủ | giá PC 4800 / web 0 |
| meleeweapon:64 | Hợp Kim Triền Thủ | cơ bản PC [1,1,-30,44] / web [14,31,-10,"*"] |
| meleeweapon:65 | Đại Lực Triền Thủ | tên web "Lượng Ngân Triền Thủ" |
| meleeweapon:65 | Đại Lực Triền Thủ | giá PC 7500 / web 0 |
| meleeweapon:65 | Đại Lực Triền Thủ | cơ bản PC [1,1,-30,52] / web [18,39,-10,"*"] |
| meleeweapon:66 | Thiết Quyền Triền Thủ | tên web "Thiếp Kim Triền Thủ" |
| meleeweapon:66 | Thiết Quyền Triền Thủ | giá PC 10800 / web 0 |
| meleeweapon:66 | Thiết Quyền Triền Thủ | cơ bản PC [1,1,-30,60] / web [21,46,-10,"*"] |
| meleeweapon:67 | Ô Kim Triền Thủ | tên web "Mặc Vũ Triền Thủ" |
| meleeweapon:67 | Ô Kim Triền Thủ | giá PC 15000 / web 0 |
| meleeweapon:67 | Ô Kim Triền Thủ | cơ bản PC [1,1,-30,68] / web [25,54,-10,"*"] |
| meleeweapon:68 | Huyền Thiết Triền Thủ | tên web "Kim Tàm Triền Thủ" |
| meleeweapon:68 | Huyền Thiết Triền Thủ | giá PC 20000 / web 0 |
| meleeweapon:68 | Huyền Thiết Triền Thủ | cơ bản PC [1,1,-30,76] / web [28,62,-10,"*"] |
| meleeweapon:69 | Hỏa Vân Triền Thủ | tên web "Long Cân Triền Thủ" |
| meleeweapon:69 | Hỏa Vân Triền Thủ | giá PC 25000 / web 0 |
| meleeweapon:69 | Hỏa Vân Triền Thủ | cơ bản PC [1,1,-30,84] / web [32,70,-10,"*"] |
| meleeweapon:70 | Mật Vân Triền Thủ | tên web "Liệt Thiên Triền Thủ" |
| meleeweapon:70 | Mật Vân Triền Thủ | giá PC 30000 / web 0 |
| meleeweapon:70 | Mật Vân Triền Thủ | cơ bản PC [1,1,-30,90] / web [36,78,-10,"*"] |
| rangeweapon:1 | Kim Tiền tiêu | giá PC 20 / web 0 |
| rangeweapon:2 | Thiếu Lâm Táo Nhân Tiêu | giá PC 30 / web 0 |
| rangeweapon:3 | Yến tử Tiêu | giá PC 40 / web 0 |
| rangeweapon:4 | Thập tự tiêu | giá PC 60 / web 0 |
| rangeweapon:5 | Liễu Diệp tiêu | giá PC 80 / web 0 |
| rangeweapon:6 | Phi Hoàng Tiêu | giá PC 100 / web 0 |
| rangeweapon:7 | Thiếu Lâm Lượng Ngân Phi Tiêu | giá PC 140 / web 0 |
| rangeweapon:8 | Hồ Điệp Tiêu | giá PC 180 / web 0 |
| rangeweapon:9 | Kim Tiêu | giá PC 250 / web 0 |
| rangeweapon:10 | Bá VươngTiêu | giá PC 330 / web 0 |
| rangeweapon:11 | Phi Đao | giá PC 20 / web 0 |
| rangeweapon:12 | Cang Phi Đao | giá PC 30 / web 0 |
| rangeweapon:13 | Liễu Diệp Đao | giá PC 40 / web 0 |
| rangeweapon:14 | Nhạn Vĩ Đao | giá PC 60 / web 0 |
| rangeweapon:15 | Đái Y Đao | giá PC 80 / web 0 |
| rangeweapon:16 | Đào Hoa Đao | giá PC 100 / web 0 |
| rangeweapon:17 | Quang Cán Đao | giá PC 140 / web 0 |
| rangeweapon:18 | Tâm ý Đao | giá PC 180 / web 0 |
| rangeweapon:19 | Độc Cơ Đao | giá PC 300 / web 0 |
| rangeweapon:20 | Toái Nguyệt Đao | giá PC 330 / web 0 |
| rangeweapon:21 | Tụ Tiễn | giá PC 150 / web 0 |
| rangeweapon:22 | Túc Để Châm | giá PC 400 / web 0 |
| rangeweapon:23 | Tinh Trang Tụ Tiễn | giá PC 1000 / web 0 |
| rangeweapon:24 | Thanh Phong Đinh | giá PC 1600 / web 0 |
| rangeweapon:25 | Bối Trang Nỗ | giá PC 3000 / web 0 |
| rangeweapon:26 | Hàm Sa Xạ ảnh | giá PC 3500 / web 0 |
| rangeweapon:27 | Phá Giáp Nỗ | giá PC 6500 / web 0 |
| rangeweapon:28 | Bạo Vũ Lê Hoa Châm | giá PC 7500 / web 0 |
| rangeweapon:29 | Gia Cát Nỗ | giá PC 10000 / web 0 |
| rangeweapon:30 | Khổng Tước Linh | giá PC 15000 / web 0 |
| armor:1 | Sa Di phục | giá PC 100 / web 50 |
| armor:2 | Tăng y | giá PC 400 / web 200 |
| armor:3 | Bách Nạp y | giá PC 800 / web 400 |
| armor:4 | An đà hội | giá PC 1000 / web 500 |
| armor:5 | Uất Đa La Tăng | giá PC 2000 / web 1000 |
| armor:6 | Tăng Hài | giá PC 3000 / web 1500 |
| armor:7 | Nguyện Bạch Cà Sa | giá PC 4000 / web 2000 |
| armor:8 | Minh Tĩnh Cà Sa | giá PC 5000 / web 2500 |
| armor:9 | Kim Lô Cà Sa | giá PC 7500 / web 3750 |
| armor:10 | Thất Bảo Cà Sa | giá PC 10000 / web 5000 |
| armor:11 | Đạo sĩ võ bào | giá PC 100 / web 50 |
| armor:12 | Đạo sĩ trường bào | giá PC 300 / web 150 |
| armor:13 | Tĩnh y | giá PC 600 / web 300 |
| armor:14 | Thanh Tùng Pháp bào | giá PC 900 / web 450 |
| armor:15 | Thiên sư đạo bào | giá PC 1600 / web 800 |
| armor:16 | Huyền Võ pháp y | giá PC 2500 / web 1250 |
| armor:17 | Thất Bảo Hạ y | giá PC 3500 / web 1750 |
| armor:18 | Tam Thanh Bào | giá PC 4500 / web 2250 |
| armor:19 | Thiên Niên Hạc Sưởng | giá PC 6000 / web 3000 |
| armor:20 | Chân Vũ Thánh Y | giá PC 8000 / web 4000 |
| armor:21 | Cổn y | giá PC 100 / web 50 |
| armor:22 | Tế Trúc Cổn y | giá PC 500 / web 250 |
| armor:23 | Thích Khách y | giá PC 1000 / web 500 |
| armor:24 | Mộng mị y | giá PC 2500 / web 1250 |
| armor:25 | Vô Sắc y | giá PC 6000 / web 3000 |
| armor:26 | Ngư Nhẫn y | giá PC 10000 / web 5000 |
| armor:27 | Liên Vân y | giá PC 15000 / web 7500 |
| armor:28 | Thiên Mộng y | giá PC 20000 / web 10000 |
| armor:29 | Vô Dung Kính y | giá PC 25000 / web 12500 |
| armor:30 | Thiên Nhẫn Mật Trang | giá PC 30000 / web 15000 |
| armor:31 | Thô Bố trường bào | giá PC 100 / web 50 |
| armor:32 | Khinh Cát sam | giá PC 400 / web 200 |
| armor:33 | Đoạn bào | giá PC 800 / web 400 |
| armor:34 | Dật Hiệp y | giá PC 2000 / web 1000 |
| armor:35 | Nhiệm Hiệp phục | giá PC 5000 / web 2500 |
| armor:36 | Lưu Thái Phục | giá PC 7000 / web 3500 |
| armor:37 | Ngân Tơ Bào | giá PC 9000 / web 4500 |
| armor:38 | Tử Kim bào | giá PC 12000 / web 6000 |
| armor:39 | Hàn Sương bào | giá PC 16000 / web 8000 |
| armor:40 | Giáng Sa Bào | giá PC 20000 / web 10000 |
| armor:41 | Tỏa Tử giáp | giá PC 400 / web 200 |
| armor:42 | Lưỡng Đáng Khải | giá PC 1000 / web 500 |
| armor:43 | Minh Quang Khải | giá PC 2500 / web 1250 |
| armor:44 | Tế Lân giáp | giá PC 5000 / web 2500 |
| armor:45 | Ô Chùy giáp | giá PC 10000 / web 5000 |
| armor:46 | Sơn Văn Tự giáp | giá PC 16000 / web 8000 |
| armor:47 | Giải Trại giáp | giá PC 25000 / web 12500 |
| armor:48 | Toan Nghê giáp | giá PC 32000 / web 16000 |
| armor:49 | Tỏa Tử Hoàng Kim giáp | giá PC 40000 / web 20000 |
| armor:50 | Đường Nghê giáp | giá PC 50000 / web 25000 |
| armor:51 | Lan Bố y | giá PC 100 / web 50 |
| armor:52 | Phổ thông Cái y | giá PC 250 / web 125 |
| armor:53 | áo ăn mày | giá PC 500 / web 250 |
| armor:54 | Thổ Ma Cái y | giá PC 800 / web 400 |
| armor:55 | Tầm Ma Cái y | giá PC 1200 / web 600 |
| armor:56 | Hỏa Ma Cái y | giá PC 1800 / web 900 |
| armor:57 | Thập phương Cái y | giá PC 2500 / web 1250 |
| armor:58 | Bách kết Cái y | giá PC 3200 / web 1600 |
| armor:59 | Triền Tơ Thiên Kết phục | giá PC 4000 / web 2000 |
| armor:60 | Vạn Lưu Quy Tông Y | giá PC 5000 / web 2500 |
| armor:61 | áo vải thô | giá PC 100 / web 50 |
| armor:62 | áo vải thô | giá PC 100 / web 50 |
| armor:63 | áo vải thô | giá PC 100 / web 50 |
| armor:64 | áo vải thô | giá PC 100 / web 50 |
| armor:65 | Hoàng Cẩm đoản y | giá PC 6000 / web 3000 |
| armor:66 | Chức giáp đoản sam | giá PC 10000 / web 5000 |
| armor:67 | Huyền Hoàng đoản giáp | giá PC 15000 / web 7500 |
| armor:68 | Bích Hoa Bào | giá PC 20000 / web 10000 |
| armor:69 | Tương Như bào | giá PC 25000 / web 12500 |
| armor:70 | Tuyền Long bào | giá PC 30000 / web 15000 |
| armor:71 | Sa Ni phục | giá PC 100 / web 50 |
| armor:72 | Tăng bào | giá PC 400 / web 200 |
| armor:73 | Bách Nạp y | giá PC 800 / web 400 |
| armor:74 | An đà hội | giá PC 1000 / web 500 |
| armor:75 | Uất Đa La Tăng | giá PC 2000 / web 1000 |
| armor:76 | Tăng Hài | giá PC 3000 / web 1500 |
| armor:77 | Nguyện Bạch cà sa | giá PC 4000 / web 2000 |
| armor:78 | Minh tĩnh cà sa | giá PC 5000 / web 2500 |
| armor:79 | Kim Lô cà sa | giá PC 7500 / web 3750 |
| armor:80 | Thất Bảo cà sa | giá PC 10000 / web 5000 |
| armor:81 | Nữ thức đạo y | giá PC 100 / web 50 |
| armor:82 | Tu Chân đạo y | giá PC 300 / web 150 |
| armor:83 | Hỏa Hoàn đạo y | giá PC 600 / web 300 |
| armor:84 | Bích Hà đạo y | giá PC 900 / web 450 |
| armor:85 | Bát quái đạo y | giá PC 1600 / web 800 |
| armor:86 | Hàn Mai đạo y | giá PC 2500 / web 1250 |
| armor:87 | Vô Cực Đạo y | giá PC 3500 / web 1750 |
| armor:88 | Địa Duyên đạo y | giá PC 4500 / web 2250 |
| armor:89 | Băng Tàm đạo y | giá PC 6000 / web 3000 |
| armor:90 | Long Tiêu đạo y | giá PC 8000 / web 4000 |
| armor:91 | Thục Cẩm y | giá PC 100 / web 50 |
| armor:92 | Lăng Tơ y | giá PC 500 / web 250 |
| armor:93 | Cẩm Trọng y | giá PC 1000 / web 500 |
| armor:94 | Linh Xà y | giá PC 2500 / web 1250 |
| armor:95 | Huyền Ly y | giá PC 6000 / web 3000 |
| armor:96 | Hắc Báo y | giá PC 10000 / web 5000 |
| armor:97 | Hổ Bì y | giá PC 15000 / web 7500 |
| armor:98 | Vận Nghê thường | giá PC 20000 / web 10000 |
| armor:99 | Mê Hồn Thường | giá PC 25000 / web 12500 |
| armor:100 | Cửu Vĩ Bạch Hồ trang | giá PC 30000 / web 15000 |
| armor:101 | Cẩm Sam | giá PC 100 / web 50 |
| armor:102 | Khởi Ly sam | giá PC 400 / web 200 |
| armor:103 | Hoa Sa sam | giá PC 800 / web 400 |
| armor:104 | Thục Cẩm Sam | giá PC 2000 / web 1000 |
| armor:105 | Tống Cẩm Sam | giá PC 5000 / web 2500 |
| armor:106 | Vân Cẩm Sam | giá PC 7000 / web 3500 |
| armor:107 | Thanh La sam | giá PC 9000 / web 4500 |
| armor:108 | Tất Sa sam | giá PC 12000 / web 6000 |
| armor:109 | Lăng La sam | giá PC 16000 / web 8000 |
| armor:110 | Trầm Hương sam | giá PC 20000 / web 10000 |
| armor:111 | Khảm Thiết nữ giáp | giá PC 400 / web 200 |
| armor:112 | Thanh Đồng nữ giáp | giá PC 1000 / web 500 |
| armor:113 | Bạch Nhĩ giáp | giá PC 2500 / web 1250 |
| armor:114 | Lam Yến Cang giáp | giá PC 5000 / web 2500 |
| armor:115 | Hồng Nhĩ giáp | giá PC 10000 / web 5000 |
| armor:116 | Xích Nhạn giáp | giá PC 16000 / web 8000 |
| armor:117 | Huyết Đồng giáp | giá PC 25000 / web 12500 |
| armor:118 | Lan Ngân giáp | giá PC 32000 / web 16000 |
| armor:119 | Huyền Thiết Tuyết Ngân giáp | giá PC 40000 / web 20000 |
| armor:120 | Tích Lịch Kim Phụng giáp | giá PC 50000 / web 25000 |
| armor:121 | Phá Ma y | giá PC 100 / web 50 |
| armor:122 | Phá Miên y | giá PC 250 / web 125 |
| armor:122 | Phá Miên y | yêu cầu PC [7,45,6,1] / web [7,45,6,0] |
| armor:123 | Phá Cổn y | giá PC 500 / web 250 |
| armor:123 | Phá Cổn y | yêu cầu PC [13,60,6,1] / web [13,60,6,0] |
| armor:124 | Bạch Bổ y | giá PC 800 / web 400 |
| armor:124 | Bạch Bổ y | yêu cầu PC [19,75,6,1] / web [19,75,6,0] |
| armor:125 | Thiên bổ y | giá PC 1200 / web 600 |
| armor:125 | Thiên bổ y | yêu cầu PC [26,90,6,1] / web [26,90,6,0] |
| armor:126 | Dương Bì giáp | giá PC 1800 / web 900 |
| armor:126 | Dương Bì giáp | yêu cầu PC [33,105,6,1] / web [33,105,6,0] |
| armor:127 | Ngưu Bì giáp | giá PC 2500 / web 1250 |
| armor:127 | Ngưu Bì giáp | yêu cầu PC [40,120,6,1] / web [40,120,6,0] |
| armor:128 | Tử Thử y | giá PC 3200 / web 1600 |
| armor:128 | Tử Thử y | yêu cầu PC [46,135,6,1] / web [46,135,6,0] |
| armor:129 | Khôi Điêu y | giá PC 4000 / web 2000 |
| armor:129 | Khôi Điêu y | yêu cầu PC [53,150,6,1] / web [53,150,6,0] |
| armor:130 | Vạn Chúng Tề Tâm Y | giá PC 5000 / web 2500 |
| armor:130 | Vạn Chúng Tề Tâm Y | yêu cầu PC [60,165,6,1] / web [60,165,6,0] |
| armor:131 | Bạch Điệp quần | giá PC 100 / web 50 |
| armor:132 | Thanh La quần | giá PC 100 / web 50 |
| armor:133 | Chức Cẩm Thạch Lựu quần | giá PC 100 / web 50 |
| armor:134 | Song Điệp Tú La quần | giá PC 100 / web 50 |
| armor:135 | Bách Ô quần | giá PC 6000 / web 3000 |
| armor:136 | Nguyệt Hoa quần | giá PC 10000 / web 5000 |
| armor:137 | Phong Vĩ quần | giá PC 15000 / web 7500 |
| armor:138 | Kinh Bảo quần | giá PC 20000 / web 10000 |
| armor:139 | Bách Phong Triều Dương quần | giá PC 25000 / web 12500 |
| armor:140 | Lưu Tiên Quần | giá PC 30000 / web 15000 |
| armor:141 | Sa Di phục | giá PC 100 / web 50 |
| armor:142 | Tăng y | giá PC 400 / web 200 |
| armor:143 | Bách Nạp y | giá PC 800 / web 400 |
| armor:144 | An đà hội | giá PC 1000 / web 500 |
| armor:145 | Uất Đa La Tăng | giá PC 2000 / web 1000 |
| armor:146 | Tăng Hài | giá PC 3000 / web 1500 |
| armor:147 | Nguyện Bạch Cà Sa | giá PC 4000 / web 2000 |
| armor:148 | Minh Tĩnh Cà Sa | giá PC 5000 / web 2500 |
| armor:149 | Kim Lô Cà Sa | giá PC 7500 / web 3750 |
| armor:150 | Thất Bảo Cà Sa | giá PC 10000 / web 5000 |
| armor:151 | Đạo sĩ võ bào | giá PC 100 / web 50 |
| armor:152 | Đạo sĩ trường bào | giá PC 300 / web 150 |
| armor:153 | Tĩnh y | giá PC 600 / web 300 |
| armor:154 | Thanh Tùng Pháp bào | giá PC 900 / web 450 |
| armor:155 | Thiên sư đạo bào | giá PC 1600 / web 800 |
| armor:156 | Huyền Võ pháp y | giá PC 2500 / web 1250 |
| armor:157 | Thất Bảo Hạ y | giá PC 3500 / web 1750 |
| armor:158 | Tam Thanh Bào | giá PC 4500 / web 2250 |
| armor:159 | Thiên Niên Hạc Sưởng | giá PC 6000 / web 3000 |
| armor:160 | Chân Vũ Thánh Y | giá PC 8000 / web 4000 |
| armor:161 | Cổn y | giá PC 100 / web 50 |
| armor:162 | Tế Trúc Cổn y | giá PC 500 / web 250 |
| armor:163 | Thích Khách y | giá PC 1000 / web 500 |
| armor:164 | Mộng mị y | giá PC 2500 / web 1250 |
| armor:165 | Vô Sắc y | giá PC 6000 / web 3000 |
| armor:166 | Ngư Nhẫn y | giá PC 10000 / web 5000 |
| armor:167 | Liên Vân y | giá PC 15000 / web 7500 |
| armor:168 | Thiên Mộng y | giá PC 20000 / web 10000 |
| armor:169 | Vô Dung Kính y | giá PC 25000 / web 12500 |
| armor:170 | Thiên Nhẫn Mật Trang | giá PC 30000 / web 15000 |
| armor:171 | Thô Bố trường bào | giá PC 100 / web 50 |
| armor:172 | Khinh Cát sam | giá PC 400 / web 200 |
| armor:173 | Đoạn bào | giá PC 800 / web 400 |
| armor:174 | Dật Hiệp y | giá PC 2000 / web 1000 |
| armor:175 | Nhiệm Hiệp phục | giá PC 5000 / web 2500 |
| armor:176 | Lưu Thái Phục | giá PC 7000 / web 3500 |
| armor:177 | Ngân Tơ Bào | giá PC 9000 / web 4500 |
| armor:178 | Tử Kim bào | giá PC 12000 / web 6000 |
| armor:179 | Hàn Sương bào | giá PC 16000 / web 8000 |
| armor:180 | Giáng Sa Bào | giá PC 20000 / web 10000 |
| armor:181 | Tỏa Tử giáp | giá PC 400 / web 200 |
| armor:182 | Lưỡng Đáng Khải | giá PC 1000 / web 500 |
| armor:183 | Minh Quang Khải | giá PC 2500 / web 1250 |
| armor:184 | Tế Lân giáp | giá PC 5000 / web 2500 |
| armor:185 | Ô Chùy giáp | giá PC 10000 / web 5000 |
| armor:186 | Sơn Văn Tự giáp | giá PC 16000 / web 8000 |
| armor:187 | Giải Trại giáp | giá PC 25000 / web 12500 |
| armor:188 | Toan Nghê giáp | giá PC 32000 / web 16000 |
| armor:189 | Tỏa Tử Hoàng Kim giáp | giá PC 40000 / web 20000 |
| armor:190 | Đường Nghê giáp | giá PC 50000 / web 25000 |
| armor:191 | Lan Bố y | giá PC 100 / web 50 |
| armor:192 | Phổ thông Cái y | giá PC 250 / web 125 |
| armor:193 | áo ăn mày | giá PC 500 / web 250 |
| armor:194 | Thổ Ma Cái y | giá PC 800 / web 400 |
| armor:195 | Tầm Ma Cái y | giá PC 1200 / web 600 |
| armor:196 | Hỏa Ma Cái y | giá PC 1800 / web 900 |
| armor:197 | Thập phương Cái y | giá PC 2500 / web 1250 |
| armor:198 | Bách kết Cái y | giá PC 3200 / web 1600 |
| armor:199 | Triền Tơ Thiên Kết phục | giá PC 4000 / web 2000 |
| armor:200 | Vạn Lưu Quy Tông Y | giá PC 5000 / web 2500 |
| armor:201 | áo vải thô | giá PC 100 / web 50 |
| armor:202 | áo vải thô | giá PC 100 / web 50 |
| armor:203 | áo vải thô | giá PC 100 / web 50 |
| armor:204 | áo vải thô | giá PC 100 / web 50 |
| armor:205 | Hoàng Cẩm đoản y | giá PC 6000 / web 3000 |
| armor:206 | Chức giáp đoản sam | giá PC 10000 / web 5000 |
| armor:207 | Huyền Hoàng đoản giáp | giá PC 15000 / web 7500 |
| armor:208 | Bích Hoa Bào | giá PC 20000 / web 10000 |
| armor:209 | Tương Như bào | giá PC 25000 / web 12500 |
| armor:210 | Tuyền Long bào | giá PC 30000 / web 15000 |
| armor:211 | Sa Ni phục | giá PC 100 / web 50 |
| armor:212 | Tăng bào | giá PC 400 / web 200 |
| armor:213 | Bách Nạp y | giá PC 800 / web 400 |
| armor:214 | An đà hội | giá PC 1000 / web 500 |
| armor:215 | Uất Đa La Tăng | giá PC 2000 / web 1000 |
| armor:216 | Tăng Hài | giá PC 3000 / web 1500 |
| armor:217 | Nguyện Bạch cà sa | giá PC 4000 / web 2000 |
| armor:218 | Minh tĩnh cà sa | giá PC 5000 / web 2500 |
| armor:219 | Kim Lô cà sa | giá PC 7500 / web 3750 |
| armor:220 | Thất Bảo cà sa | giá PC 10000 / web 5000 |
| armor:221 | Nữ thức đạo y | giá PC 100 / web 50 |
| armor:222 | Tu Chân đạo y | giá PC 300 / web 150 |
| armor:223 | Hỏa Hoàn đạo y | giá PC 600 / web 300 |
| armor:224 | Bích Hà đạo y | giá PC 900 / web 450 |
| armor:225 | Bát quái đạo y | giá PC 1600 / web 800 |
| armor:226 | Hàn Mai đạo y | giá PC 2500 / web 1250 |
| armor:227 | Vô Cực Đạo y | giá PC 3500 / web 1750 |
| armor:228 | Địa Duyên đạo y | giá PC 4500 / web 2250 |
| armor:229 | Băng Tàm đạo y | giá PC 6000 / web 3000 |
| armor:230 | Long Tiêu đạo y | giá PC 8000 / web 4000 |
| armor:231 | Thục Cẩm y | giá PC 100 / web 50 |
| armor:232 | Lăng Tơ y | giá PC 500 / web 250 |
| armor:233 | Cẩm Trọng y | giá PC 1000 / web 500 |
| armor:234 | Linh Xà y | giá PC 2500 / web 1250 |
| armor:235 | Huyền Ly y | giá PC 6000 / web 3000 |
| armor:236 | Hắc Báo y | giá PC 10000 / web 5000 |
| armor:237 | Hổ Bì y | giá PC 15000 / web 7500 |
| armor:238 | Vận Nghê thường | giá PC 20000 / web 10000 |
| armor:239 | Mê Hồn Thường | giá PC 25000 / web 12500 |
| armor:240 | Cửu Vĩ Bạch Hồ trang | giá PC 30000 / web 15000 |
| armor:241 | Cẩm Sam | giá PC 100 / web 50 |
| armor:242 | Khởi Ly sam | giá PC 400 / web 200 |
| armor:243 | Hoa Sa sam | giá PC 800 / web 400 |
| armor:244 | Thục Cẩm Sam | giá PC 2000 / web 1000 |
| armor:245 | Tống Cẩm Sam | giá PC 5000 / web 2500 |
| armor:246 | Vân Cẩm Sam | giá PC 7000 / web 3500 |
| armor:247 | Thanh La sam | giá PC 9000 / web 4500 |
| armor:248 | Tất Sa sam | giá PC 12000 / web 6000 |
| armor:249 | Lăng La sam | giá PC 16000 / web 8000 |
| armor:250 | Trầm Hương sam | giá PC 20000 / web 10000 |
| armor:251 | Khảm Thiết nữ giáp | giá PC 400 / web 200 |
| armor:252 | Thanh Đồng nữ giáp | giá PC 1000 / web 500 |
| armor:253 | Bạch Nhĩ giáp | giá PC 2500 / web 1250 |
| armor:254 | Lam Yến Cang giáp | giá PC 5000 / web 2500 |
| armor:255 | Hồng Nhĩ giáp | giá PC 10000 / web 5000 |
| armor:256 | Xích Nhạn giáp | giá PC 16000 / web 8000 |
| armor:257 | Huyết Đồng giáp | giá PC 25000 / web 12500 |
| armor:258 | Lan Ngân giáp | giá PC 32000 / web 16000 |
| armor:259 | Huyền Thiết Tuyết Ngân giáp | giá PC 40000 / web 20000 |
| armor:260 | Tích Lịch Kim Phụng giáp | giá PC 50000 / web 25000 |
| armor:261 | Phá Ma y | giá PC 100 / web 50 |
| armor:262 | Phá Miên y | giá PC 250 / web 125 |
| armor:262 | Phá Miên y | yêu cầu PC [7,45,6,1] / web [7,45,6,0] |
| armor:263 | Phá Cổn y | giá PC 500 / web 250 |
| armor:263 | Phá Cổn y | yêu cầu PC [13,60,6,1] / web [13,60,6,0] |
| armor:264 | Bạch Bổ y | giá PC 800 / web 400 |
| armor:264 | Bạch Bổ y | yêu cầu PC [19,75,6,1] / web [19,75,6,0] |
| armor:265 | Thiên bổ y | giá PC 1200 / web 600 |
| armor:265 | Thiên bổ y | yêu cầu PC [26,90,6,1] / web [26,90,6,0] |
| armor:266 | Dương Bì giáp | giá PC 1800 / web 900 |
| armor:266 | Dương Bì giáp | yêu cầu PC [33,105,6,1] / web [33,105,6,0] |
| armor:267 | Ngưu Bì giáp | giá PC 2500 / web 1250 |
| armor:267 | Ngưu Bì giáp | yêu cầu PC [40,120,6,1] / web [40,120,6,0] |
| armor:268 | Tử Thử y | giá PC 3200 / web 1600 |
| armor:268 | Tử Thử y | yêu cầu PC [46,135,6,1] / web [46,135,6,0] |
| armor:269 | Khôi Điêu y | giá PC 4000 / web 2000 |
| armor:269 | Khôi Điêu y | yêu cầu PC [53,150,6,1] / web [53,150,6,0] |
| armor:270 | Vạn Chúng Tề Tâm Y | giá PC 5000 / web 2500 |
| armor:270 | Vạn Chúng Tề Tâm Y | yêu cầu PC [60,165,6,1] / web [60,165,6,0] |
| armor:271 | Bạch Điệp quần | giá PC 100 / web 50 |
| armor:272 | Thanh La quần | giá PC 100 / web 50 |
| armor:273 | Chức Cẩm Thạch Lựu quần | giá PC 100 / web 50 |
| armor:274 | Song Điệp Tú La quần | giá PC 100 / web 50 |
| armor:275 | Bách Ô quần | giá PC 6000 / web 3000 |
| armor:276 | Nguyệt Hoa quần | giá PC 10000 / web 5000 |
| armor:277 | Phong Vĩ quần | giá PC 15000 / web 7500 |
| armor:278 | Kinh Bảo quần | giá PC 20000 / web 10000 |
| armor:279 | Bách Phong Triều Dương quần | giá PC 25000 / web 12500 |
| armor:280 | Lưu Tiên Quần | giá PC 30000 / web 15000 |
| armor:281 | Phong Trang | giá PC 50000 / web 25000 |
| armor:282 | Kinh Thiên giáp | giá PC 50000 / web 25000 |
| armor:283 | Thanh Tuyệt Y | giá PC 50000 / web 25000 |
| armor:284 | Phụng quần | giá PC 50000 / web 25000 |
| armor:285 | Khấp Địa quần | giá PC 50000 / web 25000 |
| armor:286 | Băng Tinh Quần | giá PC 50000 / web 25000 |
| armor:287 | Nhận áo mới | giá PC 50000 / web 25000 |
| armor:288 | áo mừng tuổi | giá PC 50000 / web 25000 |
| armor:289 | Băng Tinh Quần | giá PC 50000 / web 25000 |
| armor:290 | Băng Tinh Quần | giá PC 50000 / web 25000 |
| helm:1 | Sa Di Giới Cô | giá PC 100 / web 50 |
| helm:2 | Tăng Giới Cô | giá PC 250 / web 125 |
| helm:3 | Phật ấn Giới Cô | giá PC 500 / web 250 |
| helm:4 | Tăng Già Giới Cô | giá PC 800 / web 400 |
| helm:5 | Khôn Lộc mão | giá PC 1200 / web 600 |
| helm:6 | Lâm Liên Mão | giá PC 1800 / web 900 |
| helm:7 | Phù Dung Mão | giá PC 2500 / web 1250 |
| helm:8 | Thẩm Luân Mão | giá PC 3200 / web 1600 |
| helm:9 | Niệm Ninh Mão | giá PC 4000 / web 2000 |
| helm:10 | Tỳ Lô mão | giá PC 5000 / web 2500 |
| helm:11 | Mộc Trâm | giá PC 100 / web 50 |
| helm:12 | Hoàng Dương Mộc Trâm | giá PC 200 / web 100 |
| helm:13 | Càn Khôn kết | giá PC 400 / web 200 |
| helm:14 | Thái cực Quán | giá PC 700 / web 350 |
| helm:15 | Bát Quái Cân | giá PC 1000 / web 500 |
| helm:16 | Càn Khảm Cân | giá PC 1500 / web 750 |
| helm:17 | Ngũ Nhạc Quán | giá PC 2000 / web 1000 |
| helm:18 | Thượng Thanh Quán | giá PC 2500 / web 1250 |
| helm:19 | Tinh Quán | giá PC 3200 / web 1600 |
| helm:20 | Ngũ lão quán | giá PC 4000 / web 2000 |
| helm:21 | Trúc Lạp | giá PC 100 / web 50 |
| helm:22 | Ngư Lạp | giá PC 300 / web 150 |
| helm:23 | Thẩm Lô Thảo Mão | giá PC 600 / web 300 |
| helm:24 | Chu Tao thảo Mão | giá PC 1000 / web 500 |
| helm:25 | Huyền Sa Diện Tráo | giá PC 1600 / web 800 |
| helm:26 | Thanh Sát diện tráo | giá PC 2400 / web 1200 |
| helm:27 | Nhân Bì Diện Tráo | giá PC 3500 / web 1750 |
| helm:28 | Ngũ Độc phát kết | giá PC 4800 / web 2400 |
| helm:29 | Bách Độc phát kết | giá PC 6400 / web 3200 |
| helm:30 | Tu La Phát kết | giá PC 8000 / web 4000 |
| helm:31 | Nho Cân | giá PC 120 / web 60 |
| helm:32 | Tiến Kiên Quán | giá PC 320 / web 160 |
| helm:33 | Việt Mỹ Quán | giá PC 750 / web 375 |
| helm:34 | Phi Yến Quán | giá PC 1200 / web 600 |
| helm:35 | Điêu Thiền Quán | giá PC 1800 / web 900 |
| helm:36 | Lang Tà Quán | giá PC 2500 / web 1250 |
| helm:37 | Anh Lạc Quán | giá PC 3700 / web 1850 |
| helm:38 | Tử Kim phát Quán | giá PC 5000 / web 2500 |
| helm:39 | Thất Bảo phát Quán | giá PC 6000 / web 3000 |
| helm:40 | Thông Thiên Phát Quán | giá PC 7500 / web 3750 |
| helm:41 | Đồng Khôi | giá PC 370 / web 185 |
| helm:42 | Bán Diện Khôi | giá PC 610 / web 305 |
| helm:43 | Song Diện Khôi | giá PC 1120 / web 560 |
| helm:44 | Thiết Khôi | giá PC 1800 / web 900 |
| helm:45 | Tinh Đồng Đầu Khôi | giá PC 2700 / web 1350 |
| helm:46 | Cang khôi | giá PC 3700 / web 1850 |
| helm:47 | Ngân Khôi | giá PC 5100 / web 2550 |
| helm:48 | Tinh Cang Khôi | giá PC 6500 / web 3250 |
| helm:49 | Kim Khôi | giá PC 8100 / web 4050 |
| helm:50 | Yểm Nhật khôi | giá PC 10000 / web 5000 |
| helm:51 | Phá Bố Cân | giá PC 60 / web 30 |
| helm:52 | Bát Phương Cân | giá PC 160 / web 80 |
| helm:53 | Tiêu Diêu Cân | giá PC 370 / web 185 |
| helm:54 | Lộ Thiên Cân | giá PC 600 / web 300 |
| helm:55 | Bạch Thực Hoàn | giá PC 900 / web 450 |
| helm:56 | Lưu Ly Hoàn | giá PC 1200 / web 600 |
| helm:57 | Song Tầng Lưu Ly Hoàn | giá PC 1800 / web 900 |
| helm:58 | Tín nhớa Hoàn | giá PC 2500 / web 1250 |
| helm:59 | Tình nhớa Hoàn | giá PC 3000 / web 1500 |
| helm:60 | Trích Tinh hoàn | giá PC 3700 / web 1850 |
| helm:61 | Bố Cân | giá PC 120 / web 60 |
| helm:62 | Bình Đỉnh Cân | giá PC 320 / web 160 |
| helm:63 | Bố Nhúng Cân | giá PC 750 / web 375 |
| helm:64 | Nhạn Vũ Cân | giá PC 1200 / web 600 |
| helm:65 | Y Tơ Phát Đái | giá PC 1800 / web 900 |
| helm:66 | Kim Tơ Quán | giá PC 2500 / web 1250 |
| helm:67 | Chu Khởi Quán | giá PC 3700 / web 1850 |
| helm:68 | Doanh Giác Mão | giá PC 5000 / web 2500 |
| helm:69 | Tàm Tơ Mão | giá PC 6000 / web 3000 |
| helm:70 | Ô Tàm Mão | giá PC 7500 / web 3750 |
| helm:71 | Thích Ni Mão | giá PC 100 / web 50 |
| helm:72 | Thích Ni Mão | giá PC 250 / web 125 |
| helm:73 | Thích Ni Mão | giá PC 500 / web 250 |
| helm:74 | Thích Ni Mão | giá PC 800 / web 400 |
| helm:75 | Thanh Mão | giá PC 1200 / web 600 |
| helm:76 | Thanh Anh Mão | giá PC 1800 / web 900 |
| helm:77 | Thiên Thanh Mão | giá PC 2500 / web 1250 |
| helm:78 | Xích ảnh phát Quán | giá PC 3200 / web 1600 |
| helm:79 | Vô Tướng Pháp Quán | giá PC 4000 / web 2000 |
| helm:80 | Quan Âm Phát Quán | giá PC 5000 / web 2500 |
| helm:81 | Ngân Thoa | giá PC 100 / web 50 |
| helm:82 | Ngân Liêm Thoa | giá PC 200 / web 100 |
| helm:83 | Ngân Liệm Thoa | giá PC 400 / web 200 |
| helm:84 | Ngân Hoàn Thoa | giá PC 700 / web 350 |
| helm:85 | Kim Thoa | giá PC 1000 / web 500 |
| helm:86 | Kim Hoàn Thoa | giá PC 1500 / web 750 |
| helm:87 | Kim Bộ Dao | giá PC 2000 / web 1000 |
| helm:88 | Phỉ Thúy Thoa | giá PC 2500 / web 1250 |
| helm:89 | Thái cực Quán | giá PC 3200 / web 1600 |
| helm:90 | Âm Dương Vô Cực quán | giá PC 4000 / web 2000 |
| helm:91 | BìTrụ | giá PC 100 / web 50 |
| helm:92 | Đồng Trụ | giá PC 300 / web 150 |
| helm:93 | Tinh Đồng Trụ | giá PC 600 / web 300 |
| helm:94 | Xích Đồn Bì Mão | giá PC 1000 / web 500 |
| helm:95 | Thú Cốt Trâm | giá PC 1600 / web 800 |
| helm:96 | Tử Cốt Trâm | giá PC 2400 / web 1200 |
| helm:97 | Huyền Cốt Trâm | giá PC 3500 / web 1750 |
| helm:98 | Hổ BìDiện Tráo | giá PC 4800 / web 2400 |
| helm:99 | Điêu Bì Diện Tráo | giá PC 6400 / web 3200 |
| helm:100 | Huyền Tê Diện Tráo | giá PC 8000 / web 4000 |
| helm:101 | Thô Thiết Đầu Hoàn | giá PC 120 / web 60 |
| helm:102 | Tế Thiết Đầu Hoàn | giá PC 320 / web 160 |
| helm:103 | Hoàng Đồng Đầu Hoàn | giá PC 750 / web 375 |
| helm:104 | Lục Ngọc Đầu Hoàn | giá PC 1200 / web 600 |
| helm:105 | Kê Vĩ Thoa | giá PC 1800 / web 900 |
| helm:106 | Anh vũ Thoa | giá PC 2500 / web 1250 |
| helm:107 | Bàn Xà Thoa | giá PC 3700 / web 1850 |
| helm:108 | Chu Sa Đầu Hoàn | giá PC 5000 / web 2500 |
| helm:109 | Minh Châu Đầu Hoàn | giá PC 6000 / web 3000 |
| helm:110 | Long Huyết Đầu hoàn | giá PC 7500 / web 3750 |
| helm:111 | Viên Mão | giá PC 370 / web 185 |
| helm:112 | Đường Mão | giá PC 610 / web 305 |
| helm:113 | Cân Quản Mão | giá PC 1120 / web 560 |
| helm:114 | Tỷ Giác Mão | giá PC 1800 / web 900 |
| helm:115 | Thanh Phụng Quán | giá PC 2700 / web 1350 |
| helm:116 | Kim Phụng Quán | giá PC 3700 / web 1850 |
| helm:117 | Song Phụng Triều Thiên Quán | giá PC 5100 / web 2550 |
| helm:118 | Phỉ Thúy Khôi | giá PC 6500 / web 3250 |
| helm:119 | Giải Trại Khôi | giá PC 8100 / web 4050 |
| helm:120 | Long Lân Khôi | giá PC 10000 / web 5000 |
| helm:121 | Bố Mão | giá PC 60 / web 30 |
| helm:122 | Viên Đỉnh Mão | giá PC 160 / web 80 |
| helm:123 | Phạm Văn Mão | giá PC 370 / web 185 |
| helm:124 | Thanh Văn Khôi | giá PC 600 / web 300 |
| helm:125 | Hồng Anh Thoa | giá PC 900 / web 450 |
| helm:126 | Xích Huyết Thoa | giá PC 1200 / web 600 |
| helm:127 | Lưu Ly Thoa | giá PC 1800 / web 900 |
| helm:128 | Lộc nhĩ Thoa | giá PC 2500 / web 1250 |
| helm:129 | Lam Tinh Thoa | giá PC 3000 / web 1500 |
| helm:130 | Thanh Tinh Thoa | giá PC 3700 / web 1850 |
| helm:131 | Hoàng Bố Phát Đái | giá PC 120 / web 60 |
| helm:132 | Hoàng Bố Phát Đái | giá PC 320 / web 160 |
| helm:133 | Hoàng Bố Phát Đái | giá PC 750 / web 375 |
| helm:134 | Hoàng Bố Phát Đái | giá PC 1200 / web 600 |
| helm:135 | Hoàng Đồng Phát Xoa | giá PC 1800 / web 900 |
| helm:136 | Hồng Mã Não Phát Xoa | giá PC 2500 / web 1250 |
| helm:137 | Thanh Lưu Ly Phát Xoa | giá PC 3700 / web 1850 |
| helm:138 | Huy Thủy Khôi | giá PC 5000 / web 2500 |
| helm:139 | Phụng Nhãn Khôi | giá PC 6000 / web 3000 |
| helm:140 | Kim Phụng Triển Sí | giá PC 7500 / web 3750 |
| ring:1 | Hoàng Ngọc Giới Chỉ | giá PC 300 / web 150 |
| ring:2 | Cảm Lãm Thạch Giới Chỉ | giá PC 1200 / web 600 |
| ring:3 | Phù Dung Thạch Giới Chỉ | giá PC 2700 / web 1350 |
| ring:4 | Phỉ Thúy Giới Chỉ | giá PC 4800 / web 2400 |
| ring:5 | Thúy Lựu Thạch Giới Chỉ | giá PC 7500 / web 3750 |
| ring:6 | Tổ Mẫu Lục Giới Chỉ | giá PC 10800 / web 5400 |
| ring:7 | Hải Lam Bảo Thạch Giới Chỉ | giá PC 14700 / web 7350 |
| ring:8 | Hồng Bảo Thạch Giới Chỉ | giá PC 19200 / web 9600 |
| ring:9 | Lam Bảo Thạch Giới Chỉ | giá PC 24300 / web 12150 |
| ring:10 | Toàn Thạch Giới Chỉ | giá PC 30000 / web 15000 |
| amulet:1 | Đồng Hạng Liên | giá PC 300 / web 150 |
| amulet:2 | Ngân Hạng Liên | giá PC 1200 / web 600 |
| amulet:3 | Kim Hạng Liên | giá PC 2700 / web 1350 |
| amulet:4 | Bạch Kim Hạng Liên | giá PC 4800 / web 2400 |
| amulet:5 | Ngọc Châu Hạng Liên | giá PC 7500 / web 3750 |
| amulet:6 | Lục Tùng Thạch Hạng Liên | giá PC 10800 / web 5400 |
| amulet:7 | Thủy Tinh Hạng Liên | giá PC 14700 / web 7350 |
| amulet:8 | Khổng Tước Thạch Hạng Liên | giá PC 19200 / web 9600 |
| amulet:9 | Trân Châu Hạng Liên | giá PC 24300 / web 12150 |
| amulet:10 | Toàn Thạch Hạng Liên | giá PC 30000 / web 15000 |
| amulet:11 | Lục Tùng Thạch Hộ Thân phù | giá PC 300 / web 150 |
| amulet:12 | San Hô Hộ Thân phù | giá PC 1200 / web 600 |
| amulet:13 | Miêu Nhãn Hộ Thân phù | giá PC 2700 / web 1350 |
| amulet:14 | Hổ Tình Hộ Thân phù | giá PC 4800 / web 2400 |
| amulet:15 | Thủy Tinh Hộ Thân phù | giá PC 7500 / web 3750 |
| amulet:16 | Hổ Phách Hộ Thân phù | giá PC 10800 / web 5400 |
| amulet:17 | Bạch Phỉ Thúy Hộ Thân phù | giá PC 14700 / web 7350 |
| amulet:18 | Hồng Phỉ Thúy Hộ Thân phù | giá PC 19200 / web 9600 |
| amulet:19 | Tử Phỉ Thúy Hộ Thân phù | giá PC 24300 / web 12150 |
| amulet:20 | Lục Phỉ Thúy Hộ Thân phù | giá PC 30000 / web 15000 |
| boot:1 | Thảo Ngoa | giá PC 70 / web 35 |
| boot:2 | Bố Ngoa | giá PC 260 / web 130 |
| boot:3 | Thiên tầng bố Ngoa | giá PC 650 / web 325 |
| boot:4 | Cát Ngoa | giá PC 1000 / web 500 |
| boot:5 | Thương Cát Ngoa | giá PC 1600 / web 800 |
| boot:6 | Bách Niên Thương Cát Ngoa | giá PC 2500 / web 1250 |
| boot:7 | Trĩ Vĩ Tống Ngoa | giá PC 3300 / web 1650 |
| boot:8 | Giao Ngoa | giá PC 3850 / web 1925 |
| boot:9 | Phong Vĩ Tống Ngoa | giá PC 5000 / web 2500 |
| boot:10 | Cửu Tiết Xương Vĩ Ngoa | giá PC 6400 / web 3200 |
| boot:11 | Ngưu Bì ngoa | giá PC 150 / web 75 |
| boot:12 | Tật Ngoa | giá PC 600 / web 300 |
| boot:13 | Ô Bì Ngoa | giá PC 1400 / web 700 |
| boot:14 | Đằng Mộng Ngoa | giá PC 2400 / web 1200 |
| boot:15 | Phi La Ngoa | giá PC 3600 / web 1800 |
| boot:16 | Lục Thúy Ngoa | giá PC 5000 / web 2500 |
| boot:17 | Hổ Bì Ngoa | giá PC 6500 / web 3250 |
| boot:18 | Tê Bì Ngoa | giá PC 9000 / web 4500 |
| boot:19 | Long Lân Ngoa | giá PC 12000 / web 6000 |
| boot:20 | Thiên Tàm Ngoa | giá PC 14500 / web 7250 |
| boot:21 | Tú Ngoa | giá PC 70 / web 35 |
| boot:22 | Lăng Tơ Ngoa | giá PC 260 / web 130 |
| boot:23 | Gấm hài | giá PC 650 / web 325 |
| boot:24 | Uyên Ương Ngoa | giá PC 1000 / web 500 |
| boot:25 | Toan Ngoa | giá PC 1600 / web 800 |
| boot:26 | Lâm Ngọc hài | giá PC 2500 / web 1250 |
| boot:27 | Liên Phong Ngoa | giá PC 3300 / web 1650 |
| boot:28 | Phạm Hồng Ngoa | giá PC 3850 / web 1925 |
| boot:29 | Bạch Chu ngoa | giá PC 5000 / web 2500 |
| boot:30 | Kim Lũ hài | giá PC 6400 / web 3200 |
| boot:31 | Lộc Bì ngoa | giá PC 150 / web 75 |
| boot:32 | Kỵ hài | giá PC 600 / web 300 |
| boot:33 | Ngân Đoạn ngoa | giá PC 1400 / web 700 |
| boot:34 | Phù Dung ngoa | giá PC 2400 / web 1200 |
| boot:35 | Hỏa Tường Ngoa | giá PC 3600 / web 1800 |
| boot:36 | Mục Vân ngoa | giá PC 5000 / web 2500 |
| boot:37 | Xương Hoàn ngoa | giá PC 6500 / web 3250 |
| boot:38 | Tuyết Doanh ngoa | giá PC 9000 / web 4500 |
| boot:39 | Sính Sa ngoa | giá PC 12000 / web 6000 |
| boot:40 | Phi Phụng Ngoa | giá PC 14500 / web 7250 |
| belt:1 | Ngưu Bì Yêu Đái | giá PC 50 / web 25 |
| belt:2 | Lang Bì Yêu Đái | giá PC 300 / web 150 |
| belt:3 | Ô Đằng Yêu Đái | giá PC 800 / web 400 |
| belt:4 | Mãng Bì Yêu Đái | giá PC 1800 / web 900 |
| belt:5 | Ngạc Bì Yêu Đái | giá PC 3000 / web 1500 |
| belt:6 | Tượng Bì Yêu Đái | giá PC 4500 / web 2250 |
| belt:7 | Sa Bì Yêu Đái | giá PC 5400 / web 2700 |
| belt:8 | Tê Giác Yêu Đái | giá PC 7000 / web 3500 |
| belt:9 | Long Lân Yêu Đái | giá PC 9500 / web 4750 |
| belt:10 | Thiên Tàm Yêu Đái | giá PC 12000 / web 6000 |
| belt:11 | Tinh Đồng Yêu Đái | giá PC 330 / web 165 |
| belt:12 | Tích Yêu Đái | giá PC 900 / web 450 |
| belt:13 | Hoàng Đồng Yêu Đái | giá PC 2400 / web 1200 |
| belt:14 | Thiết Yêu Đái | giá PC 3700 / web 1850 |
| belt:15 | Tinh Đồng Yêu Đái | giá PC 5400 / web 2700 |
| belt:16 | Ngân Yêu Đái | giá PC 7400 / web 3700 |
| belt:17 | Mật Ngân Yêu Đái | giá PC 9800 / web 4900 |
| belt:18 | Kim Yêu Đái | giá PC 14000 / web 7000 |
| belt:19 | Ô Ngân Yêu Đái | giá PC 17000 / web 8500 |
| belt:20 | Bạch Kim Yêu Đái | giá PC 20000 / web 10000 |
| cuff:1 | Thanh Đồng Thủ Trạc | giá PC 100 / web 50 |
| cuff:2 | Luyện Đồng Thủ Trạc | giá PC 300 / web 150 |
| cuff:3 | Tấn Thiết Hộ Uyển | giá PC 600 / web 300 |
| cuff:4 | Ngân Tơ Trạc | giá PC 1000 / web 500 |
| cuff:5 | Kim Tơ Trạc | giá PC 1800 / web 900 |
| cuff:6 | Bạch Ngọc Trạc | giá PC 2600 / web 1300 |
| cuff:7 | Phỉ Thúy Ngọc Trạc | giá PC 3600 / web 1800 |
| cuff:8 | Ôn Lương Ngọc TRạc | giá PC 4900 / web 2450 |
| cuff:9 | Băng Phách Hàn Ngọc Trạc | giá PC 6400 / web 3200 |
| cuff:10 | Long Phụng Huyết Ngọc Trạc | giá PC 8100 / web 4050 |
| cuff:11 | Ngưu Bì Hộ Uyển | giá PC 100 / web 50 |
| cuff:12 | Lang Bì Hộ Uyển | giá PC 300 / web 150 |
| cuff:13 | Ô Đằng Hộ Uyển | giá PC 600 / web 300 |
| cuff:14 | Mãng Bì Hộ Uyển | giá PC 1000 / web 500 |
| cuff:15 | Ngạc Bì Hộ Uyển | giá PC 1800 / web 900 |
| cuff:16 | Tượng Bì Hộ Uyển | giá PC 2600 / web 1300 |
| cuff:17 | Sa Bì Hộ Uyển | giá PC 3600 / web 1800 |
| cuff:18 | Tê Giác Hộ Uyển | giá PC 4900 / web 2450 |
| cuff:19 | Long Lân Hộ Uyển | giá PC 6400 / web 3200 |
| cuff:20 | Thiên Tàm Hộ Uyển | giá PC 8100 / web 4050 |
| pendant:1 | Huân Y Hương Nang | giá PC 100 / web 50 |
| pendant:2 | Mạt Lị Hương Nang | giá PC 400 / web 200 |
| pendant:3 | Nhũ Hương Hương Nang | giá PC 900 / web 450 |
| pendant:4 | Lan Hoa Hương Nang | giá PC 1600 / web 800 |
| pendant:5 | Hợp Hoan Hương Nang | giá PC 2500 / web 1250 |
| pendant:6 | Tử Tô Hương Nang | giá PC 3600 / web 1800 |
| pendant:7 | Trầm Đàn Hương Nang | giá PC 4900 / web 2450 |
| pendant:8 | Tiên Xạ Hương Nang | giá PC 6400 / web 3200 |
| pendant:9 | Già Nam Hương Nang | giá PC 8100 / web 4050 |
| pendant:10 | Long Tiên Hương Nang | giá PC 10000 / web 5000 |
| pendant:11 | Du Diên Ngọc Bội | giá PC 100 / web 50 |
| pendant:12 | Kinh Bạch Ngọc Bội | giá PC 400 / web 200 |
| pendant:13 | Đào Hoa Ngọc Bội | giá PC 900 / web 450 |
| pendant:14 | Mai Hoa  Ngọc Bội | giá PC 1600 / web 800 |
| pendant:15 | Ngũ Sắc Ngọc Bội | giá PC 2500 / web 1250 |
| pendant:16 | Thanh Ngọc Ngọc Bội | giá PC 3600 / web 1800 |
| pendant:17 | Bích Ngọc Ngọc Bội | giá PC 4900 / web 2450 |
| pendant:18 | Mặc Ngọc Ngọc Bội | giá PC 6400 / web 3200 |
| pendant:19 | Hoàng Ngọc Ngọc Bội | giá PC 8100 / web 4050 |
| pendant:20 | Dương Chi Bạch Ngọc | giá PC 10000 / web 5000 |
| horse:1 | Liệt Hoàng Mã | giá PC 2500 / web 5000 |
| horse:1 | Liệt Hoàng Mã | cơ bản PC [[null,null],50,10,-10] / web [10,50,10,-10] |
| horse:2 | Liệt Hoàng Mã | giá PC 2500 / web 5000 |
| horse:2 | Liệt Hoàng Mã | cơ bản PC [[null,null],50,10,-10] / web [10,50,10,-10] |
| horse:3 | Hoàng Mã | giá PC 5000 / web 10000 |
| horse:3 | Hoàng Mã | cơ bản PC [[null,null],100,20,-20] / web [20,100,20,-20] |
| horse:4 | Hoàng Mã | giá PC 5000 / web 10000 |
| horse:4 | Hoàng Mã | cơ bản PC [[null,null],100,20,-20] / web [20,100,20,-20] |
| horse:5 | Hoàng Phiêu | giá PC 10000 / web 20000 |
| horse:5 | Hoàng Phiêu | cơ bản PC [[null,null],200,50,-50] / web [30,200,50,-50] |
| horse:6 | Hoàng Phiêu | giá PC 10000 / web 20000 |
| horse:6 | Hoàng Phiêu | cơ bản PC [[null,null],200,50,-50] / web [30,200,50,-50] |
| horse:7 | Đại Uyển Hoàng Mã | giá PC 25000 / web 50000 |
| horse:7 | Đại Uyển Hoàng Mã | cơ bản PC [[null,null],500,100,-100] / web [40,500,100,-100] |
| horse:8 | Đại Uyển Hoàng Mã | giá PC 25000 / web 50000 |
| horse:8 | Đại Uyển Hoàng Mã | cơ bản PC [[null,null],500,100,-100] / web [40,500,100,-100] |
| horse:9 | Phi Hoàng | giá PC 50000 / web 100000 |
| horse:9 | Phi Hoàng | cơ bản PC [[null,null],1000,200,-200] / web [50,1000,200,-200] |
| horse:10 | Phi Hoàng | giá PC 50000 / web 100000 |
| horse:10 | Phi Hoàng | cơ bản PC [[null,null],1000,200,-200] / web [50,1000,200,-200] |
| horse:11 | Liệt Thanh Mã | giá PC 2500 / web 5000 |
| horse:11 | Liệt Thanh Mã | cơ bản PC [[null,null],50,5,-15] / web [10,50,5,-15] |
| horse:12 | Liệt Thanh Mã | giá PC 2500 / web 5000 |
| horse:12 | Liệt Thanh Mã | cơ bản PC [[null,null],50,5,-15] / web [10,50,5,-15] |
| horse:13 | Thanh Thông | giá PC 5000 / web 10000 |
| horse:13 | Thanh Thông | cơ bản PC [[null,null],100,10,-30] / web [20,100,10,-30] |
| horse:14 | Thanh Thông | giá PC 5000 / web 10000 |
| horse:14 | Thanh Thông | cơ bản PC [[null,null],100,10,-30] / web [20,100,10,-30] |
| horse:15 | Tử Lưu | giá PC 10000 / web 20000 |
| horse:15 | Tử Lưu | cơ bản PC [[null,null],200,20,-80] / web [30,200,20,-80] |
| horse:16 | Tử Lưu | giá PC 10000 / web 20000 |
| horse:16 | Tử Lưu | cơ bản PC [[null,null],200,20,-80] / web [30,200,20,-80] |
| horse:17 | Đại Uyển Thanh Mã | giá PC 25000 / web 50000 |
| horse:17 | Đại Uyển Thanh Mã | cơ bản PC [[null,null],500,50,-160] / web [40,500,50,-160] |
| horse:18 | Đại Uyển Thanh Mã | giá PC 25000 / web 50000 |
| horse:18 | Đại Uyển Thanh Mã | cơ bản PC [[null,null],500,50,-160] / web [40,500,50,-160] |
| horse:19 | Hoa Lưu | giá PC 50000 / web 100000 |
| horse:19 | Hoa Lưu | cơ bản PC [[null,null],1000,100,-320] / web [50,1000,100,-320] |
| horse:20 | Hoa Lưu | giá PC 50000 / web 100000 |
| horse:20 | Hoa Lưu | cơ bản PC [[null,null],1000,100,-320] / web [50,1000,100,-320] |
| horse:21 | Liệt Bạch Mã | giá PC 2500 / web 5000 |
| horse:21 | Liệt Bạch Mã | cơ bản PC [[null,null],50,5,-10] / web [20,50,5,-10] |
| horse:22 | Liệt Bạch Mã | giá PC 2500 / web 5000 |
| horse:22 | Liệt Bạch Mã | cơ bản PC [[null,null],50,5,-10] / web [20,50,5,-10] |
| horse:23 | Bạch Mã | giá PC 5000 / web 10000 |
| horse:23 | Bạch Mã | cơ bản PC [[null,null],100,10,-20] / web [30,100,10,-20] |
| horse:24 | Bạch Mã | giá PC 5000 / web 10000 |
| horse:24 | Bạch Mã | cơ bản PC [[null,null],100,10,-20] / web [30,100,10,-20] |
| horse:25 | Ngọc Hoa Thông | giá PC 10000 / web 20000 |
| horse:25 | Ngọc Hoa Thông | cơ bản PC [[null,null],200,20,-50] / web [40,200,20,-50] |
| horse:26 | Ngọc Hoa Thông | giá PC 10000 / web 20000 |
| horse:26 | Ngọc Hoa Thông | cơ bản PC [[null,null],200,20,-50] / web [40,200,20,-50] |
| horse:27 | Đại Uyển Bạch Mã | giá PC 25000 / web 50000 |
| horse:27 | Đại Uyển Bạch Mã | cơ bản PC [[null,null],500,50,-100] / web [50,500,50,-100] |
| horse:28 | Đại Uyển Bạch Mã | giá PC 25000 / web 50000 |
| horse:28 | Đại Uyển Bạch Mã | cơ bản PC [[null,null],500,50,-100] / web [50,500,50,-100] |
| horse:29 | Túc Sương | giá PC 50000 / web 100000 |
| horse:29 | Túc Sương | cơ bản PC [[null,null],1000,100,-200] / web [60,1000,100,-200] |
| horse:30 | Túc Sương | giá PC 50000 / web 100000 |
| horse:30 | Túc Sương | cơ bản PC [[null,null],1000,100,-200] / web [60,1000,100,-200] |
| horse:31 | Liệt Hắc Mã | giá PC 2500 / web 5000 |
| horse:31 | Liệt Hắc Mã | cơ bản PC [[null,null],50,5,-10] / web [10,50,5,-10] |
| horse:32 | Liệt Hắc Mã | giá PC 2500 / web 5000 |
| horse:32 | Liệt Hắc Mã | cơ bản PC [[null,null],50,5,-10] / web [10,50,5,-10] |
| horse:33 | Hắc Mã | giá PC 5000 / web 10000 |
| horse:33 | Hắc Mã | cơ bản PC [[null,null],100,10,-20] / web [20,100,10,-20] |
| horse:34 | Hắc Mã | giá PC 5000 / web 10000 |
| horse:34 | Hắc Mã | cơ bản PC [[null,null],100,10,-20] / web [20,100,10,-20] |
| horse:35 | Hắc Kỳ | giá PC 10000 / web 20000 |
| horse:35 | Hắc Kỳ | cơ bản PC [[null,null],200,20,-50] / web [30,200,20,-50] |
| horse:36 | Hắc Kỳ | giá PC 10000 / web 20000 |
| horse:36 | Hắc Kỳ | cơ bản PC [[null,null],200,20,-50] / web [30,200,20,-50] |
| horse:37 | Đại Uyển Hắc Mã | giá PC 25000 / web 50000 |
| horse:37 | Đại Uyển Hắc Mã | cơ bản PC [[null,null],500,50,-100] / web [40,500,50,-100] |
| horse:38 | Đại Uyển Hắc Mã | giá PC 25000 / web 50000 |
| horse:38 | Đại Uyển Hắc Mã | cơ bản PC [[null,null],500,50,-100] / web [40,500,50,-100] |
| horse:39 | Ô Chùy | giá PC 50000 / web 100000 |
| horse:39 | Ô Chùy | cơ bản PC [[null,null],1000,100,-200] / web [50,1000,100,-200] |
| horse:40 | Ô Chùy | giá PC 50000 / web 100000 |
| horse:40 | Ô Chùy | cơ bản PC [[null,null],1000,100,-200] / web [50,1000,100,-200] |
| horse:41 | Liệt Hồng Mã | giá PC 2500 / web 5000 |
| horse:41 | Liệt Hồng Mã | cơ bản PC [[null,null],50,10,-10] / web [10,50,10,-10] |
| horse:42 | Liệt Hồng Mã | giá PC 2500 / web 5000 |
| horse:42 | Liệt Hồng Mã | cơ bản PC [[null,null],50,10,-10] / web [10,50,10,-10] |
| horse:43 | Hồng Mã | giá PC 5000 / web 10000 |
| horse:43 | Hồng Mã | cơ bản PC [[null,null],100,20,-20] / web [20,100,20,-20] |
| horse:44 | Hồng Mã | giá PC 5000 / web 10000 |
| horse:44 | Hồng Mã | cơ bản PC [[null,null],100,20,-20] / web [20,100,20,-20] |
| horse:45 | Hồng Ly | giá PC 10000 / web 20000 |
| horse:45 | Hồng Ly | cơ bản PC [[null,null],200,40,-50] / web [30,200,40,-50] |
| horse:46 | Hồng Ly | giá PC 10000 / web 20000 |
| horse:46 | Hồng Ly | cơ bản PC [[null,null],200,40,-50] / web [30,200,40,-50] |
| horse:47 | Đại Uyển Hãn Huyết Mã | giá PC 25000 / web 50000 |
| horse:47 | Đại Uyển Hãn Huyết Mã | cơ bản PC [[null,null],500,100,-100] / web [40,500,100,-100] |
| horse:48 | Đại Uyển Hãn Huyết Mã | giá PC 25000 / web 50000 |
| horse:48 | Đại Uyển Hãn Huyết Mã | cơ bản PC [[null,null],500,100,-100] / web [40,500,100,-100] |
| horse:49 | Xích Ký | giá PC 50000 / web 100000 |
| horse:49 | Xích Ký | cơ bản PC [[null,null],1000,200,-200] / web [50,1000,200,-200] |
| horse:50 | Xích Ký | giá PC 50000 / web 100000 |
| horse:50 | Xích Ký | cơ bản PC [[null,null],1000,200,-200] / web [50,1000,200,-200] |
| horse:51 | Ô Vân Đạp Tuyết | giá PC 250000 / web 500000 |
| horse:51 | Ô Vân Đạp Tuyết | cơ bản PC [[null,null],1000,200,200] / web [80,1000,200,200] |
| horse:52 | Xích Thố | giá PC 250000 / web 500000 |
| horse:52 | Xích Thố | cơ bản PC [[null,null],1000,500,200] / web [80,1000,500,200] |
| horse:53 | Tuyệt ảnh | giá PC 250000 / web 500000 |
| horse:53 | Tuyệt ảnh | cơ bản PC [[null,null],1000,200,500] / web [80,1000,200,500] |
| horse:54 | Đích Lô | giá PC 250000 / web 500000 |
| horse:54 | Đích Lô | cơ bản PC [[null,null],1000,300,300] / web [80,1000,300,300] |
| horse:55 | Chiếu Dạ Ngọc Sư Tử | giá PC 250000 / web 500000 |
| horse:55 | Chiếu Dạ Ngọc Sư Tử | cơ bản PC [[null,null],1000,200,200] / web [100,1000,200,200] |
| horse:61 | Bôn Tiêu | giá PC 250000 / web 500000 |
| horse:61 | Bôn Tiêu | cơ bản PC [[null,null],1000,500,500,500] / web [100,1000,500,500] |
| horse:71 | Phiên Vũ | giá PC 250000 / web 500000 |
| horse:71 | Phiên Vũ | cơ bản PC [[null,null],1000,500,500,10,500,10] / web [100,1000,500,500,10] |
| horse:81 | Phi Vân | giá PC 50000 / web 100000 |
| horse:81 | Phi Vân | cơ bản PC [[null,null],1000,400,200] / web [100,1000,400,200] |
| horse:91 | Xích Long Câu | giá PC 250000 / web 500000 |
| horse:91 | Xích Long Câu | cơ bản PC [[null,null],1200,700,700,10,700,10] / web [100,1200,700,700,10] |
| horse:91 | Xích Long Câu | yêu cầu PC [10] / web [10,1] |
| horse:111 | Du Huy | giá PC 250000 / web 500000 |
| horse:111 | Du Huy | cơ bản PC [[null,null],1200,800,800,10,8] / web [100,1200,800,800,10,8] |
| horse:111 | Du Huy | yêu cầu PC [10] / web [10,1] |
| horse:131 | Siêu Quang | giá PC 250000 / web 500000 |
| horse:131 | Siêu Quang | cơ bản PC [[null,null],1000,500,500,10,500,10] / web [100,1000,500,500,10] |

## 2. Thuốc (so 100% 16 món `thuoc.json` với `settings\item\potion.txt`)

| Thuộc tính | Khớp | Tổng | Tỉ lệ |
|---|---|---|---|
| có dòng | 16 | 16 | 100.0% |
| tên | 16 | 16 | 100.0% |
| giá | 16 | 16 | 100.0% |
| cấp | 15 | 16 | 93.8% |
| trị hồi mỗi lần | 15 | 16 | 93.8% |

| Khoá | Tên PC | Lệch |
|---|---|---|
| potion:16 | Tam Hoa Tán | cấp PC 1 / web 3 |
| potion:16 | Tam Hoa Tán | hồi PC 50 / web null |

## 3. Cửa hàng NPC (dòng `buysell.txt` = mã Sale; hàng → `goods.txt`)

Tổng hàng PC ở các cửa hàng web có: 68; khớp cả món và giá 64 (94.1%); khác giá 0; web thiếu 4; web thừa 0.

| Sale | Số hàng PC | Số hàng web | Khớp | Khác giá | Thiếu | Thừa | Chi tiết (8 dòng đầu) |
|---|---|---|---|---|---|---|---|
| 37 | 18 | 18 | 18 | 0 | 0 | 0 |  |
| 38 | 33 | 31 | 31 | 0 | 2 | 0 | thiếu ?5/0/0/0/1\|0; thiếu ?6/1/401/0/1\|0 |
| 39 | 7 | 5 | 5 | 0 | 2 | 0 | thiếu potion:21\|; thiếu potion:22\| |
| 46 | 10 | 10 | 10 | 0 | 0 | 0 |  |

## 4. Bán đồ cho NPC

- Web `backend/src/api/do.js` `act=ban`: không còn giá cố định 20 — không theo giá món. PC: giá bán theo giá món (`settings\item\*.txt` cột giá; tỉ lệ bán lại do engine quyết, không có trong settings/script — **chưa kiểm chứng tỉ lệ**).
- Web `act=dung`: chỉ trừ 1 món, không có hiệu ứng ở máy chủ (hiệu ứng thuốc/bùa do client tự áp).
