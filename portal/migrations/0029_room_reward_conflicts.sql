-- T09 Mức 1: sổ conflict bền vững của publisher room-reward (bản sao đầy đủ của grant đang conflict).
-- Chỉ cộng thêm; publisher cũ bỏ qua bảng này nên rollback mã không cần hạ schema. Không dùng làm bằng chứng ACK.
-- Khóa (id, grant_hash): mỗi phiên bản grant (SHA-256 của JSON chuẩn hóa) là một hàng riêng, nên outbox bị ghi đè cùng id không làm mất bản cũ.
-- resolved=1 chỉ do tools/ops/room-reward-reconcile.mjs đặt.
CREATE TABLE IF NOT EXISTS room_reward_conflicts(id TEXT NOT NULL,grant_hash TEXT NOT NULL,reason TEXT NOT NULL,grant TEXT NOT NULL,first_seen INTEGER NOT NULL,last_seen INTEGER NOT NULL,resolved INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(id,grant_hash));
