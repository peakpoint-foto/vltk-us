-- Additive activity history. Never delete/recreate existing tables here.
-- Inventory legacy columns and reconcile duplicate PH daily registrations first.
CREATE TABLE IF NOT EXISTS phong_hoa (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  slot INTEGER NOT NULL CHECK(slot BETWEEN 0 AND 2),
  ngay TEXT NOT NULL,
  cap INTEGER NOT NULL,
  phi INTEGER NOT NULL DEFAULT 0,
  ket INTEGER NOT NULL DEFAULT 0 CHECK(ket IN (0,1)),
  diem INTEGER NOT NULL DEFAULT 0,
  vao_luc TEXT NOT NULL DEFAULT (datetime('now')),
  ra_luc TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS phong_hoa_daily ON phong_hoa(user_id,slot,ngay);
CREATE INDEX IF NOT EXISTS phong_hoa_active ON phong_hoa(ngay,ket);

CREATE TABLE IF NOT EXISTS vuot_ai (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  slot INTEGER NOT NULL CHECK(slot BETWEEN 0 AND 2),
  cap INTEGER NOT NULL,
  bai INTEGER NOT NULL,
  ket INTEGER NOT NULL CHECK(ket IN (0,1)),
  kn INTEGER NOT NULL DEFAULT 0,
  ngay TEXT NOT NULL,
  luc TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS vuot_ai_daily ON vuot_ai(user_id,slot,ngay);
