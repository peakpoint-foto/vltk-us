-- R6 baseline — sinh tự động bởi tools/migrations/tao-baseline.mjs. KHÔNG sửa tay.
-- Nguồn: backend/schema.sql + DDL runtime (schema.js, cho/trade/chest/datau/pve/activity/room-rewards) + portal/migrations + backend/staging-migrations.

CREATE TABLE IF NOT EXISTS ban_be (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, slot INTEGER, ban_user_id INTEGER, ban_slot INTEGER, ban_ten TEXT, luc TEXT, UNIQUE (user_id, slot, ban_user_id));

CREATE TABLE IF NOT EXISTS bang_hoi (id INTEGER PRIMARY KEY AUTOINCREMENT, ten TEXT NOT NULL, chu_uid INTEGER, chu_slot INTEGER, chu_ten TEXT, chuc_danh TEXT, phe INTEGER DEFAULT 0, bots TEXT DEFAULT '[]', luc TEXT);

CREATE TABLE IF NOT EXISTS bang_vien (user_id INTEGER NOT NULL, slot INTEGER NOT NULL, bang_id INTEGER NOT NULL, ten TEXT, lvl INTEGER DEFAULT 1, chuc INTEGER DEFAULT 0, luc TEXT, PRIMARY KEY (user_id, slot));

CREATE TABLE IF NOT EXISTS bao_loi (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, tai_khoan TEXT, ten_nv TEXT, slot INTEGER, loai TEXT, noi_dung TEXT, map_id INTEGER, x INTEGER, y INTEGER, thiet_bi TEXT, ban_dung TEXT, trang_thai TEXT DEFAULT 'moi', boi TEXT, luc TEXT);

CREATE TABLE IF NOT EXISTS canh_bao (id INTEGER PRIMARY KEY AUTOINCREMENT, ten TEXT, loai TEXT, chi_tiet TEXT, luc TEXT);

CREATE TABLE IF NOT EXISTS cau_hinh (khoa TEXT PRIMARY KEY, gia TEXT);

