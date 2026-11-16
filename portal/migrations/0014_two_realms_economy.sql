-- Forward-only accounting. Apply before enabling exchange; no runtime auto-heal.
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
CREATE TABLE IF NOT EXISTS economy_quota (
  realm_id TEXT NOT NULL CHECK(realm_id IN ('ctc','phlt')),
  user_id INTEGER NOT NULL,
  period TEXT NOT NULL,
  kind TEXT NOT NULL,
  used INTEGER NOT NULL CHECK(typeof(used)='integer' AND used BETWEEN 0 AND 9007199254740991),
  PRIMARY KEY(realm_id,user_id,period,kind)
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
CREATE INDEX IF NOT EXISTS economy_receipts_account ON economy_receipts(realm_id,user_id,period);
CREATE INDEX IF NOT EXISTS economy_ledger_time ON economy_ledger(realm_id,created_at,currency,reason);
