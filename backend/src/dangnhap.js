// Thưởng đăng nhập liên tục 42 ngày (client: khung loginprize — windows.js `_lpFill`, gọi Net.thuongDN).
// Hợp đồng client:
//   POST /api/thuong-dn { o, ...b }
//     b = {}                 -> xem: trả { tt: { n, da } } (n = ngày kế tiếp 1..42, 43 = đã đủ 42; da = 1 nếu hôm nay đã nhận)
//     b = { nhan: i }        -> nhận thưởng ngày i (chỉ đúng ngày kế tiếp, mỗi ngày một lần)
//     b = { chon: "tra" }    -> trả phí để nhận lại từ đầu (đủ 42 ngày)
//     b = { chon: "lai" }    -> bắt đầu lại từ ngày 1 (không phí)
//   Trả thêm { nv } để client applyServer, { msg } để hiện tin, { hoi: 1 } khi đã đủ 42 ngày.
export const SO_NGAY = 42;
// BẢNG THƯỞNG LÀ SỐ WEB TỰ CHỌN — không có trong dữ liệu máy chủ PC đang có:
//   • script/event/prize/ui.lua chỉ là giao thức UI phía client (MODEL_GAMECLIENT == 1),
//   • script/global/login.lua không có bảng thưởng đăng nhập,
//   • settings/ không có file cấu hình thưởng đăng nhập (chỉ có prize của nhiệm vụ/sự kiện khác).
// Phần thưởng 42 ngày của PC nằm trong engine (protocol LoginPrize), không đọc được từ script.
// Muốn đổi: sửa XU/PHI_TIEP dưới đây rồi deploy (một chỗ, client lấy qua svInfo().luat.dangNhap).
export const PHI_TIEP = 5;                        // xu trả để nhận lại từ đầu (web chọn)
export const XU = Array.from({ length: SO_NGAY }, (_, i) => 20 + 5 * i);   // web chọn: ngày 1 = 20 … ngày 42 = 225 xu

// Chuẩn hoá trạng thái theo ngày: đứt chuỗi (nghỉ quá 1 ngày) thì về ngày 1.
// n = ngày kế tiếp có thể nhận (1..42); 43 = đã nhận đủ 42 ngày.
export function trangThai({ n, da }, homNay, homQua) {
  let ngay = Math.max(1, Math.min(SO_NGAY + 1, Number(n) || 1));
  let daNgay = String(da || "");
  if (daNgay && daNgay !== homNay && daNgay !== homQua) { ngay = 1; daNgay = ""; }   // nghỉ quá 1 ngày: chuỗi đứt
  return { n: ngay, da: daNgay, daHomNay: daNgay === homNay };
}
