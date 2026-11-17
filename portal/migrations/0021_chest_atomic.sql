-- Preserve legacy duplicate receipts for explicit reconciliation; this unique
-- index deliberately fails if duplicates exist rather than deleting receipts.
CREATE TABLE IF NOT EXISTS ruong_tb(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,ma INTEGER NOT NULL,bai INTEGER NOT NULL,exp INTEGER NOT NULL,gold INTEGER NOT NULL,vat TEXT NOT NULL,ngay TEXT NOT NULL,luc TEXT NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS chest_once ON ruong_tb(user_id,slot,ngay,ma);
