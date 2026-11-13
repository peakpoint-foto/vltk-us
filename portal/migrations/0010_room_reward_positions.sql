-- Additive source positions. Legacy receipts are retained without backfill.
-- Rollback: leave this table intact and roll forward; do not discard replay data.
CREATE TABLE IF NOT EXISTS room_reward_positions (
  receipt_id TEXT NOT NULL PRIMARY KEY REFERENCES room_rewards(id) ON DELETE CASCADE,
  producer TEXT NOT NULL,
  sequence INTEGER NOT NULL CHECK(sequence > 0),
  published_at INTEGER NOT NULL CHECK(published_at >= 0),
  UNIQUE(producer, sequence)
);
