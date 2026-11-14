-- Missing legacy TK tables. Additive only: no data rewrites or receipt deletion.
-- Existing tables keep their columns/constraints; inspect PRAGMA on staging
-- before upgrading installations whose legacy schema differs from this contract.
-- BEGIN TONG KIM SCHEMA
CREATE TABLE IF NOT EXISTS tong_kim (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL,
  phe INTEGER NOT NULL DEFAULT -1,
  diem INTEGER NOT NULL DEFAULT 0,
  luc TEXT,
  PRIMARY KEY (user_id, slot)
);
CREATE TABLE IF NOT EXISTS tk_tran (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bai INTEGER NOT NULL DEFAULT 380,
  bd TEXT NOT NULL DEFAULT (datetime('now')),
  han INTEGER NOT NULL DEFAULT 1800,
  diem_tong INTEGER NOT NULL DEFAULT 0,
  diem_kim INTEGER NOT NULL DEFAULT 0,
  soai1 INTEGER NOT NULL DEFAULT 0,
  soai2 INTEGER NOT NULL DEFAULT 0,
  trang_thai INTEGER NOT NULL DEFAULT 1,
  thang INTEGER,
  mo_boi TEXT,
  tao_luc TEXT NOT NULL DEFAULT (datetime('now')),
  ket_luc TEXT
);
CREATE INDEX IF NOT EXISTS tk_tran_active ON tk_tran(trang_thai, id);
CREATE TABLE IF NOT EXISTS tk_nguoi (
  ten TEXT NOT NULL,
  tran_id INTEGER NOT NULL REFERENCES tk_tran(id) ON DELETE CASCADE,
  phe INTEGER NOT NULL,
  ha INTEGER NOT NULL DEFAULT 0,
  chet INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (ten, tran_id)
);
CREATE INDEX IF NOT EXISTS tk_nguoi_ranking ON tk_nguoi(tran_id, ha DESC, chet ASC);
CREATE TABLE IF NOT EXISTS tk_thuong (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL,
  tran_id INTEGER NOT NULL REFERENCES tk_tran(id) ON DELETE CASCADE,
  ten TEXT NOT NULL,
  phe INTEGER NOT NULL,
  ha INTEGER NOT NULL DEFAULT 0,
  chet INTEGER NOT NULL DEFAULT 0,
  hang INTEGER NOT NULL,
  exp INTEGER NOT NULL DEFAULT 0,
  gold INTEGER NOT NULL DEFAULT 0,
  diem INTEGER NOT NULL DEFAULT 0,
  mon TEXT NOT NULL DEFAULT '[]',
  luc TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS tk_thuong_character ON tk_thuong(user_id, slot, tran_id);
-- END TONG KIM SCHEMA
CREATE INDEX IF NOT EXISTS tk_thuong_match ON tk_thuong(tran_id);
