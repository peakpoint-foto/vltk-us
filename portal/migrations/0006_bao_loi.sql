-- A: báo lỗi trong game (12/11/2026). Chạy MỘT lần, an toàn chạy lại:
--   npx wrangler d1 execute vltk-web --remote --file=portal/migrations/0006_bao_loi.sql
-- Cùng nội dung được khai ở backend/src/schema.js (CAU_LENH) và backend/schema.sql — sửa một chỗ thì sửa cả ba.
CREATE TABLE IF NOT EXISTS bao_loi (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, tai_khoan TEXT, ten_nv TEXT, slot INTEGER, loai TEXT, noi_dung TEXT, map_id INTEGER, x INTEGER, y INTEGER, thiet_bi TEXT, ban_dung TEXT, trang_thai TEXT DEFAULT 'moi', boi TEXT, luc TEXT);
CREATE INDEX IF NOT EXISTS bao_loi_trang_thai ON bao_loi (trang_thai, id);
