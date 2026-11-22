import {loi} from './util.js';

// Explicit staging isolation only. Does not repair legacy combat/economy.
// Keep disabled in production until its independent release gates are met.
const allowedNames = env => String(env.STAGING_ALLOWED_ACCOUNTS ?? env.STAGING_COMBAT_QA_ACCOUNT ?? '').split(',').map(s => s.trim()).filter(Boolean);

// Candidate-2 (F4): public registration is closed while STAGING_SAFE_MODE=1 — only an
// allowlisted name may be created (the QA accounts already exist; this just stops strangers
// from filling users). Returns a Response to refuse, or null to continue.
export function stagingRegisterAccess(env, ten) {
  if (env.STAGING_SAFE_MODE !== '1') return null;
  const names = allowedNames(env);
  if (!names.length) return loi(503, 'Staging chưa có tài khoản kiểm thử được chỉ định', 'staging-closed');
  if (!names.includes(ten)) return loi(403, 'Staging đóng đăng ký công khai', 'staging-private');
  return null;
}

export function stagingAccess(env, user) {
  if (env.STAGING_SAFE_MODE !== '1') return null;
  const names = allowedNames(env);
  if (!names.length) return loi(503, 'Staging chưa có tài khoản kiểm thử được chỉ định', 'staging-closed');
  if (!user || !names.includes(user.ten)) return loi(403, 'Staging chỉ dành cho tài khoản kiểm thử được chỉ định', 'staging-private');
  return null;
}
