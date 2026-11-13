-- Khoá lạc quan cho characters (KIỂM PHÁT HÀNH 11/11/2026). SAO LƯU D1 TRƯỚC KHI CHẠY. Chạy MỘT lần:
--   npx wrangler d1 execute vltk-web --remote --file=portal/migrations/0002_nguyen_tu.sql
ALTER TABLE characters ADD COLUMN ver INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS chan_nt (x INTEGER NOT NULL);
CREATE TRIGGER IF NOT EXISTS characters_ver AFTER UPDATE OF data ON characters
WHEN NEW.ver = OLD.ver BEGIN UPDATE characters SET ver = ver + 1 WHERE id = NEW.id; END;
