# Ủy thác + Bạch Câu Hoàn (17/11/2026)

Máy chủ cày thay khi nhân vật đang **tự đánh** ở bãi luyện công mà vắng mặt quá **90 giây**. Công tắc `uy-thac` (quản trị → Công tắc) **mặc định TẮT**; bật ở staging để QA.

## Luật (Q&A 16–17/11)
- **Bãi:** 38 bãi luyện công (travel-catalog `chính`/`phụ`). Bãi chung tính như bãi riêng (không +10 %). Không phó bản, thuyền, thành, hoạt động.
- **Kích hoạt:** nhịp `/api/nhip` cuối có `s.auto = 1` ở bãi luyện công; nhịp sau cách ≥ 90 s → chốt **một biên nhận** (`hero.srv.ut.dang` về 0). Thoát game (`s:null`) không đổi mốc.
- **Tốc độ:** đo từ **kill máy chủ đã chấp nhận** khi đang tự đánh, nhịp liên tục (≤ 20 s), không có tăng ích (`hero.srv.ut.toc[bãi] = [kill, giây]`, giữ ~2 giờ, trần 2 kill/giây). Bãi đã đo khi ≥ 30 kill và ≥ 60 giây. Chỉ dùng mẫu **đúng bãi đích**; chưa đo bãi đó → không ủy thác, báo lý do (không trừ giờ). Bãi có quái vượt cấp nhân vật quá 20 (như `/api/nhip`) → chặn, không thưởng, không trừ giờ.
- **Thưởng = 30 %** số kill đo được (chốt 17/11 sau audit kinh tế). Quái chọn theo `native-spawns` của bãi; kinh nghiệm, tiền, rơi đồ dùng đúng hàm của `/api/nhip` (`drop-weighted`, `trangbi`). Tinh anh mỗi 50 con, thủ lĩnh mỗi 250 con (số lấy từ trang trợ giúp client). Đồ **nhặt theo thẻ Nhặt đồ** của Trợ Thủ (`hero.auto.nhat`); túi đầy: trang bị/thuốc **bán** (giá `gia-ban-mon.js`), đồ đặc biệt bị bỏ (đếm vào "bỏ qua"). Không tốn thuốc, không chết, không độ luyện, không Tiên Thảo Lộ.
- **Giờ:** 2 giờ/ngày miễn phí (0 giờ VN tính lại); **Bạch Câu Hoàn Đặc Biệt `ms:1157` chỉ cộng giờ** (+4 giờ/viên, vẫn 30 %, `hero.bch` giây, máy chủ giữ, giờ dư giữ qua ngày); dùng giờ miễn phí trước; tổng tối đa 6 giờ/ngày.
- **Trần chống lạm phát:** tối đa 2.000 kill mỗi lượt chốt (phần dư để nhịp sau) và 4.000 kill/ngày.
- Mô tả vật phẩm đã sửa: bỏ câu "kinh nghiệm gấp 2 lần…" (không có trong luật đã chốt).

## Chạm tới
`backend/src/uy-thac.js` (+ `uy-thac-luat.js` hằng số, `gia-ban-mon.js` giá bán dùng chung với `api/do.js`), móc ở `api/nhip.js` (chốt đầu nhịp, đo + đánh dấu cuối nhịp, trả `uyThac`), `vat-dung.js` (`bch`), `api/quantri.js` (`quan-tri/uy-thac` cho công cụ thử), `congtac.js` (công tắc mặc định tắt), client `main.js baoUyThac` + `giupdo.js`.

## Giới hạn / ghi chú
- Chưa tính tăng ích tổ đội (mục 5 sẽ gọi `ghiMau({tangIch:true})` để loại mẫu).
- Sự kiện tháng (`roiSuKien`), boss/tinh anh theo số đếm thật của client không mô phỏng; Tiên Thảo Lộ không nhân kinh nghiệm ủy thác.
- Số tinh anh/thủ lĩnh (50/250) là số trong trợ giúp client, chưa có nguồn máy chủ khác.
- Test: `backend/test/uy-thac.mjs` (13), `backend/test/uy-thac-nhip.mjs` (11, qua `index.js` thật + D1 shim).