CREATE TABLE IF NOT EXISTS chan_nt (x INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS characters (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot      INTEGER NOT NULL,              -- 0..2 (3 ô như client)
  data      TEXT NOT NULL,                 -- JSON nhân vật (đúng shape hero của client)
  sua_luc   TEXT NOT NULL DEFAULT (datetime('now')),
  ver       INTEGER NOT NULL DEFAULT 0,     -- optimistic lock: every write to data bumps ver (trigger below)
  UNIQUE (user_id, slot)
);

CREATE TABLE IF NOT EXISTS chat (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  zone      INTEGER NOT NULL,
  kenh      TEXT NOT NULL,
  ten       TEXT NOT NULL,
  chu       TEXT NOT NULL,
  luc       TEXT NOT NULL DEFAULT (datetime('now'))
);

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

CREATE TABLE IF NOT EXISTS cong_thanh_tt (id INTEGER PRIMARY KEY, du_lieu TEXT);

CREATE TABLE IF NOT EXISTS da_tau(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,character_id INTEGER,contract TEXT,id_nv INTEGER NOT NULL,loai INTEGER NOT NULL,ten TEXT,link INTEGER,ngay TEXT NOT NULL,trang_thai INTEGER NOT NULL DEFAULT 1,tao_luc TEXT,tra_luc TEXT);

CREATE TABLE IF NOT EXISTS da_tau_thuong(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,character_id INTEGER,ngay TEXT NOT NULL,khoa INTEGER NOT NULL,vat INTEGER,gold INTEGER,exp INTEGER,moc INTEGER,vong INTEGER,luc TEXT);

CREATE TABLE IF NOT EXISTS diem_danh (user_id INTEGER NOT NULL, slot INTEGER NOT NULL, ngay INTEGER NOT NULL, chuoi INTEGER DEFAULT 1, thuong TEXT, luc TEXT, PRIMARY KEY (user_id, slot, ngay));

CREATE TABLE IF NOT EXISTS doi (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  chu       INTEGER NOT NULL,          -- user id của đội trưởng
  ten       TEXT NOT NULL,
  luc       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS doi_moi (
  doi_id    INTEGER NOT NULL,
  user_id   INTEGER NOT NULL,
  tu_user   INTEGER NOT NULL,
  luc       TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (doi_id, user_id)
);

CREATE TABLE IF NOT EXISTS doi_thanh_vien (
  doi_id    INTEGER NOT NULL,
  user_id   INTEGER NOT NULL UNIQUE,   -- mỗi người chỉ ở một đội
  ten       TEXT NOT NULL,
  vao_luc   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS economy_ledger (
  realm_id TEXT NOT NULL,
  receipt_id TEXT NOT NULL,
  leg INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  character_id INTEGER NOT NULL,
  currency TEXT NOT NULL CHECK(currency IN ('gold','xu')),
  delta INTEGER NOT NULL CHECK(typeof(delta)='integer' AND delta BETWEEN -9007199254740991 AND 9007199254740991 AND delta<>0),
  balance_after INTEGER NOT NULL CHECK(typeof(balance_after)='integer' AND balance_after BETWEEN 0 AND 9007199254740991),
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY(realm_id,receipt_id,leg),
  FOREIGN KEY(realm_id,receipt_id) REFERENCES economy_receipts(realm_id,receipt_id)
);

CREATE TABLE IF NOT EXISTS economy_quota (
  realm_id TEXT NOT NULL CHECK(realm_id IN ('ctc','phlt')),
  user_id INTEGER NOT NULL,
  period TEXT NOT NULL,
  kind TEXT NOT NULL,
  used INTEGER NOT NULL CHECK(typeof(used)='integer' AND used BETWEEN 0 AND 9007199254740991),
  PRIMARY KEY(realm_id,user_id,period,kind)
);

CREATE TABLE IF NOT EXISTS economy_receipts (
  realm_id TEXT NOT NULL CHECK(realm_id IN ('ctc','phlt')),
  receipt_id TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  character_id INTEGER NOT NULL,
  period TEXT NOT NULL,
  policy_version INTEGER NOT NULL,
  intent_hash TEXT NOT NULL CHECK(length(intent_hash)=64),
  result TEXT NOT NULL CHECK(json_valid(result)),
  created_at INTEGER NOT NULL,
  PRIMARY KEY(realm_id,receipt_id)
);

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

CREATE TABLE IF NOT EXISTS gioi_han_viec (user_id INTEGER NOT NULL, viec TEXT NOT NULL, cua INTEGER NOT NULL, dem INTEGER DEFAULT 0, PRIMARY KEY (user_id, viec, cua));

CREATE TABLE IF NOT EXISTS ground_items (id TEXT PRIMARY KEY, zone INTEGER NOT NULL, item TEXT NOT NULL, expires INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS khoa_tk (user_id INTEGER PRIMARY KEY, den TEXT, ly_do TEXT, boi TEXT, luc TEXT);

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

CREATE TABLE IF NOT EXISTS lich_su_gd (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, slot INTEGER, ten TEXT, loai TEXT, chi_tiet TEXT, tien INTEGER DEFAULT 0, luc TEXT);

CREATE TABLE IF NOT EXISTS loi_nhan (id INTEGER PRIMARY KEY AUTOINCREMENT, tu_user_id INTEGER, tu_ten TEXT, den_user_id INTEGER, den_ten TEXT, chu TEXT, doc INTEGER DEFAULT 0, luc TEXT);

CREATE TABLE IF NOT EXISTS ma_qua (id INTEGER PRIMARY KEY AUTOINCREMENT, ma TEXT, toi_da INTEGER DEFAULT 1, da_dung INTEGER DEFAULT 0, ngay TEXT, tien INTEGER DEFAULT 0, xu INTEGER DEFAULT 0, boi TEXT, luc TEXT);

CREATE TABLE IF NOT EXISTS ma_qua_ct (ma TEXT PRIMARY KEY, mon TEXT, loi TEXT, het INTEGER DEFAULT 0, tat INTEGER DEFAULT 0);

CREATE TABLE IF NOT EXISTS ma_qua_dung (ma TEXT NOT NULL, user_id INTEGER NOT NULL, slot INTEGER, ten TEXT, nv TEXT, luc TEXT, PRIMARY KEY (ma, user_id));

CREATE TABLE IF NOT EXISTS mcv (
  zone INTEGER PRIMARY KEY,
  data TEXT NOT NULL,
  sua_luc TEXT NOT NULL DEFAULT (datetime('now'))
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

CREATE TABLE IF NOT EXISTS nhat_ky (id INTEGER PRIMARY KEY AUTOINCREMENT, boi TEXT, viec TEXT, chi_tiet TEXT, luc TEXT);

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

CREATE TABLE IF NOT EXISTS online (user_id INTEGER PRIMARY KEY, ten TEXT, zone INTEGER, slot INTEGER, luc TEXT, c INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS ph_admission(user_id INTEGER NOT NULL,slot INTEGER NOT NULL,character_id INTEGER NOT NULL,token TEXT NOT NULL UNIQUE,ngay TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(user_id,slot,character_id));

CREATE TABLE IF NOT EXISTS ph_diem (
  tk TEXT PRIMARY KEY,
  ngay TEXT NOT NULL,
  diem INTEGER NOT NULL DEFAULT 0,
  giet INTEGER NOT NULL DEFAULT 0,
  sua_luc TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ph_rewards(seq INTEGER PRIMARY KEY AUTOINCREMENT,run TEXT NOT NULL,actor INTEGER NOT NULL,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,character_id INTEGER NOT NULL,token TEXT NOT NULL,ngay TEXT NOT NULL,diem INTEGER NOT NULL,giet INTEGER NOT NULL,exp INTEGER NOT NULL,claimed INTEGER NOT NULL DEFAULT 0,UNIQUE(run,actor));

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

CREATE TABLE IF NOT EXISTS phong_tt (
  khoa TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  sua_luc TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS phu_quy(user_id INTEGER NOT NULL,slot INTEGER NOT NULL,luot INTEGER NOT NULL DEFAULT 0,thang INTEGER NOT NULL DEFAULT 0,thua INTEGER NOT NULL DEFAULT 0,luc TEXT,PRIMARY KEY(user_id,slot));

CREATE TABLE IF NOT EXISTS portal_account_versions (user_id INTEGER PRIMARY KEY REFERENCES users(id), version INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS portal_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
  action TEXT NOT NULL, target TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS portal_post_entities (
  post_id INTEGER NOT NULL REFERENCES portal_posts(id),
  entity_key TEXT NOT NULL,
  PRIMARY KEY(post_id,entity_key)
);

CREATE TABLE IF NOT EXISTS portal_post_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL REFERENCES portal_posts(id),
  revision INTEGER NOT NULL CHECK(revision >= 0),
  snapshot TEXT NOT NULL CHECK(json_valid(snapshot)),
  actor_id INTEGER NOT NULL REFERENCES users(id),
  token TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(post_id, revision)
);

CREATE TABLE IF NOT EXISTS portal_post_state (
  post_id INTEGER PRIMARY KEY REFERENCES portal_posts(id),
  revision INTEGER NOT NULL CHECK(revision > 0),
  token TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS portal_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK(type IN ('news','event','guide')),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  excerpt TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','hidden')),
  published_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  author_id INTEGER NOT NULL REFERENCES users(id)
, seo_title TEXT NOT NULL DEFAULT '', seo_description TEXT NOT NULL DEFAULT '', og_image TEXT NOT NULL DEFAULT '', starts_at TEXT NOT NULL DEFAULT '', ends_at TEXT NOT NULL DEFAULT '');

CREATE TABLE IF NOT EXISTS portal_rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS portal_roles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  role TEXT NOT NULL CHECK(role = 'editor')
);

CREATE TABLE IF NOT EXISTS portal_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS pve_awards (
 realm_id TEXT NOT NULL,run_id TEXT NOT NULL,sequence INTEGER NOT NULL,wave INTEGER NOT NULL,
 character_id INTEGER NOT NULL,source TEXT NOT NULL,base_exp INTEGER NOT NULL CHECK(base_exp>=0),
 awarded_exp INTEGER NOT NULL CHECK(awarded_exp>=0),policy_version INTEGER NOT NULL,created_at INTEGER NOT NULL,
 PRIMARY KEY(realm_id,run_id,sequence),FOREIGN KEY(realm_id,run_id) REFERENCES pve_runs(realm_id,run_id)
);

CREATE TABLE IF NOT EXISTS pve_daily (
 realm_id TEXT NOT NULL CHECK(realm_id IN ('ctc','phlt')),user_id INTEGER NOT NULL,
 activity TEXT NOT NULL CHECK(activity IN ('va','vd')),day TEXT NOT NULL,
 used INTEGER NOT NULL DEFAULT 0 CHECK(used>=0 AND ((activity='va' AND used<=4) OR (activity='vd' AND used<=2))),
 PRIMARY KEY(realm_id,user_id,activity,day)
);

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

CREATE TABLE IF NOT EXISTS pve_runs (
 realm_id TEXT NOT NULL,run_id TEXT NOT NULL,user_id INTEGER NOT NULL,slot INTEGER NOT NULL CHECK(slot BETWEEN 0 AND 2),
 character_id INTEGER NOT NULL,activity TEXT NOT NULL CHECK(activity IN ('va','vd')),request_id TEXT NOT NULL,
 intent_hash TEXT NOT NULL,policy_version INTEGER NOT NULL,cap INTEGER NOT NULL,day TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('active','settled')),data TEXT NOT NULL CHECK(json_valid(data)),
 ver INTEGER NOT NULL DEFAULT 0,result TEXT CHECK(result IS NULL OR json_valid(result)),
 created_at INTEGER NOT NULL,settled_at INTEGER,
 PRIMARY KEY(realm_id,run_id),UNIQUE(realm_id,user_id,request_id)
);

CREATE TABLE IF NOT EXISTS pve_visits (character_id INTEGER PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE, revision INTEGER NOT NULL DEFAULT 0 CHECK(revision >= 0));

CREATE TABLE IF NOT EXISTS room_reward_checkpoints (
  producer TEXT NOT NULL PRIMARY KEY,
  sequence INTEGER NOT NULL CHECK(sequence >= 0),
  updated_at INTEGER NOT NULL CHECK(updated_at >= 0)
);

CREATE TABLE IF NOT EXISTS room_reward_conflicts(id TEXT NOT NULL,grant_hash TEXT NOT NULL,reason TEXT NOT NULL,grant TEXT NOT NULL,first_seen INTEGER NOT NULL,last_seen INTEGER NOT NULL,resolved INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(id,grant_hash));

CREATE TABLE IF NOT EXISTS room_reward_positions (
  receipt_id TEXT NOT NULL PRIMARY KEY REFERENCES room_rewards(id) ON DELETE CASCADE,
  producer TEXT NOT NULL,
  sequence INTEGER NOT NULL CHECK(sequence > 0),
  published_at INTEGER NOT NULL CHECK(published_at >= 0),
  UNIQUE(producer, sequence)
);

CREATE TABLE IF NOT EXISTS room_reward_quarantine(id TEXT PRIMARY KEY,reason TEXT NOT NULL,payload TEXT NOT NULL);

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

CREATE TABLE IF NOT EXISTS room_rewards(id TEXT PRIMARY KEY,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,character_id INTEGER,zone INTEGER NOT NULL,exp INTEGER NOT NULL,payload TEXT NOT NULL,claimed INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS ruong_mk (user_id INTEGER NOT NULL, slot INTEGER NOT NULL, muoi TEXT, bam TEXT, sai INTEGER DEFAULT 0, cho_den INTEGER DEFAULT 0, luc TEXT, PRIMARY KEY (user_id, slot));

CREATE TABLE IF NOT EXISTS ruong_tb(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,ma INTEGER NOT NULL,bai INTEGER NOT NULL,exp INTEGER NOT NULL,gold INTEGER NOT NULL,vat TEXT NOT NULL,ngay TEXT NOT NULL,luc TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS so_nhip (id INTEGER PRIMARY KEY AUTOINCREMENT, ngay TEXT, phut INTEGER, user_id INTEGER, ten TEXT, zone INTEGER, giay REAL, kill INTEGER, cat INTEGER, cap INTEGER, vang REAL, luc TEXT);

CREATE TABLE IF NOT EXISTS supporter_entitlements (
  realm_id TEXT NOT NULL CHECK(realm_id IN ('ctc','phlt')),
  user_id INTEGER NOT NULL,
  sku TEXT NOT NULL CHECK(sku='supporter-badge-v1'),
  receipt_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY(realm_id,user_id,sku),
  FOREIGN KEY(realm_id,receipt_id) REFERENCES economy_receipts(realm_id,receipt_id)
);

CREATE TABLE IF NOT EXISTS tay_tuy(user_id INTEGER NOT NULL,slot INTEGER NOT NULL,so_lan INTEGER NOT NULL DEFAULT 0,luc TEXT,PRIMARY KEY(user_id,slot));

CREATE TABLE IF NOT EXISTS thong_bao (id INTEGER PRIMARY KEY AUTOINCREMENT, chu TEXT, boi TEXT, luc TEXT);

CREATE TABLE IF NOT EXISTS thong_bao_hen (id INTEGER PRIMARY KEY AUTOINCREMENT, chu TEXT, luc_phat TEXT, boi TEXT, phat INTEGER DEFAULT 0, luc TEXT);

CREATE TABLE IF NOT EXISTS thuong_dn (user_id INTEGER PRIMARY KEY, n INTEGER DEFAULT 1, da TEXT, luc TEXT);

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

CREATE TABLE IF NOT EXISTS tk_score_writes (
  id      TEXT PRIMARY KEY,
  tran_id INTEGER NOT NULL,
  tong    INTEGER NOT NULL,
  kim     INTEGER NOT NULL,
  luc     INTEGER NOT NULL
);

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

CREATE TABLE IF NOT EXISTS to_cao (id INTEGER PRIMARY KEY AUTOINCREMENT, tu_user_id INTEGER, tu_ten TEXT, bi_ten TEXT, loai TEXT, noi_dung TEXT, ngay INTEGER, trang_thai TEXT DEFAULT 'moi', boi TEXT, luc TEXT);

CREATE TABLE IF NOT EXISTS tong_kim (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL,
  phe INTEGER NOT NULL DEFAULT -1,
  diem INTEGER NOT NULL DEFAULT 0,
  luc TEXT,
  PRIMARY KEY (user_id, slot)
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

CREATE TABLE IF NOT EXISTS users (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  ten       TEXT NOT NULL UNIQUE,          -- tên đăng nhập
  muoi      TEXT NOT NULL,                 -- salt (hex)
  bam       TEXT NOT NULL,                 -- PBKDF2-SHA256(password, salt) hex
  admin     INTEGER NOT NULL DEFAULT 0,
  tao_luc   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS viem_de(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,ngay TEXT NOT NULL,cap INTEGER,ket INTEGER,kn INTEGER,luc TEXT);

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

CREATE TABLE IF NOT EXISTS wallet_journal (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL, character_id INTEGER NOT NULL, slot INTEGER NOT NULL,
 currency TEXT NOT NULL CHECK(currency IN ('gold','xu')),
 kind TEXT NOT NULL CHECK(kind IN ('baseline','insert','update','delete')),
 source TEXT NOT NULL DEFAULT 'unclassified',
 before_balance INTEGER NOT NULL, after_balance INTEGER NOT NULL,
 delta INTEGER NOT NULL CHECK(delta=after_balance-before_balance),
 created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS weekly_kills (
 realm_id TEXT NOT NULL, user_id INTEGER NOT NULL, week TEXT NOT NULL,
 earned INTEGER NOT NULL DEFAULT 0 CHECK(earned BETWEEN 0 AND 9007199254740991),
 spent INTEGER NOT NULL DEFAULT 0 CHECK(spent BETWEEN 0 AND earned),
 PRIMARY KEY(realm_id,user_id,week)
);

CREATE TABLE IF NOT EXISTS weekly_receipts (
 realm_id TEXT NOT NULL, user_id INTEGER NOT NULL, run_id TEXT NOT NULL,
 character_id INTEGER NOT NULL, week TEXT NOT NULL, intent_hash TEXT NOT NULL,
 result TEXT NOT NULL CHECK(json_valid(result)), created_at INTEGER NOT NULL,
 PRIMARY KEY(realm_id,user_id,run_id)
);

CREATE TABLE IF NOT EXISTS "weekly_sources" (
 realm_id TEXT NOT NULL, user_id INTEGER NOT NULL, week TEXT NOT NULL,
 source TEXT NOT NULL CHECK(source IN ('verified-kill-objective','verified-npc-objective','verified-pve-run')),
 marks INTEGER NOT NULL DEFAULT 0 CHECK(marks BETWEEN 0 AND 8 AND marks%2=0),
 PRIMARY KEY(realm_id,user_id,week,source)
);

CREATE TABLE IF NOT EXISTS weekly_totals (
 realm_id TEXT NOT NULL CHECK(realm_id IN ('ctc','phlt')), user_id INTEGER NOT NULL,
 week TEXT NOT NULL, marks INTEGER NOT NULL DEFAULT 0 CHECK(marks BETWEEN 0 AND 12 AND marks%2=0),
 PRIMARY KEY(realm_id,user_id,week)
);

CREATE TABLE IF NOT EXISTS ws_so (user_id INTEGER NOT NULL, sock TEXT NOT NULL, het INTEGER NOT NULL, PRIMARY KEY (user_id, sock));

CREATE TABLE IF NOT EXISTS xep_hang (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  ten       TEXT NOT NULL,
  cap       INTEGER NOT NULL,
  diem      INTEGER NOT NULL DEFAULT 0,
  luc       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS bang_vien_bang ON bang_vien (bang_id);

CREATE INDEX IF NOT EXISTS bao_loi_trang_thai ON bao_loi (trang_thai, id);

CREATE INDEX IF NOT EXISTS canh_bao_luc ON canh_bao (luc);

CREATE INDEX IF NOT EXISTS chat_zone_id ON chat (zone, id);

CREATE UNIQUE INDEX IF NOT EXISTS chest_once ON ruong_tb(user_id,slot,ngay,ma);

CREATE INDEX IF NOT EXISTS cho_gia ON cho (gia);

CREATE UNIQUE INDEX IF NOT EXISTS da_tau_history_task ON da_tau_thuong(khoa);

CREATE INDEX IF NOT EXISTS da_tau_owner ON da_tau(user_id,slot,character_id,ngay,trang_thai);

CREATE INDEX IF NOT EXISTS da_tau_owner_day ON da_tau(user_id,slot,ngay,trang_thai);

CREATE INDEX IF NOT EXISTS economy_ledger_time ON economy_ledger(realm_id,created_at,currency,reason);

CREATE INDEX IF NOT EXISTS economy_receipts_account ON economy_receipts(realm_id,user_id,period);

CREATE INDEX IF NOT EXISTS ground_items_expiry ON ground_items(expires);

CREATE INDEX IF NOT EXISTS ground_items_zone_expiry ON ground_items(zone, expires);

CREATE INDEX IF NOT EXISTS lich_su_gd_nguoi ON lich_su_gd (user_id, id);

CREATE INDEX IF NOT EXISTS loi_nhan_hop ON loi_nhan (den_user_id, id);

CREATE INDEX IF NOT EXISTS nhat_chia_se_luc ON nhat_chia_se(luc);

CREATE INDEX IF NOT EXISTS nhat_ky_luc ON nhat_ky(luc);

CREATE INDEX IF NOT EXISTS ph_rewards_owner ON ph_rewards(user_id,slot,character_id,claimed,seq);

CREATE INDEX IF NOT EXISTS phong_hoa_active ON phong_hoa(ngay,ket);

CREATE UNIQUE INDEX IF NOT EXISTS phong_hoa_daily ON phong_hoa(user_id,slot,ngay);

CREATE UNIQUE INDEX IF NOT EXISTS phu_quy_owner ON phu_quy(user_id,slot);

CREATE INDEX IF NOT EXISTS portal_entities_lookup ON portal_post_entities(entity_key,post_id);

CREATE INDEX IF NOT EXISTS portal_posts_public ON portal_posts(type,status,published_at);

CREATE UNIQUE INDEX IF NOT EXISTS pve_one_active_account ON pve_runs(realm_id,user_id) WHERE status='active';

CREATE INDEX IF NOT EXISTS pve_run_owner ON pve_runs(realm_id,user_id,character_id,created_at);

CREATE INDEX IF NOT EXISTS room_reward_positions_retention
ON room_reward_positions(published_at,receipt_id);

CREATE INDEX IF NOT EXISTS room_reward_quarantine_account ON room_reward_quarantine(CASE WHEN json_valid(payload) THEN json_extract(payload,'$.account') END);

CREATE INDEX IF NOT EXISTS room_rewards_daily ON room_rewards(user_id,slot,character_id,CASE WHEN json_valid(payload) THEN json_extract(payload,'$.kind') END,CASE WHEN json_valid(payload) THEN json_extract(payload,'$.ngay') END);

CREATE INDEX IF NOT EXISTS room_rewards_pending ON room_rewards(user_id,slot,claimed);

CREATE INDEX IF NOT EXISTS room_rewards_sn_review ON room_rewards(user_id,slot,character_id) WHERE CASE WHEN json_valid(payload) THEN (json_extract(payload,'$.kind')='snThuong' AND json_type(payload,'$.ngay') IS NOT 'integer') ELSE 1 END;

CREATE INDEX IF NOT EXISTS so_nhip_ngay ON so_nhip (ngay, zone);

CREATE INDEX IF NOT EXISTS thong_bao_hen_gio ON thong_bao_hen (phat, luc_phat);

CREATE INDEX IF NOT EXISTS tk_nguoi_ranking ON tk_nguoi(tran_id, ha DESC, chet ASC);

CREATE INDEX IF NOT EXISTS tk_thuong_character ON tk_thuong(user_id, slot, tran_id);

CREATE UNIQUE INDEX IF NOT EXISTS tk_thuong_khoa ON tk_thuong(khoa);

CREATE INDEX IF NOT EXISTS tk_thuong_match ON tk_thuong(tran_id);

CREATE INDEX IF NOT EXISTS tk_tran_active ON tk_tran(trang_thai, id);

CREATE INDEX IF NOT EXISTS to_cao_ngay ON to_cao (ngay, trang_thai);

CREATE INDEX IF NOT EXISTS viem_de_daily ON viem_de(user_id,slot,ngay);

CREATE INDEX IF NOT EXISTS vuot_ai_daily ON vuot_ai(user_id,slot,ngay);

CREATE INDEX IF NOT EXISTS wallet_journal_account ON wallet_journal(user_id,character_id,id);

CREATE INDEX IF NOT EXISTS wallet_journal_day ON wallet_journal(created_at,currency);

CREATE INDEX IF NOT EXISTS ws_so_het ON ws_so (het);

CREATE TRIGGER IF NOT EXISTS characters_ver AFTER UPDATE OF data ON characters
WHEN NEW.ver = OLD.ver BEGIN UPDATE characters SET ver = ver + 1 WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS portal_revision_immutable_delete BEFORE DELETE ON portal_post_revisions
BEGIN SELECT RAISE(ABORT,'CMS history is immutable'); END;

CREATE TRIGGER IF NOT EXISTS portal_revision_immutable_update BEFORE UPDATE ON portal_post_revisions
BEGIN SELECT RAISE(ABORT,'CMS history is immutable'); END;

CREATE TRIGGER IF NOT EXISTS pve_character_visit AFTER UPDATE OF data ON characters
WHEN CASE WHEN json_valid(OLD.data) AND json_valid(NEW.data) THEN
  typeof(COALESCE(json_extract(OLD.data, '$.viTri.z'), json_extract(OLD.data, '$.srv.vt.z'), 0)) IN ('integer', 'real')
  AND typeof(COALESCE(json_extract(NEW.data, '$.viTri.z'), json_extract(NEW.data, '$.srv.vt.z'), 0)) IN ('integer', 'real')
  AND COALESCE(json_extract(OLD.data, '$.viTri.z'), json_extract(OLD.data, '$.srv.vt.z'), 0)
      IS NOT COALESCE(json_extract(NEW.data, '$.viTri.z'), json_extract(NEW.data, '$.srv.vt.z'), 0)
ELSE 0 END
BEGIN UPDATE pve_visits SET revision = revision + 1 WHERE character_id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trade_single_account BEFORE INSERT ON giao_dich WHEN EXISTS (SELECT 1 FROM giao_dich WHERE a_user IN (NEW.a_user,NEW.b_user) OR b_user IN (NEW.a_user,NEW.b_user)) BEGIN SELECT RAISE(ABORT,'trade_account_busy'); END;

CREATE TRIGGER IF NOT EXISTS wallet_journal_delete AFTER DELETE ON characters BEGIN
 INSERT INTO wallet_journal(user_id,character_id,slot,currency,kind,before_balance,after_balance,delta) SELECT OLD.user_id,OLD.id,OLD.slot,'gold','delete',coalesce(json_extract(OLD.data,'$.gold'),0),0,0-coalesce(json_extract(OLD.data,'$.gold'),0) WHERE 0!=coalesce(json_extract(OLD.data,'$.gold'),0);
 INSERT INTO wallet_journal(user_id,character_id,slot,currency,kind,before_balance,after_balance,delta) SELECT OLD.user_id,OLD.id,OLD.slot,'xu','delete',coalesce(json_extract(OLD.data,'$.xu'),0),0,0-coalesce(json_extract(OLD.data,'$.xu'),0) WHERE 0!=coalesce(json_extract(OLD.data,'$.xu'),0);
END;

CREATE TRIGGER IF NOT EXISTS wallet_journal_insert AFTER INSERT ON characters BEGIN
 INSERT INTO wallet_journal(user_id,character_id,slot,currency,kind,before_balance,after_balance,delta) SELECT NEW.user_id,NEW.id,NEW.slot,'gold','insert',0,coalesce(json_extract(NEW.data,'$.gold'),0),coalesce(json_extract(NEW.data,'$.gold'),0)-0 WHERE coalesce(json_extract(NEW.data,'$.gold'),0)!=0;
 INSERT INTO wallet_journal(user_id,character_id,slot,currency,kind,before_balance,after_balance,delta) SELECT NEW.user_id,NEW.id,NEW.slot,'xu','insert',0,coalesce(json_extract(NEW.data,'$.xu'),0),coalesce(json_extract(NEW.data,'$.xu'),0)-0 WHERE coalesce(json_extract(NEW.data,'$.xu'),0)!=0;
END;

CREATE TRIGGER IF NOT EXISTS wallet_journal_no_delete BEFORE DELETE ON wallet_journal BEGIN SELECT RAISE(ABORT,'journal-immutable'); END;

CREATE TRIGGER IF NOT EXISTS wallet_journal_no_update BEFORE UPDATE ON wallet_journal BEGIN SELECT RAISE(ABORT,'journal-immutable'); END;

CREATE TRIGGER IF NOT EXISTS wallet_journal_update AFTER UPDATE OF data ON characters BEGIN
 INSERT INTO wallet_journal(user_id,character_id,slot,currency,kind,before_balance,after_balance,delta) SELECT NEW.user_id,NEW.id,NEW.slot,'gold','update',coalesce(json_extract(OLD.data,'$.gold'),0),coalesce(json_extract(NEW.data,'$.gold'),0),coalesce(json_extract(NEW.data,'$.gold'),0)-coalesce(json_extract(OLD.data,'$.gold'),0) WHERE coalesce(json_extract(NEW.data,'$.gold'),0)!=coalesce(json_extract(OLD.data,'$.gold'),0);
 INSERT INTO wallet_journal(user_id,character_id,slot,currency,kind,before_balance,after_balance,delta) SELECT NEW.user_id,NEW.id,NEW.slot,'xu','update',coalesce(json_extract(OLD.data,'$.xu'),0),coalesce(json_extract(NEW.data,'$.xu'),0),coalesce(json_extract(NEW.data,'$.xu'),0)-coalesce(json_extract(OLD.data,'$.xu'),0) WHERE coalesce(json_extract(NEW.data,'$.xu'),0)!=coalesce(json_extract(OLD.data,'$.xu'),0);
END;

CREATE TRIGGER IF NOT EXISTS wallet_validate_insert BEFORE INSERT ON characters WHEN (coalesce(json_extract(NEW.data,'$.gold'),0) < 0 OR coalesce(json_extract(NEW.data,'$.gold'),0) > 9007199254740991 OR (json_type(NEW.data,'$.gold') IS NOT NULL AND json_type(NEW.data,'$.gold') != 'integer')) OR (coalesce(json_extract(NEW.data,'$.xu'),0) < 0 OR coalesce(json_extract(NEW.data,'$.xu'),0) > 9007199254740991 OR (json_type(NEW.data,'$.xu') IS NOT NULL AND json_type(NEW.data,'$.xu') != 'integer')) BEGIN SELECT RAISE(ABORT,'wallet-balance'); END;

CREATE TRIGGER IF NOT EXISTS wallet_validate_update BEFORE UPDATE OF data ON characters WHEN (coalesce(json_extract(NEW.data,'$.gold'),0) < 0 OR coalesce(json_extract(NEW.data,'$.gold'),0) > 9007199254740991 OR (json_type(NEW.data,'$.gold') IS NOT NULL AND json_type(NEW.data,'$.gold') != 'integer')) OR (coalesce(json_extract(NEW.data,'$.xu'),0) < 0 OR coalesce(json_extract(NEW.data,'$.xu'),0) > 9007199254740991 OR (json_type(NEW.data,'$.xu') IS NOT NULL AND json_type(NEW.data,'$.xu') != 'integer')) BEGIN SELECT RAISE(ABORT,'wallet-balance'); END;
