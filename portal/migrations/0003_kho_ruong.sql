-- Mật mã rương chứa đồ do máy chủ giữ (11/11/2026). Chạy MỘT lần (an toàn chạy lại):
--   npx wrangler d1 execute vltk-web --remote --file=portal/migrations/0003_kho_ruong.sql
CREATE TABLE IF NOT EXISTS ruong_mk (user_id INTEGER NOT NULL, slot INTEGER NOT NULL, muoi TEXT, bam TEXT, sai INTEGER DEFAULT 0, cho_den INTEGER DEFAULT 0, luc TEXT, PRIMARY KEY (user_id, slot));
