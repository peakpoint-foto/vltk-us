// Dọn hiện diện của tài khoản ngay khi đóng trang (navigator.sendBeacon ở src/game/net.js:240).
// Không có route này trước đây: beacon rơi vào 501, hiện diện "ma" tồn tại tới khi donRac (120 s).
import { json } from '../util.js';
import { zoneNhanVat } from '../zone.js';
import { chanViec } from '../gioihan-viec.js';

export async function thoat(c) {
  const { env, nd } = c;
  // Beacon chỉ chạy khi rời trang; chặn bot gọi liên tục (mỗi lượt tối đa 3 lượt fetch DO).
  const chan = await chanViec(env, nd, 'thoat', { toiDa: 30, cuaMs: 60000 });
  if (chan) return chan;
  const rows = await env.DB.prepare('SELECT data FROM characters WHERE user_id = ?').bind(nd.id).all();
  let n = 0;
  for (const row of rows.results || []) {
    let hero;
    try { hero = JSON.parse(row.data); } catch { continue; }
    const ten = String(hero?.name || '');
    const zone = zoneNhanVat(hero);
    if (!ten || !Number.isInteger(zone) || zone <= 0) continue;
    try {
      const r = await env.PHONG.get(env.PHONG.idFromName('zone-' + zone)).fetch('https://phong/roi', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ten }),
      });
      if (!r.ok) continue;
      const j = await r.json().catch(() => ({}));
      if (j && j.ok) n++;
    } catch { /* DO không phản hồi: bỏ qua, donRac sẽ dọn */ }
  }
  return json({ ok: 1, n });
}
