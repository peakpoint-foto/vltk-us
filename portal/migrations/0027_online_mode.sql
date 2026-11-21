-- 0027: cột online.c (bản quái chung). Chạy lại được ở mọi trạng thái: D1 trống, bảng online cũ chưa có c, bảng đã có c.
-- SQLite không có ADD COLUMN IF NOT EXISTS, nên dựng lại bảng. online chỉ là ảnh chụp người đang chơi (cửa sổ 3 phút,
-- /api/nhip ghi lại mỗi nhịp), vì vậy c của dòng cũ về 0 rồi được ghi lại ở nhịp kế tiếp.
CREATE TABLE IF NOT EXISTS online (user_id INTEGER PRIMARY KEY, ten TEXT, zone INTEGER, slot INTEGER, luc TEXT, c INTEGER NOT NULL DEFAULT 0);
DROP TABLE IF EXISTS online__0027;
ALTER TABLE online RENAME TO online__0027;
CREATE TABLE online (user_id INTEGER PRIMARY KEY, ten TEXT, zone INTEGER, slot INTEGER, luc TEXT, c INTEGER NOT NULL DEFAULT 0);
INSERT INTO online (user_id, ten, zone, slot, luc) SELECT user_id, ten, zone, slot, luc FROM online__0027;
DROP TABLE online__0027;
