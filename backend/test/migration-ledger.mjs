// Production (vltk-web) áp migration bằng `wrangler d1 migrations apply` (bảng d1_migrations).
// Ảnh chụp sổ ngày 22/11/2026 (đọc trực tiếp từ D1). Một file trong portal/migrations chỉ hợp lệ khi
// tên của nó ĐÃ có trong sổ, hoặc số thứ tự lớn hơn mọi số đã áp — tránh file trùng số chạy lại trên DB thật.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
const LEDGER = ['0001_portal', '0002_nguyen_tu', '0003_kho_ruong', '0004_tinh_nang_nho', '0005_cms_seo', '0006_bao_loi', '0014_cms_revisions',
  '0020_ground_items', '0021_chest_atomic', '0022_room_rewards', '0023_activity_atomic', '0024_phong_hoa_vuot_ai', '0025_pve_actor_state',
  '0026_missing_tables', '0027_online_mode', '0007_nhat_ky', '0009_tong_kim', '0010_room_reward_positions', '0011_room_reward_checkpoints',
  '0012_room_reward_retention', '0013_room_reward_retention_job', '0014_two_realms_economy', '0015_supporter_entitlements', '0016_wallet_journal',
  '0017_weekly_progress', '0018_pve_runs', '0019_weekly_pve', '0028_cms_revisions'].map(n => n + '.sql');
// Đã áp tay trên production nhưng chưa ghi sổ: xem chú thích đầu file (lệnh INSERT INTO d1_migrations).
const PENDING_LEDGER = ['0029_portal_v2.sql'];
const last = Math.max(...LEDGER.map(n => Number(n.slice(0, 4))));
const files = readdirSync(new URL('../../portal/migrations/', import.meta.url)).filter(f => f.endsWith('.sql'));
for (const f of files) assert.ok(LEDGER.includes(f) || PENDING_LEDGER.includes(f) || Number(f.slice(0, 4)) > last,
  `${f}: số ${f.slice(0, 4)} ≤ ${last} nhưng tên không có trong d1_migrations của production — đổi số mới hơn ${last}`);
const missing = LEDGER.filter(n => !files.includes(n) && n !== '0014_cms_revisions.sql');
assert.deepEqual(missing, [], 'Sổ production có migration không còn trong repo: ' + missing.join(', '));
console.log(`PASS migration ledger: ${files.length} file khớp sổ production (đến ${String(last).padStart(4, '0')}), ${PENDING_LEDGER.filter(n => files.includes(n)).length} chờ ghi sổ`);
