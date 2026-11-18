// Nhiệm vụ tối thiểu (11/11/2026): dữ liệu nhiệm vụ PC không có trong repo (tasklist.ini = script relay),
// nên dựng chuỗi nhiệm vụ NGÀY đơn giản do MÁY CHỦ giữ: đánh N quái thường hôm nay → nhận EXP.
// Trạng thái nằm trong hero.nvDaily = { ngay: "YYYY-MM-DD", dem, nhan }.
import { SO_O, json, loi } from "../util.js";
import EXP_TABLE from "../exp-table.json";
import { GH } from "../gioihan.js";
import {realmExpAward} from '../reward-policy.js';
import {periodKeyVN} from '../realm-policy.js';

const need = (lvl) => Number(EXP_TABLE[Math.min(Math.max(1, lvl) - 1, EXP_TABLE.length - 1)]) || 1e9;
const homNay = () => periodKeyVN(Date.now()).day;

// đọc trạng thái nhiệm vụ (tự làm mới theo ngày)
export function trangThai(hero) {
  const d = hero.nvDaily && hero.nvDaily.ngay === homNay() ? hero.nvDaily : (hero.nvDaily = { ngay: homNay(), dem: 0, nhan: 0 });
  return { ten: "Diệt quái hôm nay", can: GH.nv.can, dem: Math.max(0, Number(d.dem) || 0), daNhan: !!d.nhan, thuong: Math.round(need(hero.lvl || 1) / GH.nv.chia) };
}

// cộng tiến độ khi máy chủ nhận kill (gọi từ nhip)
export function congTienDo(hero, n = 1) {
  const s = trangThai(hero);
  if (!s.daNhan) hero.nvDaily.dem = Math.min(GH.nv.can, s.dem + Math.max(0, n));
}

export async function nhiemVu(c) {
  const { request, env, url, phuong, nd } = c;
  const body = phuong === "POST" ? await request.json().catch(() => ({})) : {};
  const slot = Number((phuong === "POST" ? body.o : null) ?? url.searchParams.get("o") ?? 0) | 0;
  if (phuong === "POST" && body.o != null) { /* ô lấy từ query cho đồng nhất */ }
  if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(404, "Chưa có nhân vật ở ô này");
  const hero = JSON.parse(row.data);
  const s = trangThai(hero);
  // Realm policy scales quest EXP only when this worker is deployed as a realm.
  if (env?.REALM_ID) s.thuong = realmExpAward(env, s.thuong, 'daily-quest');

  if (phuong === "GET") return json({ o: slot, nv: s });

  // POST: nhận thưởng
  if (body.viec !== "nhan") return loi(400, "việc chưa hỗ trợ");
  if (s.daNhan) return loi(409, "Hôm nay đã nhận rồi");
  if (s.dem < s.can) return loi(409, `Chưa đủ ${s.can} quái (mới ${s.dem})`);
  let exp = Math.max(0, Number(hero.exp) || 0), lvl = Math.max(1, Number(hero.lvl) || 1);
  exp += s.thuong;
  while (lvl < EXP_TABLE.length && exp >= (EXP_TABLE[lvl - 1] || 1e9)) { exp -= EXP_TABLE[lvl - 1]; lvl += 1; }
  hero.exp = exp; hero.lvl = lvl;
  hero.nvDaily.nhan = 1;
  await env.DB.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now') WHERE user_id = ? AND slot = ?")
    .bind(JSON.stringify(hero), nd.id, slot).run();
  return json({ nv: { ...trangThai(hero), thuong: s.thuong }, hero: { exp, lvl }, msg: `Nhận thưởng nhiệm vụ: +${s.thuong} EXP` });
}
