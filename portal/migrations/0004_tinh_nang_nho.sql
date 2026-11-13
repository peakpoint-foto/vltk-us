-- F0(c): bảng cho 16 tính năng nhỏ (11/11/2026). Chạy MỘT lần, an toàn chạy lại:
--   npx wrangler d1 execute vltk-web --remote --file=portal/migrations/0004_tinh_nang_nho.sql
-- Cùng nội dung được khai ở backend/src/schema.js (CAU_LENH, tự tạo khi deploy) và backend/schema.sql
-- (bộ test d1shim đọc tệp này). Sửa một chỗ thì sửa cả ba.

-- F7: lịch sử giao dịch của chính người chơi (giao dịch tay + chợ trời). chi_tiet = JSON mô tả ngắn.
CREATE TABLE IF NOT EXISTS lich_su_gd (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, slot INTEGER, ten TEXT, loai TEXT, chi_tiet TEXT, tien INTEGER DEFAULT 0, luc TEXT);
CREATE INDEX IF NOT EXISTS lich_su_gd_nguoi ON lich_su_gd (user_id, id);

-- F14: bạn bè (mỗi chiều một dòng, tối đa 50 dòng/người — giới hạn kiểm ở code).
CREATE TABLE IF NOT EXISTS ban_be (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, slot INTEGER, ban_user_id INTEGER, ban_slot INTEGER, ban_ten TEXT, luc TEXT, UNIQUE (user_id, slot, ban_user_id));

-- F15: lời nhắn ngoại tuyến (<= 100 ký tự, 10 tin/giờ, giữ 7 ngày — kiểm ở code).
CREATE TABLE IF NOT EXISTS loi_nhan (id INTEGER PRIMARY KEY AUTOINCREMENT, tu_user_id INTEGER, tu_ten TEXT, den_user_id INTEGER, den_ten TEXT, chu TEXT, doc INTEGER DEFAULT 0, luc TEXT);
CREATE INDEX IF NOT EXISTS loi_nhan_hop ON loi_nhan (den_user_id, id);

-- F13: tố cáo người chơi (tối đa 5/ngày/người — kiểm ở code; quản trị xem qua /api/quan-tri).
CREATE TABLE IF NOT EXISTS to_cao (id INTEGER PRIMARY KEY AUTOINCREMENT, tu_user_id INTEGER, tu_ten TEXT, bi_ten TEXT, loai TEXT, noi_dung TEXT, ngay INTEGER, trang_thai TEXT DEFAULT 'moi', boi TEXT, luc TEXT);
CREATE INDEX IF NOT EXISTS to_cao_ngay ON to_cao (ngay, trang_thai);

-- F16: điểm danh hằng ngày. ngay = ngày VN dạng số (20261111) do máy chủ tính; chuoi = số ngày liền nhau.
CREATE TABLE IF NOT EXISTS diem_danh (user_id INTEGER NOT NULL, slot INTEGER NOT NULL, ngay INTEGER NOT NULL, chuoi INTEGER DEFAULT 1, thuong TEXT, luc TEXT, PRIMARY KEY (user_id, slot, ngay));

-- F8: thông báo hệ thống hẹn giờ (quản trị tạo; nhịp phát khi tới luc_phat, phat = 1 sau khi phát).
CREATE TABLE IF NOT EXISTS thong_bao_hen (id INTEGER PRIMARY KEY AUTOINCREMENT, chu TEXT, luc_phat TEXT, boi TEXT, phat INTEGER DEFAULT 0, luc TEXT);
CREATE INDEX IF NOT EXISTS thong_bao_hen_gio ON thong_bao_hen (phat, luc_phat);

-- F0(d): giới hạn tốc độ dùng chung theo (người dùng, việc). cua = cửa sổ cố định (Math.floor(now / cuaMs)),
-- dem = số lần đã dùng trong cửa sổ. backend/src/gioihan-viec.js tự dọn dòng cũ.
CREATE TABLE IF NOT EXISTS gioi_han_viec (user_id INTEGER NOT NULL, viec TEXT NOT NULL, cua INTEGER NOT NULL, dem INTEGER DEFAULT 0, PRIMARY KEY (user_id, viec, cua));

-- G6: kết nối WebSocket đang mở của mỗi tài khoản (giới hạn 3; DO xoá khi đóng, hết hạn 5 phút là lưới an toàn).
CREATE TABLE IF NOT EXISTS ws_so (user_id INTEGER NOT NULL, sock TEXT NOT NULL, het INTEGER NOT NULL, PRIMARY KEY (user_id, sock));
CREATE INDEX IF NOT EXISTS ws_so_het ON ws_so (het);
