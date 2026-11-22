-- Bản staging của portal/migrations/0022_missing_tables.sql. Staging đã có các bảng này (từ 0025_missing_tables.sql,
-- file chưa từng được commit), IF NOT EXISTS nên chạy lại vô hại. Từ thư mục backend/:
--   npx wrangler d1 migrations apply vltk-web-staging --remote -c wrangler.staging.toml
CREATE TABLE IF NOT EXISTS lich_hd (
  id      INTEGER PRIMARY KEY,
  ten     TEXT NOT NULL,
  kieu    TEXT NOT NULL DEFAULT 'gio',
  gio     TEXT NOT NULL DEFAULT '',
  bat     INTEGER NOT NULL DEFAULT 1,
  thu     TEXT NOT NULL DEFAULT '',
  mac_gio TEXT NOT NULL DEFAULT '',
  sua_ai  TEXT,
  sua_luc TEXT
);
CREATE TABLE IF NOT EXISTS minh_chu (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot    INTEGER NOT NULL,
  ngay    TEXT NOT NULL,
  nv      TEXT,
  xong    INTEGER NOT NULL DEFAULT 0,
  thuong  INTEGER NOT NULL DEFAULT 0,
  luc     TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, slot)
);
CREATE TABLE IF NOT EXISTS nhat_chia_se (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  ten     TEXT NOT NULL,
  cap     INTEGER NOT NULL DEFAULT 1,
  fac     INTEGER,
  nhat    TEXT NOT NULL,
  luc     TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS nhat_chia_se_luc ON nhat_chia_se(luc);
CREATE TABLE IF NOT EXISTS tk_score_writes (
  id      TEXT PRIMARY KEY,
  tran_id INTEGER NOT NULL,
  tong    INTEGER NOT NULL,
  kim     INTEGER NOT NULL,
  luc     INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS tu_lam (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot    INTEGER NOT NULL,
  ngay    TEXT NOT NULL,
  loai    TEXT NOT NULL,
  gia     INTEGER NOT NULL DEFAULT 0,
  luc     TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, slot, loai, ngay)
);
