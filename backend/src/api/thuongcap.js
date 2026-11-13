// /api/thuong-cap (F4): thưởng khi đạt mốc cấp.
// Luật PC (script/global/npchotrotanthu.lua tbReward): mốc 30, 50, 60, 70, 80, 90, 100, 120;
// web bỏ 30 và 90 (thưởng là trang bị Hoàng Kim, web không có) -> backend/src/thuong-cap.json.
// Mỗi mốc nhận MỘT lần (cờ bit trong hero.srv.tc), cần đủ cấp + đủ ô túi; máy chủ tự cộng món.
import { SO_O, json, loi } from "../util.js";
import { themMon } from "../tui.js";
import { conCho, chuanO } from "../luoi.js";
import TC from "../thuong-cap.json";

export const MOC = TC.moc.map((m) => ({ cap: Number(m.cap) | 0, mon: (m.mon || []).map(([k, n]) => [String(k), Math.max(1, Number(n) || 1)]) }));

const luu = (env, nd, slot, hero) => env.DB.prepare(
  "UPDATE characters SET data = ?, sua_luc = datetime('now') WHERE user_id = ? AND slot = ?"
).bind(JSON.stringify(hero), nd.id, slot).run();

// bit i = đã nhận mốc MOC[i]
const daNhan = (srv, i) => ((Number(srv.tc) | 0) >> i & 1) === 1;

export async function thuongCap(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o) | 0;
  if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");

  const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật ở ô này");
  let hero; try { hero = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }
  const srv = hero.srv && typeof hero.srv === "object" ? hero.srv : (hero.srv = {});
  const lvl = Math.max(1, Number(hero.lvl) || 1);
  const ds = () => MOC.map((m, i) => ({ cap: m.cap, mon: m.mon, nhan: daNhan(srv, i), duCap: lvl >= m.cap }));

  const viec = body.viec || "mo";
  if (viec === "mo" || viec === "xem") return json({ ds: ds(), lvl });
  if (viec !== "nhan") return loi(400, "việc chưa hỗ trợ: " + viec);

  const cap = Number(body.cap) | 0;
  const i = MOC.findIndex((m) => m.cap === cap);
  if (i < 0) return loi(400, "Mốc cấp không có trong bảng thưởng: " + cap);
  if (daNhan(srv, i)) return loi(409, "Đã nhận thưởng mốc " + cap + " rồi", "da-nhan");
  if (lvl < cap) return loi(409, `Cần đạt cấp ${cap} (đang ${lvl})`, "chua-du-cap");

  // đủ ô túi: món chồng được vào chồng có sẵn thì không cần ô; còn lại phải còn ô trống
  const bag = Array.isArray(hero.bag) ? hero.bag : (hero.bag = []);
  if (chuanO(bag) > 0) return loi(409, "Túi đang có món không xếp được vào lưới — dọn túi rồi thử lại", "tui-loi");
  for (const [k, n] of MOC[i].mon) {
    const co = bag.find((b) => b && String(b.k) === k);
    const conChua = co ? Math.max(0, 99 - (Number(co.n) || 0)) : 0;
    if (n > conChua && !conCho(bag, k)) return loi(409, "Túi không đủ ô cho phần thưởng — dọn túi rồi thử lại", "tui-day");
  }

  for (const [k, n] of MOC[i].mon) themMon(hero, k, n);
  srv.tc = (Number(srv.tc) | 0) | (1 << i);
  await luu(env, nd, slot, hero);
  const mon = MOC[i].mon.map(([k, n]) => `${k} ×${n}`).join(", ");
  return json({
    ds: ds(), lvl, nv: hero,
    msg: `Nhận thưởng cấp ${cap}: ${mon}`,
  });
}
