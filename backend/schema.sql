-- D1 schema cho web client tự chủ (Cloudflare)
-- Chạy: npx wrangler d1 execute vltk-web --file=backend/schema.sql --local

CREATE TABLE IF NOT EXISTS users (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  ten       TEXT NOT NULL UNIQUE,          -- tên đăng nhập
  muoi      TEXT NOT NULL,                 -- salt (hex)
  bam       TEXT NOT NULL,                 -- PBKDF2-SHA256(password, salt) hex
  admin     INTEGER NOT NULL DEFAULT 0,
  tao_luc   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS characters (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot      INTEGER NOT NULL,              -- 0..2 (3 ô như client)
  data      TEXT NOT NULL,                 -- JSON nhân vật (đúng shape hero của client)
  sua_luc   TEXT NOT NULL DEFAULT (datetime('now')),
  ver       INTEGER NOT NULL DEFAULT 0,     -- optimistic lock: every write to data bumps ver (trigger below)
  UNIQUE (user_id, slot)
);
CREATE TABLE IF NOT EXISTS chan_nt (x INTEGER NOT NULL);   -- atomic guard: INSERT NULL raises, D1 batch rolls back
CREATE TRIGGER IF NOT EXISTS characters_ver AFTER UPDATE OF data ON characters
WHEN NEW.ver = OLD.ver BEGIN UPDATE characters SET ver = ver + 1 WHERE id = NEW.id; END;

CREATE TABLE IF NOT EXISTS chat (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  zone      INTEGER NOT NULL,
  kenh      TEXT NOT NULL,
  ten       TEXT NOT NULL,
  chu       TEXT NOT NULL,
  luc       TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS chat_zone_id ON chat (zone, id);

CREATE TABLE IF NOT EXISTS xep_hang (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  ten       TEXT NOT NULL,
  cap       INTEGER NOT NULL,
  diem      INTEGER NOT NULL DEFAULT 0,
  luc       TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Chợ trời (POST /api/cho): mỗi dòng là một tin đăng bán
CREATE TABLE IF NOT EXISTS cho (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ten       TEXT NOT NULL,              -- tên người bán
  u         INTEGER NOT NULL,           -- id vật phẩm
  n         INTEGER NOT NULL DEFAULT 1, -- số lượng
  k         TEXT,                       -- khoá vật phẩm (srv:<id>)
  gia       INTEGER NOT NULL,           -- giá bán (vàng)
  luc       TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS cho_gia ON cho (gia);

-- Tổ đội (POST /api/doi)
CREATE TABLE IF NOT EXISTS doi (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  chu       INTEGER NOT NULL,          -- user id của đội trưởng
  ten       TEXT NOT NULL,
  luc       TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS doi_thanh_vien (
  doi_id    INTEGER NOT NULL,
  user_id   INTEGER NOT NULL UNIQUE,   -- mỗi người chỉ ở một đội
  ten       TEXT NOT NULL,
  vao_luc   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS doi_moi (
  doi_id    INTEGER NOT NULL,
  user_id   INTEGER NOT NULL,
  tu_user   INTEGER NOT NULL,
  luc       TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (doi_id, user_id)
);

-- Giao dịch trực tiếp (POST /api/giao-dich)
CREATE TABLE IF NOT EXISTS giao_dich (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  a_user    INTEGER NOT NULL, a_ten TEXT,
  b_user    INTEGER,          b_ten TEXT,
  a_khoa    INTEGER NOT NULL DEFAULT 0, b_khoa INTEGER NOT NULL DEFAULT 0,
  a_xn      INTEGER NOT NULL DEFAULT 0, b_xn   INTEGER NOT NULL DEFAULT 0,
  a_tien    INTEGER NOT NULL DEFAULT 0, b_tien INTEGER NOT NULL DEFAULT 0,
  a_do      TEXT, b_do TEXT,
  luc       TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Tr?ng th�i Qu�i C?nh (mcv) b?n v?ng: DO c� th? b? reset n�n kh�ng gi? trong b? nh?
CREATE TABLE IF NOT EXISTS mcv (
  zone INTEGER PRIMARY KEY,
  data TEXT NOT NULL,
  sua_luc TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Phong Hoa Lien Thanh (11/11/2026): trang thai tran (DO co the bi reset) + diem/giet cua nguoi choi
CREATE TABLE IF NOT EXISTS phong_tt (
  khoa TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  sua_luc TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS ph_diem (
  tk TEXT PRIMARY KEY,
  ngay TEXT NOT NULL,
  diem INTEGER NOT NULL DEFAULT 0,
  giet INTEGER NOT NULL DEFAULT 0,
  sua_luc TEXT NOT NULL DEFAULT (datetime('now'))
);

-- mat ma ruong chua do (bam); kho.js
CREATE TABLE IF NOT EXISTS ruong_mk (user_id INTEGER NOT NULL, slot INTEGER NOT NULL, muoi TEXT, bam TEXT, sai INTEGER DEFAULT 0, cho_den INTEGER DEFAULT 0, luc TEXT, PRIMARY KEY (user_id, slot));

-- F0(c) 16 tinh nang nho (11/11/2026): cung noi dung voi portal/migrations/0004_tinh_nang_nho.sql
CREATE TABLE IF NOT EXISTS lich_su_gd (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, slot INTEGER, ten TEXT, loai TEXT, chi_tiet TEXT, tien INTEGER DEFAULT 0, luc TEXT);
CREATE INDEX IF NOT EXISTS lich_su_gd_nguoi ON lich_su_gd (user_id, id);
CREATE TABLE IF NOT EXISTS ban_be (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, slot INTEGER, ban_user_id INTEGER, ban_slot INTEGER, ban_ten TEXT, luc TEXT, UNIQUE (user_id, slot, ban_user_id));
CREATE TABLE IF NOT EXISTS loi_nhan (id INTEGER PRIMARY KEY AUTOINCREMENT, tu_user_id INTEGER, tu_ten TEXT, den_user_id INTEGER, den_ten TEXT, chu TEXT, doc INTEGER DEFAULT 0, luc TEXT);
CREATE INDEX IF NOT EXISTS loi_nhan_hop ON loi_nhan (den_user_id, id);
CREATE TABLE IF NOT EXISTS to_cao (id INTEGER PRIMARY KEY AUTOINCREMENT, tu_user_id INTEGER, tu_ten TEXT, bi_ten TEXT, loai TEXT, noi_dung TEXT, ngay INTEGER, trang_thai TEXT DEFAULT 'moi', boi TEXT, luc TEXT);
CREATE INDEX IF NOT EXISTS to_cao_ngay ON to_cao (ngay, trang_thai);
CREATE TABLE IF NOT EXISTS diem_danh (user_id INTEGER NOT NULL, slot INTEGER NOT NULL, ngay INTEGER NOT NULL, chuoi INTEGER DEFAULT 1, thuong TEXT, luc TEXT, PRIMARY KEY (user_id, slot, ngay));
CREATE TABLE IF NOT EXISTS thong_bao_hen (id INTEGER PRIMARY KEY AUTOINCREMENT, chu TEXT, luc_phat TEXT, boi TEXT, phat INTEGER DEFAULT 0, luc TEXT);
CREATE INDEX IF NOT EXISTS thong_bao_hen_gio ON thong_bao_hen (phat, luc_phat);

-- F0(d) gioi han toc do dung chung theo (nguoi dung, viec)
CREATE TABLE IF NOT EXISTS gioi_han_viec (user_id INTEGER NOT NULL, viec TEXT NOT NULL, cua INTEGER NOT NULL, dem INTEGER DEFAULT 0, PRIMARY KEY (user_id, viec, cua));

-- G6: ket noi WebSocket dang mo (gioi han 3/tai khoan; DO xoa khi dong, het han 5 phut)
CREATE TABLE IF NOT EXISTS ws_so (user_id INTEGER NOT NULL, sock TEXT NOT NULL, het INTEGER NOT NULL, PRIMARY KEY (user_id, sock));
CREATE INDEX IF NOT EXISTS ws_so_het ON ws_so (het);

-- A: bao loi trong game (12/11/2026)
CREATE TABLE IF NOT EXISTS bao_loi (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, tai_khoan TEXT, ten_nv TEXT, slot INTEGER, loai TEXT, noi_dung TEXT, map_id INTEGER, x INTEGER, y INTEGER, thiet_bi TEXT, ban_dung TEXT, trang_thai TEXT DEFAULT 'moi', boi TEXT, luc TEXT);
CREATE INDEX IF NOT EXISTS bao_loi_trang_thai ON bao_loi (trang_thai, id);

-- Game administration audit log (migration 0007).
CREATE TABLE IF NOT EXISTS nhat_ky (id INTEGER PRIMARY KEY AUTOINCREMENT, boi TEXT, viec TEXT, chi_tiet TEXT, luc TEXT);
CREATE INDEX IF NOT EXISTS nhat_ky_luc ON nhat_ky(luc);

-- Durable ground ownership (same transaction as character inventory).
CREATE TABLE IF NOT EXISTS ground_items (id TEXT PRIMARY KEY, zone INTEGER NOT NULL, item TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS ground_items_zone_expiry ON ground_items(zone, expires);
CREATE INDEX IF NOT EXISTS ground_items_expiry ON ground_items(expires);
-- Preserve legacy duplicate receipts for explicit reconciliation; this unique
-- index deliberately fails if duplicates exist rather than deleting receipts.
CREATE TABLE IF NOT EXISTS ruong_tb(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,ma INTEGER NOT NULL,bai INTEGER NOT NULL,exp INTEGER NOT NULL,gold INTEGER NOT NULL,vat TEXT NOT NULL,ngay TEXT NOT NULL,luc TEXT NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS chest_once ON ruong_tb(user_id,slot,ngay,ma);
-- Claimed rows are durable replay receipts; do not delete them on delivery.
CREATE TABLE IF NOT EXISTS room_rewards(id TEXT PRIMARY KEY,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,character_id INTEGER,zone INTEGER NOT NULL,exp INTEGER NOT NULL,payload TEXT NOT NULL,claimed INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS room_rewards_pending ON room_rewards(user_id,slot,claimed);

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
  tra_thuong INTEGER NOT NULL DEFAULT 0,
  huy INTEGER NOT NULL DEFAULT 0,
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
  user_id INTEGER,
  slot INTEGER,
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
  da_nhan INTEGER NOT NULL DEFAULT 1,
  cho_nhan TEXT NOT NULL DEFAULT '[]',
  khoa TEXT,
  luc TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS tk_thuong_khoa ON tk_thuong(khoa);
CREATE INDEX IF NOT EXISTS tk_thuong_character ON tk_thuong(user_id, slot, tran_id);
-- END TONG KIM SCHEMA

CREATE INDEX IF NOT EXISTS tk_thuong_match ON tk_thuong(tran_id);
CREATE TABLE IF NOT EXISTS room_reward_quarantine(id TEXT PRIMARY KEY,reason TEXT NOT NULL,payload TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS room_reward_conflicts(id TEXT NOT NULL,grant_hash TEXT NOT NULL,reason TEXT NOT NULL,grant TEXT NOT NULL,first_seen INTEGER NOT NULL,last_seen INTEGER NOT NULL,resolved INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(id,grant_hash));

-- Preserve legacy history. Duplicate Phu Quy owners require reconciliation.
CREATE TABLE IF NOT EXISTS phu_quy(user_id INTEGER NOT NULL,slot INTEGER NOT NULL,luot INTEGER NOT NULL DEFAULT 0,thang INTEGER NOT NULL DEFAULT 0,thua INTEGER NOT NULL DEFAULT 0,luc TEXT,PRIMARY KEY(user_id,slot));
CREATE UNIQUE INDEX IF NOT EXISTS phu_quy_owner ON phu_quy(user_id,slot);
CREATE TABLE IF NOT EXISTS viem_de(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,ngay TEXT NOT NULL,cap INTEGER,ket INTEGER,kn INTEGER,luc TEXT);
CREATE INDEX IF NOT EXISTS viem_de_daily ON viem_de(user_id,slot,ngay);

-- JSON-safe daily admission and legacy reconciliation lookup.
CREATE INDEX IF NOT EXISTS room_rewards_daily ON room_rewards(user_id,slot,character_id,CASE WHEN json_valid(payload) THEN json_extract(payload,'$.kind') END,CASE WHEN json_valid(payload) THEN json_extract(payload,'$.ngay') END);
CREATE INDEX IF NOT EXISTS room_reward_quarantine_account ON room_reward_quarantine(CASE WHEN json_valid(payload) THEN json_extract(payload,'$.account') END);

-- Review lookups exclude valid dated history, including claimed SN grants.
CREATE INDEX IF NOT EXISTS room_rewards_sn_review ON room_rewards(user_id,slot,character_id) WHERE CASE WHEN json_valid(payload) THEN (json_extract(payload,'$.kind')='snThuong' AND json_type(payload,'$.ngay') IS NOT 'integer') ELSE 1 END;

-- Additive source positions. Legacy receipts are retained without backfill.
-- Rollback: leave this table intact and roll forward; do not discard replay data.
CREATE TABLE IF NOT EXISTS room_reward_positions (
  receipt_id TEXT NOT NULL PRIMARY KEY REFERENCES room_rewards(id) ON DELETE CASCADE,
  producer TEXT NOT NULL,
  sequence INTEGER NOT NULL CHECK(sequence > 0),
  published_at INTEGER NOT NULL CHECK(published_at >= 0),
  UNIQUE(producer, sequence)
);

-- Acknowledged source-forgetting watermark; retained after receipt compaction.
-- Roll forward on rollback. Never clear this replay guard independently.
CREATE TABLE IF NOT EXISTS room_reward_checkpoints (
  producer TEXT NOT NULL PRIMARY KEY,
  sequence INTEGER NOT NULL CHECK(sequence >= 0),
  updated_at INTEGER NOT NULL CHECK(updated_at >= 0)
);

-- Bounded keyset scan over source positions. No data deletion/backfill.
CREATE INDEX IF NOT EXISTS room_reward_positions_retention
ON room_reward_positions(published_at,receipt_id);

-- Durable cursor, bounded-run telemetry and a fenced lease. No receipt deletion.
CREATE TABLE IF NOT EXISTS room_reward_retention_job(
 name TEXT NOT NULL PRIMARY KEY CHECK(name='combat-v1'),
 cursor_at INTEGER,cursor_id TEXT,
 version INTEGER NOT NULL DEFAULT 0 CHECK(version>=0),
 lease_token TEXT,lease_until INTEGER NOT NULL DEFAULT 0 CHECK(lease_until>=0),
 runs INTEGER NOT NULL DEFAULT 0,cycles INTEGER NOT NULL DEFAULT 0,failures INTEGER NOT NULL DEFAULT 0,
 last_started INTEGER,last_finished INTEGER,last_error TEXT,
 last_scanned INTEGER NOT NULL DEFAULT 0,last_deleted INTEGER NOT NULL DEFAULT 0,
 total_scanned INTEGER NOT NULL DEFAULT 0,total_deleted INTEGER NOT NULL DEFAULT 0,
 CHECK((cursor_at IS NULL AND cursor_id IS NULL) OR (cursor_at IS NOT NULL AND typeof(cursor_at)='integer' AND cursor_at>=0 AND cursor_id IS NOT NULL AND length(cursor_id) BETWEEN 1 AND 128))
);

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
-- Idempotent preview actor bookkeeping (PvE). No production operation in this phase.
CREATE TABLE IF NOT EXISTS pve_visits (character_id INTEGER PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE, revision INTEGER NOT NULL DEFAULT 0 CHECK(revision >= 0));
CREATE TRIGGER IF NOT EXISTS pve_character_visit AFTER UPDATE OF data ON characters
WHEN CASE WHEN json_valid(OLD.data) AND json_valid(NEW.data) THEN
  typeof(COALESCE(json_extract(OLD.data, '$.viTri.z'), json_extract(OLD.data, '$.srv.vt.z'), 0)) IN ('integer', 'real')
  AND typeof(COALESCE(json_extract(NEW.data, '$.viTri.z'), json_extract(NEW.data, '$.srv.vt.z'), 0)) IN ('integer', 'real')
  AND COALESCE(json_extract(OLD.data, '$.viTri.z'), json_extract(OLD.data, '$.srv.vt.z'), 0)
      IS NOT COALESCE(json_extract(NEW.data, '$.viTri.z'), json_extract(NEW.data, '$.srv.vt.z'), 0)
ELSE 0 END
BEGIN UPDATE pve_visits SET revision = revision + 1 WHERE character_id = NEW.id; END;

-- One durable receipt per executed NPC exchange: an identical resend ends on the
-- recorded outcome instead of charging the same inputs twice.
CREATE TABLE IF NOT EXISTS npc_receipts (
  kind TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  slot INTEGER NOT NULL CHECK(slot BETWEEN 0 AND 2),
  character_id INTEGER NOT NULL,
  fingerprint TEXT NOT NULL,
  ket TEXT NOT NULL,
  luc TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (kind,user_id,slot,character_id,fingerprint)
);

-- One durable receipt per PvE death: the deterministic death id is the key.
CREATE TABLE IF NOT EXISTS pve_receipts (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  account TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  slot INTEGER NOT NULL,
  character_id INTEGER NOT NULL,
  zone INTEGER NOT NULL,
  kn INTEGER NOT NULL CHECK(typeof(kn) = 'integer' AND kn >= 0),
  at INTEGER NOT NULL CHECK(typeof(at) = 'integer' AND at >= 0),
  payload TEXT NOT NULL,
  claimed_at INTEGER
);
