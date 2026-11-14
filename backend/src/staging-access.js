import {loi} from './util.js';

// Explicit staging isolation only. Does not repair legacy combat/economy.
// Keep disabled in production until its independent release gates are met.
export function stagingAccess(env, user) {
  if (env.STAGING_SAFE_MODE !== '1') return null;
  const names = String(env.STAGING_ALLOWED_ACCOUNTS ?? env.STAGING_COMBAT_QA_ACCOUNT ?? '').split(',').map(s => s.trim()).filter(Boolean);
  if (!names.length) return loi(503, 'Staging chưa có tài khoản kiểm thử được chỉ định', 'staging-closed');
  if (!user || !names.includes(user.ten)) return loi(403, 'Staging chỉ dành cho tài khoản kiểm thử được chỉ định', 'staging-private');
  return null;
}
