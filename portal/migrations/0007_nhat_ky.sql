-- Audit log used by game administration. Safe on existing and fresh databases.
CREATE TABLE IF NOT EXISTS nhat_ky (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  boi TEXT,
  viec TEXT,
  chi_tiet TEXT,
  luc TEXT
);
CREATE INDEX IF NOT EXISTS nhat_ky_luc ON nhat_ky(luc);
