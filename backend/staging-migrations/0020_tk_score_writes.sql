-- Additive. Apply before the durable PvP/score writer worker is released.
-- Keep receipts while a server delta can be retried; do not truncate on deploy.
CREATE TABLE IF NOT EXISTS tk_score_writes (
  id TEXT PRIMARY KEY CHECK(length(id)=36),
  tran_id INTEGER NOT NULL REFERENCES tk_tran(id) ON DELETE CASCADE,
  tong INTEGER NOT NULL CHECK(typeof(tong)='integer' AND tong>=0),
  kim INTEGER NOT NULL CHECK(typeof(kim)='integer' AND kim>=0),
  luc INTEGER NOT NULL CHECK(typeof(luc)='integer' AND luc>=0),
  CHECK(tong+kim>0)
);
CREATE INDEX IF NOT EXISTS tk_score_writes_match ON tk_score_writes(tran_id,luc);
