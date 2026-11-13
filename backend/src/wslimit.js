// G6: giới hạn kết nối WebSocket mỗi tài khoản (mặc định 3) + dọn khi đóng.
// Lease được DO gia hạn khi phiên còn hợp lệ; socket mất lease phải đóng.
export const WS_TOI_DA = 3;
const HAN_MS = 5 * 60e3;

export async function moWs(env, uid) {
  const u = Number(uid) | 0;
  if (!u) return null;
  const now = Date.now(), sock = crypto.randomUUID();
  try {
    await env.DB.prepare("DELETE FROM ws_so WHERE het < ?").bind(now).run();
    const r = await env.DB.prepare("INSERT INTO ws_so (user_id, sock, het) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM ws_so WHERE user_id = ? AND het > ?) < ?")
      .bind(u, sock, now + HAN_MS, u, now, WS_TOI_DA).run();
    return r?.meta?.changes === 1 ? sock : null;
  } catch { return null; }
}

export async function giaHanWs(env, uid, sock) {
  const now = Date.now();
  const r = await env.DB.prepare('UPDATE ws_so SET het=? WHERE user_id=? AND sock=? AND het>?')
    .bind(now + HAN_MS, uid, sock, now).run();
  return r?.meta?.changes === 1;
}

export async function conWs(env, uid, sock) {
  const row = await env.DB.prepare('SELECT het FROM ws_so WHERE user_id=? AND sock=?').bind(uid, sock).first();
  return !!row && Number(row.het) > Date.now();
}

export async function dongWs(env, uid, sock) {
  const u = Number(uid) | 0;
  if (!u || !sock) return;
  try { await env.DB.prepare("DELETE FROM ws_so WHERE user_id = ? AND sock = ?").bind(u, String(sock)).run(); } catch { /* bỏ qua */ }
}
