# Luật máy chủ web — cái nào PC quy định, cái nào web tự chọn

Sinh bởi `tools/chuan-hoa/luat-web.mjs` ngày 2026-11-11. Nguồn đối chiếu: `server clone/server1/script` + `settings` (9366 tệp).

Cách đọc cột **trạng thái**:
- `pc-co` — tìm thấy tên tham số trong script/settings PC ⇒ có cơ sở từ PC.
- `pc-khong-thay` — khai là của PC nhưng **không tìm thấy** trong dữ liệu đang có ⇒ số web chọn.
- `web-chon` — PC không quy định (chống gian lận / thiết kế nhịp chơi web / client tự dùng).
- `CHUA-KHAI-BAO` — tham số mới chưa phân loại ⇒ **test `backend/test/luat.mjs` báo đỏ**.

Tổng: 74 tham số — {"pc-co":8,"web-chon":64,"pc-khong-thay":2}.

| Khoá | Giá trị | Trạng thái | Bằng chứng PC | Ghi chú |
|---|---|---|---|---|
| `sua.gia` | 1 | pc-co | script\item\repairitem.lua | giá sửa đồ theo giá món (engine: settings/item) |
| `sua.dong` | 1 | pc-co | script\item\repairitem.lua | số dòng xanh ảnh hưởng giá sửa |
| `vuKhi.gia` | [10 phần tử] | web-chon | — | MÁY CHỦ GỬI: [10 bậc] lấy từ gia-mon.json + tb-index.json (sửa đồ theo giá PC) |
| `uyThac` | {vangGiay,tiLe,gioNgay,gioMienPhi,gioMoiBch} | web-chon | — | 17/11/2026: máy chủ chốt ủy thác (uy-thac.js), công tắc `uy-thac` mặc định tắt — docs/UY-THAC |
| `dangNhap.xu` | [42 phần tử] | pc-khong-thay | script\event\prize\ui.lua | chỉ có script protocol UI phía client; BẢNG 42 ngày nằm trong engine -> số vẫn là web chọn |
| `dangNhap.phiTiep` | 5 | pc-khong-thay | script\event\prize\ui.lua | phí nhận lại từ đầu: engine, web chọn 5 xu |
| `ruongChuy` | 0 | web-chon | — | CLIENT: rương chuyển đồ client vẽ; server web không quy định |
| `ruongXanh` | {} | web-chon | — | CLIENT: rương xanh client vẽ; server web không quy định |
| `ruong` | {} | web-chon | — | CLIENT: cấu hình rương client vẽ; server web không quy định |
| `tienTrang` | {} | web-chon | — | CLIENT: tiền trang client đọc; server web không quy định |
| `choTroi` | {} | web-chon | — | CLIENT: chợ trời client đọc; server web không quy định |
| `thuongCap` | [0 phần tử] | web-chon | — | CLIENT: bảng thưởng theo cấp client đọc; server web không dùng |
| `tanThu` | {capDuoi:100,hoiSinhLuc:50,hoiNoiLuc:50,tocChay:30,khongO:[…]} | tin 44 + chủ dự án | — | 17/11/2026: vòng sáng tân thủ, máy chủ nới trần hồi; trừ PK/chiến trường — docs/NHOM-A |
| `tangIchDoi` | {toc:5,hoi:2,kn:5,moc:[2,4,6,8],toiDa:8} | tin 58–59, 85 | — | 17/11/2026: chỉ bản quái chung; máy chủ nhân EXP, nới trần hồi + tốc đánh — docs/NHOM-A |
| `quaiChung` | {} | web-chon | — | CLIENT: bãi quái chung — web chưa bật |
| `satThu` | {} | web-chon | — | CLIENT: cấu hình sát thủ client đọc; server web chưa có |
| `mua` | 60 | web-chon | — | CLIENT: hằng số 'mua' client đọc; server web không dùng |
| `mang` | 0 | web-chon | — | CLIENT: hằng số mang/trọng thương client đọc; server web không dùng |
| `voCong` | [10 phần tử] | web-chon | — | MÁY CHỦ GỬI (11/11/2026): danh sách phái có võ công, sinh từ skills.json qua backend/src/quai-vc.json |
| `quaiVoCong` | {} | web-chon | — | MÁY CHỦ GỬI: phai/chieu1x/chieu6x/capChieu/tanSuat/choangLoi từ backend/src/quai-vc.json (đổi số = sửa 1 tệp + deploy) |
| `banLai` | 0.25 | web-chon | — | MÁY CHỦ GỬI (11/11/2026): = GH.ban.heSo 0,25 — client hiển thị đúng tỉ lệ server trả (PC: engine) |
| `giaBan` | 20 | web-chon | — | MÁY CHỦ GỬI: = GH.ban.macDinh 20 (món không có giá PC) |
| `thieuCap` | 0 | web-chon | — | CLIENT: chênh cấp khi vào bãi (main.js); server web không chặn |
| `noiCong` | 0 | web-chon | — | CLIENT: nội công (chiêu) client đọc; server web không tính |
| `canBang` | {} | web-chon | — | CLIENT: cân bằng sát thương client đọc; server web không tính |
| `nhip.killNen` | 30 | web-chon | — | chống gian lận: PC không có |
| `nhip.killMoiGiay` | 5 | web-chon | — | chống gian lận: PC không có |
| `nhip.giayToiDa` | 120 | web-chon | — | chống gian lận: PC không có |
| `nhip.giayLanDau` | 30 | web-chon | — | chống gian lận: PC không có |
| `nhip.vuotCapQuai` | 10 | web-chon | — | chống gian lận: PC không có |
| `nhip.tiLeDacBiet` | 0.25 | web-chon | — | chống gian lận: PC không có |
| `nhip.dacBietNen` | 3 | web-chon | — | chống gian lận: PC không có |
| `exp.killNen` | 150 | web-chon | — | nhịp lên cấp: thiết kế web (1 quái = 1/(killNen+killMoiCap×cấp) thanh EXP) |
| `exp.killMoiCap` | 12 | web-chon | — | như trên |
| `roi.tiLe` | 0.04 | pc-co | settings\droprate\boss\aotianjiangjundroprate.ini | settings/droprate/*.ini [Main] MoneyRate=4 (cách chia lượt trong engine) |
| `roi.heSo` | 50 | pc-co | settings\droprate\boss\aotianjiangjundroprate.ini | MoneyScale=50; công thức lượng/kill là web chọn |
| `roi.bien` | 0.5 | pc-co | settings\droprate\boss\aotianjiangjundroprate.ini | biên ngẫu nhiên: web chọn |
| `roi.trangBi.bat` | 1 | web-chon | — | công tắc rơi trang bị (web chọn) |
| `roi.trangBi.lechCap` | 3 | pc-co | settings\droprate\boss\aotianjiangjundroprate.ini | tầng cấp món: engine (MinItemLevel*Scale) -> web chọn |
| `roi.trangBi.xanh` | 0.15 | pc-co | settings\droprate\boss\aotianjiangjundroprate.ini | tỉ lệ món xanh: engine -> web chọn 0,15 |
| `roi.trangBi.soDong` | [2 phần tử] | pc-co | settings\droprate\boss\aotianjiangjundroprate.ini | số dòng xanh: engine -> web chọn 1–3 |
| `ban.heSo` | 0.25 | web-chon | — | bán đồ cho NPC: tỉ lệ thu lại nằm trong engine, web chọn 25% |
| `ban.macDinh` | 20 | web-chon | — | món không có giá PC (ms/qk): giữ mức cũ 20 lượng |
| `pvp.heSoChieu` | 2.5 | web-chon | — | MÁY CHỦ TÍNH SÁT THƯƠNG PvP (11/11/2026): hệ số đòn chiêu — web chọn (PC không có mô hình này) |
| `pvp.heSoThuong` | 1 | web-chon | — | hệ số đòn thường trong sát thương PvP — web chọn |
| `pvp.crit` | 2 | web-chon | — | hệ số chí mạng trong sát thương PvP — web chọn |
| `pvp.lechCanhBao` | 0.4 | web-chon | — | ngưỡng lệch giữa số client khai và số server tính để ghi canh_bao — web chọn |
| `pvp.lechBoDon` | 3 | web-chon | — | client khai quá gấp ngần này lần số server → BỎ đòn (chống khai khống) — web chọn |
| `pve.donMoiGiay` | 2.5 | web-chon | — | MAY CHỦ ƯỚC LƯỢNG SÁT THƯƠNG PvE (11/11/2026): số đòn mỗi giây — web chọn (engine PC tính phía client) |
| `pve.heSoChieu` | 60 | web-chon | — | hệ số chiêu khi ước lượng sát thương PvE (chiêu đánh nhiều con) — web chọn |
| `pve.dungSai` | 1.5 | web-chon | — | dung sai cộng thêm vào ngân sách sát thương PvE (0,5 = +50%) — web chọn |
| `pve.giayNen` | 30 | web-chon | — | số giây tối thiểu dùng để tính ngân sách mỗi nhịp (nhịp dồn dập vẫn có mức nền) — web chọn |
| `pve.hpMin` | 0.5 | web-chon | — | máu quái client khai thấp hơn ngần này lần bảng máy chủ → bỏ kill — web chọn |
| `pve.hpMax` | 5 | web-chon | — | máu quái client khai cao hơn ngần này lần bảng máy chủ → bỏ kill — web chọn |
| `pve.datToiDa` | 200 | web-chon | — | số món tối đa giữ trong danh sách 'trên đất' của nhân vật (hero.dat) — web chọn |
| `pve.datPhut` | 15 | web-chon | — | món trên đất tự mất sau ngần này phút (dọn rác) — web chọn |
| `btg.mauNhan` | 1 | web-chon | — | TRÙM THẾ GIỚI (11/11/2026): hệ số máu so với quái mẫu cấp 95 (PC đã 12 triệu nên 1) — web chọn |
| `btg.hoiPhut` | 120 | web-chon | — | số phút hồi sinh sau khi trùm chết — web chọn |
| `btg.expPct` | 0.03 | web-chon | — | phần nhu cầu cấp thưởng cho người hạng 1 (0,03 = 3%) — web chọn |
| `btg.gioToiDa` | 3 | web-chon | — | số giờ tối đa một trùm tồn tại trước khi thay — web chọn |
| `btg.tranBoi` | 50 | web-chon | — | mỗi gói sát thương 250 ms chỉ nhận tối đa (đòn crit) × hệ số này — web chọn |
| `diChuyen.pxGiay` | 600 | web-chon | — | MÁY CHỦ KIỂM DI CHUYỂN (11/11/2026): tốc chạy nền px/giây — web chọn (engine PC không có mô hình server) |
| `diChuyen.bien` | 2 | web-chon | — | hệ số nới cho mạng chậm/lag trước khi kéo về — web chọn |
| `diChuyen.dungSai` | 400 | web-chon | — | dung sai cộng thêm mỗi lần kiểm (px) — web chọn |
| `luu.capNen` | 5 | web-chon | — | chống gian lận khi client lưu nhân vật: PC không có |
| `luu.capMoiPhut` | 4 | web-chon | — | chống gian lận khi client lưu nhân vật: PC không có |
| `luu.phutToiDa` | 60 | web-chon | — | chống gian lận khi client lưu nhân vật: PC không có |
| `luu.capToiDa` | 200 | web-chon | — | chống gian lận khi client lưu nhân vật: PC không có |
| `luu.vangCanhBao` | 10000000 | web-chon | — | cảnh báo vàng tăng bất thường: PC không có |
| `phong.mucMau` | 0.25 | web-chon | — | chặn sát thương phòng WS (theo % máu): PC không có |
| `phong.mucToiThieu` | 100000 | web-chon | — | ngưỡng sát thương tối thiểu phòng WS: PC không có |
| `phong.moiGiay` | 1500000 | web-chon | — | ngân sách sát thương mỗi giây phòng WS: PC không có |
| `phong.bungNo` | 3000000 | web-chon | — | ngưỡng 'bùng nổ' sát thương phòng WS: PC không có |
| `nhatKyCachMs` | 60000 | web-chon | — | giãn cách ghi nhat_ky (chống spam log): PC không có |
