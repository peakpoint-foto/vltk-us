// Server-owned rules. Reward multipliers describe policy; award producers apply
// them only after their own integration tests pass. Never select a realm from UI.
const HOUR = 3_600_000;
const ACTIVITIES = Object.freeze([
  'nhip', 'do', 'cho', 'giao-dich', 'doi', 'nhiem-vu', 'nv',
  'toi', 'dang-xuat', 'chiso', 'tra-cuu', 'xep-hang', 'xem-do',
  'chat', 'lich-hd', 'lich-su', 'tom-tat-phien', 'thong-ke',
  'nhac-hoat-dong', 'ban-be', 'loi-nhan', 'bao-loi', 'to-cao',
  'nhap-phai', 'so-nhap', 'quan-tri', 'supporter', 'weekly', 'vuot-ai', 'drink-stream',
]);
const CTC = Object.freeze({
  realmId: 'ctc', version: 1, expMultiplier: 1, greenOpportunities: 1,
  marketTaxPercent: 10, allowedActivities: ACTIVITIES,
  mintSources: Object.freeze(['exchange', 'donation', 'refund-original']),
  exchange: Object.freeze({goldPerXu: 5_000_000, weeklyLimit: 70, minimumAccountAgeMs: 72*HOUR}),
});
const PHLT = Object.freeze({
  realmId: 'phlt', version: 1, expMultiplier: 2, greenOpportunities: 2,
  marketTaxPercent: 10, allowedActivities: ACTIVITIES,
  mintSources: Object.freeze(['donation', 'refund-original']), exchange: null,
});

export class RealmPolicyError extends Error {
  constructor(code) { super(code); this.name = 'RealmPolicyError'; this.code = code; }
}
export function realmPolicy(env) {
  if (env?.REALM_ID === 'ctc') return CTC;
  if (env?.REALM_ID === 'phlt') return PHLT;
  throw new RealmPolicyError('realm-config');
}
function known(policy) {
  if (policy !== CTC && policy !== PHLT) throw new RealmPolicyError('realm-config');
}
export function assertMintAllowed(policy, source) {
  known(policy);
  if (!policy.mintSources.includes(source)) throw new RealmPolicyError('mint-forbidden');
}
export function assertActivityAllowed(policy, activity) {
  known(policy);
  if (!policy.allowedActivities.includes(activity)) throw new RealmPolicyError('activity-disabled');
}
export function periodKeyVN(nowMs) {
  if (!Number.isSafeInteger(nowMs) || nowMs < 0) throw new RealmPolicyError('period-time');
  const date = new Date(nowMs + 7*HOUR);
  if (!Number.isFinite(date.getTime()) || date.getUTCFullYear() > 9999) throw new RealmPolicyError('period-time');
  const day = date.toISOString().slice(0,10);
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay()+6)%7);
  return {day, week: date.toISOString().slice(0,10)};
}

// Authentication/session endpoints remain available when gameplay is closed.
// This is also used before either WebSocket alias enters a room.
export function requestRealmPolicy(request, env) {
  const path = new URL(request.url).pathname;
  if (path === '/ws' || path === '/api/ws') return realmPolicy(env);
  if (path.startsWith('/api/portal/')) return null; // Portal enforces its own auth/roles and CSRF rules.
  if (!path.startsWith('/api/') || ['GET','HEAD','OPTIONS'].includes(request.method)) return null;
  const route = path.slice(5);
  if (['dang-nhap','dang-ky','dang-xuat'].includes(route)) return null;
  const policy = realmPolicy(env);
  const activity = /^nv\/\d+$/.test(route) ? 'nv' : route.startsWith('quan-tri/') ? 'quan-tri' : route;
  assertActivityAllowed(policy, activity);
  return policy;
}
