// Bảng phát sinh sau schema.sql: tạo khi cần (CREATE TABLE IF NOT EXISTS) nên deploy không phải chạy SQL tay.
const CAU_LENH = [
  "CREATE TABLE IF NOT EXISTS nhat_ky (id INTEGER PRIMARY KEY AUTOINCREMENT, boi TEXT, viec TEXT, chi_tiet TEXT, luc TEXT)",
  "CREATE INDEX IF NOT EXISTS nhat_ky_luc ON nhat_ky(luc)",
  "CREATE TABLE IF NOT EXISTS ma_qua (id INTEGER PRIMARY KEY AUTOINCREMENT, ma TEXT, toi_da INTEGER DEFAULT 1, da_dung INTEGER DEFAULT 0, ngay TEXT, tien INTEGER DEFAULT 0, xu INTEGER DEFAULT 0, boi TEXT, luc TEXT)",
  // phần mở rộng của mã quà: món, lời nhắn, hạn (ms), trạng thái tắt
  "CREATE TABLE IF NOT EXISTS ma_qua_ct (ma TEXT PRIMARY KEY, mon TEXT, loi TEXT, het INTEGER DEFAULT 0, tat INTEGER DEFAULT 0)",
  // mỗi tài khoản dùng một mã đúng một lần
  "CREATE TABLE IF NOT EXISTS ma_qua_dung (ma TEXT NOT NULL, user_id INTEGER NOT NULL, slot INTEGER, ten TEXT, nv TEXT, luc TEXT, PRIMARY KEY (ma, user_id))",
  // cấu hình máy chủ dạng khoá → JSON (ghim chat, bảo trì)
  "CREATE TABLE IF NOT EXISTS cau_hinh (khoa TEXT PRIMARY KEY, gia TEXT)",
  "CREATE TABLE IF NOT EXISTS thong_bao (id INTEGER PRIMARY KEY AUTOINCREMENT, chu TEXT, boi TEXT, luc TEXT)",
  // Người đang chơi (task 16): mỗi tài khoản một dòng, /api/nhip cập nhật tối đa 1 lần/phút.
  "CREATE TABLE IF NOT EXISTS online (user_id INTEGER PRIMARY KEY, ten TEXT, zone INTEGER, slot INTEGER, luc TEXT, c INTEGER NOT NULL DEFAULT 0)",
  // Số liệu vận hành (task 15): mẫu tốc độ giết quái, ghi theo lô từ /api/nhip.
  "CREATE TABLE IF NOT EXISTS so_nhip (id INTEGER PRIMARY KEY AUTOINCREMENT, ngay TEXT, phut INTEGER, user_id INTEGER, ten TEXT, zone INTEGER, giay REAL, kill INTEGER, cat INTEGER, cap INTEGER, vang REAL, luc TEXT)",
  "CREATE INDEX IF NOT EXISTS so_nhip_ngay ON so_nhip (ngay, zone)",
  // Cảnh báo gian lận (task 16): mỗi dòng là một lần chạm ngưỡng, cùng nội dung với nhat_ky nhưng để bảng quản trị đọc nhanh.
  "CREATE TABLE IF NOT EXISTS canh_bao (id INTEGER PRIMARY KEY AUTOINCREMENT, ten TEXT, loai TEXT, chi_tiet TEXT, luc TEXT)",
  "CREATE INDEX IF NOT EXISTS canh_bao_luc ON canh_bao (luc)",
  // Khoá tài khoản (đã có trên D1 thật, khai ở đây để deploy mới không thiếu bảng)
  "CREATE TABLE IF NOT EXISTS khoa_tk (user_id INTEGER PRIMARY KEY, den TEXT, ly_do TEXT, boi TEXT, luc TEXT)",
  // Thưởng đăng nhập liên tục 42 ngày (api/thuongdn.js): n = ngày kế tiếp có thể nhận (43 = đã đủ), da = ngày đã nhận
  "CREATE TABLE IF NOT EXISTS thuong_dn (user_id INTEGER PRIMARY KEY, n INTEGER DEFAULT 1, da TEXT, luc TEXT)",
  // Mật mã rương chứa đồ (băm PBKDF2, không nằm trong characters.data để không lộ ra client): api/do.js + kho.js
  "CREATE TABLE IF NOT EXISTS ruong_mk (user_id INTEGER NOT NULL, slot INTEGER NOT NULL, muoi TEXT, bam TEXT, sai INTEGER DEFAULT 0, cho_den INTEGER DEFAULT 0, luc TEXT, PRIMARY KEY (user_id, slot))",
  // ---- F0(c) 16 tính năng nhỏ (11/11/2026): cùng nội dung với portal/migrations/0004_tinh_nang_nho.sql
  // F7: lịch sử giao dịch của chính người chơi (giao dịch tay + chợ trời)
  "CREATE TABLE IF NOT EXISTS lich_su_gd (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, slot INTEGER, ten TEXT, loai TEXT, chi_tiet TEXT, tien INTEGER DEFAULT 0, luc TEXT)",
  "CREATE INDEX IF NOT EXISTS lich_su_gd_nguoi ON lich_su_gd (user_id, id)",
  // F14: bạn bè (mỗi chiều một dòng, tối đa 50 dòng/người — kiểm ở code)
  "CREATE TABLE IF NOT EXISTS ban_be (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, slot INTEGER, ban_user_id INTEGER, ban_slot INTEGER, ban_ten TEXT, luc TEXT, UNIQUE (user_id, slot, ban_user_id))",
  // F15: lời nhắn ngoại tuyến (<= 100 ký tự, 10 tin/giờ, giữ 7 ngày — kiểm ở code)
  "CREATE TABLE IF NOT EXISTS loi_nhan (id INTEGER PRIMARY KEY AUTOINCREMENT, tu_user_id INTEGER, tu_ten TEXT, den_user_id INTEGER, den_ten TEXT, chu TEXT, doc INTEGER DEFAULT 0, luc TEXT)",
  "CREATE INDEX IF NOT EXISTS loi_nhan_hop ON loi_nhan (den_user_id, id)",
  // F13: tố cáo người chơi (tối đa 5/ngày/người — kiểm ở code)
  "CREATE TABLE IF NOT EXISTS to_cao (id INTEGER PRIMARY KEY AUTOINCREMENT, tu_user_id INTEGER, tu_ten TEXT, bi_ten TEXT, loai TEXT, noi_dung TEXT, ngay INTEGER, trang_thai TEXT DEFAULT 'moi', boi TEXT, luc TEXT)",
  "CREATE INDEX IF NOT EXISTS to_cao_ngay ON to_cao (ngay, trang_thai)",
  // A: báo lỗi trong game (12/11) — người chơi gửi, quản trị đọc; không có luồng trả lời
  "CREATE TABLE IF NOT EXISTS bao_loi (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, tai_khoan TEXT, ten_nv TEXT, slot INTEGER, loai TEXT, noi_dung TEXT, map_id INTEGER, x INTEGER, y INTEGER, thiet_bi TEXT, ban_dung TEXT, trang_thai TEXT DEFAULT 'moi', boi TEXT, luc TEXT)",
  "CREATE INDEX IF NOT EXISTS bao_loi_trang_thai ON bao_loi (trang_thai, id)",
  // F16: điểm danh hằng ngày (ngay = ngày VN dạng 20261111 do máy chủ tính; chuoi = số ngày liền nhau)
  "CREATE TABLE IF NOT EXISTS diem_danh (user_id INTEGER NOT NULL, slot INTEGER NOT NULL, ngay INTEGER NOT NULL, chuoi INTEGER DEFAULT 1, thuong TEXT, luc TEXT, PRIMARY KEY (user_id, slot, ngay))",
  // F8: thông báo hệ thống hẹn giờ (phát khi tới luc_phat)
  "CREATE TABLE IF NOT EXISTS thong_bao_hen (id INTEGER PRIMARY KEY AUTOINCREMENT, chu TEXT, luc_phat TEXT, boi TEXT, phat INTEGER DEFAULT 0, luc TEXT)",
  "CREATE INDEX IF NOT EXISTS thong_bao_hen_gio ON thong_bao_hen (phat, luc_phat)",
  // F0(d): giới hạn tốc độ dùng chung theo (người dùng, việc) — backend/src/gioihan-viec.js
  "CREATE TABLE IF NOT EXISTS gioi_han_viec (user_id INTEGER NOT NULL, viec TEXT NOT NULL, cua INTEGER NOT NULL, dem INTEGER DEFAULT 0, PRIMARY KEY (user_id, viec, cua))",
  // G6: kết nối WebSocket đang mở (giới hạn 3/tài khoản)
  "CREATE TABLE IF NOT EXISTS ws_so (user_id INTEGER NOT NULL, sock TEXT NOT NULL, het INTEGER NOT NULL, PRIMARY KEY (user_id, sock))",
  "CREATE INDEX IF NOT EXISTS ws_so_het ON ws_so (het)",
  // cụm 3 (12/11): bang hội người chơi + báo danh công thành (backend/src/api/bang.js, congthanh.js)
  "CREATE TABLE IF NOT EXISTS bang_hoi (id INTEGER PRIMARY KEY AUTOINCREMENT, ten TEXT NOT NULL, chu_uid INTEGER, chu_slot INTEGER, chu_ten TEXT, chuc_danh TEXT, phe INTEGER DEFAULT 0, bots TEXT DEFAULT '[]', luc TEXT)",
  "CREATE TABLE IF NOT EXISTS bang_vien (user_id INTEGER NOT NULL, slot INTEGER NOT NULL, bang_id INTEGER NOT NULL, ten TEXT, lvl INTEGER DEFAULT 1, chuc INTEGER DEFAULT 0, luc TEXT, PRIMARY KEY (user_id, slot))",
  "CREATE INDEX IF NOT EXISTS bang_vien_bang ON bang_vien (bang_id)",
  "CREATE TABLE IF NOT EXISTS cong_thanh_tt (id INTEGER PRIMARY KEY, du_lieu TEXT)",
];

let xong = null;
// Bảng đã tồn tại trên D1 từ trước thì CREATE TABLE IF NOT EXISTS không thêm cột mới -> ALTER riêng.
// (vòng 6: so_nhip.vang = tiền rơi trong nhịp, để đo GH.roi)
async function themCot(env) {
  try { await env.DB.prepare("ALTER TABLE so_nhip ADD COLUMN vang REAL").run(); } catch { /* đã có cột */ }
}
export function damBaoBang(env) {
  if (!xong) xong = (async () => {
    await env.DB.batch(CAU_LENH.map((s) => env.DB.prepare(s)));
    await themCot(env);
  })().catch((e) => { xong = null; throw e; });
  return xong;
}
