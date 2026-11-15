CREATE TABLE IF NOT EXISTS supporter_entitlements (
  realm_id TEXT NOT NULL CHECK(realm_id IN ('ctc','phlt')),
  user_id INTEGER NOT NULL,
  sku TEXT NOT NULL CHECK(sku='supporter-badge-v1'),
  receipt_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY(realm_id,user_id,sku),
  FOREIGN KEY(realm_id,receipt_id) REFERENCES economy_receipts(realm_id,receipt_id)
);
