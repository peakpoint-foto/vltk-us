// Hằng số luật ủy thác (uy-thac.js dùng; util.js gửi cho client qua luat.uyThac) — file nhỏ để util.js không kéo cả module mô phỏng.
export const UT = Object.freeze({
  vangGiay: 90,        // vắng quá số giây này thì ủy thác (cũng là số client đọc: luat.uyThac.vangGiay)
  tiLe: 0.3,           // thưởng = 30 % tốc độ giết thật (chốt 17/11 sau audit kinh tế)
  gioNgay: 6,          // trần giờ ủy thác mỗi ngày (miễn phí + Bạch Câu Hoàn)
  gioMienPhi: 2,       // giờ miễn phí mỗi ngày
  gioMoiBch: 4,        // mỗi viên Bạch Câu Hoàn Đặc Biệt
  tocToiDa: 2,         // kill/giây tối đa khi đo (trần chống đo khống)
  doToiThieuKill: 30,  // phải có từng ấy kill và ít nhất doToiThieuGiay giây tự đánh mới coi bãi là "đã đo"
  doToiThieuGiay: 60,
  nhipLienTuc: 20,     // một nhịp cách nhịp trước quá số giây này không tính vào mẫu đo (nghỉ giữa chừng)
  doGiuToiDa: 7200,    // mẫu đo giữ tối đa ~2 giờ (quá thì chia đôi) để theo kịp thay đổi trang bị / cấp
  tinhAnh: 50,         // client giupdo.js: tinh anh khoảng 50 con, thủ lĩnh khoảng 250 con
  thuLinh: 250,
  giuToiDa: 30,        // số món liệt kê trong biên nhận
  killMoiLuot: 2000,   // trần số kill chốt trong một nhịp (chia lô, phần dư để nhịp sau)
  killNgay: 4000,      // trần cứng số kill ủy thác mỗi ngày
});
