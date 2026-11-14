-- Acknowledged source-forgetting watermark; retained after receipt compaction.
-- Roll forward on rollback. Never clear this replay guard independently.
CREATE TABLE IF NOT EXISTS room_reward_checkpoints (
  producer TEXT NOT NULL PRIMARY KEY,
  sequence INTEGER NOT NULL CHECK(sequence >= 0),
  updated_at INTEGER NOT NULL CHECK(updated_at >= 0)
);
