import {stagingAccess} from './staging-access.js';
import { mo, TEN_COOKIE } from './util.js';
import { giaHanWs } from './wslimit.js';

// No cached authorization: messages sent after revocation must be rejected.
// The periodic caller also closes idle sockets and renews only live leases.
export async function phienWsHopLe(request, env, uid, sockId, renew = false) {
  try {
    const cookie = (request.headers.get('Cookie') || '').split(';').map(s => s.trim()).find(s => s.startsWith(TEN_COOKIE + '='));
    const session = await mo(env, cookie ? cookie.slice(TEN_COOKIE.length + 1) : '');
    if (!session || session.u !== uid) return false;
    // One DB snapshot per message covers existence, revocation, lock and lease.
    const row = await env.DB.prepare('SELECT COALESCE(v.version,0) AS version, k.user_id AS locked, k.den, w.het, u.ten AS account_name FROM users u LEFT JOIN portal_account_versions v ON v.user_id=u.id LEFT JOIN khoa_tk k ON k.user_id=u.id JOIN ws_so w ON w.user_id=u.id AND w.sock=? WHERE u.id=?')
      .bind(sockId, uid).first();
    if (row && stagingAccess(env,{ten:row.account_name})) return false;
    if (!row || Number(row.version) !== Number(session.v || 0) || Number(row.het) <= Date.now()) return false;
    if (row.locked != null && (!row.den || String(row.den) > new Date().toISOString().slice(0, 19).replace('T', ' '))) return false;
    return renew ? await giaHanWs(env, uid, sockId) : true;
  } catch { return false; }
}
