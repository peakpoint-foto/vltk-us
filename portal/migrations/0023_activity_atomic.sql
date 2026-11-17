-- Preserve legacy history. Duplicate Phu Quy owners require reconciliation.
CREATE TABLE IF NOT EXISTS phu_quy(user_id INTEGER NOT NULL,slot INTEGER NOT NULL,luot INTEGER NOT NULL DEFAULT 0,thang INTEGER NOT NULL DEFAULT 0,thua INTEGER NOT NULL DEFAULT 0,luc TEXT,PRIMARY KEY(user_id,slot));
CREATE UNIQUE INDEX IF NOT EXISTS phu_quy_owner ON phu_quy(user_id,slot);
CREATE TABLE IF NOT EXISTS viem_de(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,ngay TEXT NOT NULL,cap INTEGER,ket INTEGER,kn INTEGER,luc TEXT);
CREATE INDEX IF NOT EXISTS viem_de_daily ON viem_de(user_id,slot,ngay);
