// Nâng cấp chiêu do MÁY CHỦ quyết khi người chơi dùng chiêu (11/11/2026).
// Trước đây `luyen` (số lần trúng của từng chiêu, client gửi mỗi nhịp) chỉ dùng để cảnh báo; cấp chiêu
// hoàn toàn do client tự đặt trong `PUT /api/nv`.
//
// Luật (web chọn, GH.luyen): mỗi cấp cần `soLan × (cấp hiện tại + 1)` lần trúng; cấp không vượt
// min(giới hạn riêng của chiêu, cấp nhân vật − req + 1) và không vượt quỹ điểm kỹ năng (trừ chiêu LUYỆN).
import LIMIT from "./skill-gioi-han.json";
import { GH } from "./gioihan.js";

export function congLuyen(hero, ds) {
  if (!Array.isArray(ds) || !ds.length) return 0;
  const skills = hero.skills && typeof hero.skills === "object" ? hero.skills : (hero.skills = {});
  const srv = hero.srv && typeof hero.srv === "object" ? hero.srv : (hero.srv = {});
  const loi = srv.luyen && typeof srv.luyen === "object" ? srv.luyen : (srv.luyen = {});
  const min = hero.skMin && typeof hero.skMin === "object" ? hero.skMin : {};
  const luyenSet = new Set(LIMIT.luyen);
  const lvl = Math.max(1, Number(hero.lvl) || 1);
  const skTong = LIMIT.skPtsMoiCap * (lvl - 1) + Math.max(0, Number(hero.mt) || 0);
  const daDung = () => Object.entries(skills).reduce((t, [id, v]) =>
    t + (luyenSet.has(Number(id)) ? 0 : Math.max(0, (Number(v) || 0) - (Number(min[id]) || 0))), 0);

  let len = 0;
  for (const e of ds.slice(0, 40)) {
    const id = Number(Array.isArray(e) ? e[0] : e) | 0;
    const n = Math.max(1, Math.min(5000, Number(Array.isArray(e) ? e[1] : 1) || 1));
    const g = LIMIT.chieu[String(id)];
    if (!id || !g) continue;
    let cap = Math.max(0, Number(skills[String(id)]) || 0);
    if (cap <= 0) continue;                       // chưa học thì không tự lên cấp
    const toiDa = Math.min(g.max, lvl - g.req + 1);
    let dung = (Number(loi[String(id)]) || 0) + n;
    while (cap < toiDa && dung >= GH.luyen.soLan * (cap + 1)) {
      if (!luyenSet.has(id) && daDung() + 1 > skTong) break;   // hết điểm kỹ năng
      dung -= GH.luyen.soLan * (cap + 1);
      cap += 1; len += 1;
    }
    skills[String(id)] = cap;
    loi[String(id)] = dung;
  }
  hero.skills = skills;
  return len;
}

// Điểm kỹ năng còn lại (dẫn xuất) — dùng chung cho nhip và PUT /api/nv
export function diemKyNang(hero) {
  const skills = hero.skills && typeof hero.skills === "object" ? hero.skills : {};
  const min = hero.skMin && typeof hero.skMin === "object" ? hero.skMin : {};
  const luyenSet = new Set(LIMIT.luyen);
  const lvl = Math.max(1, Number(hero.lvl) || 1);
  const tong = LIMIT.skPtsMoiCap * (lvl - 1) + Math.max(0, Number(hero.mt) || 0);
  const dung = Object.entries(skills).reduce((t, [id, v]) =>
    t + (luyenSet.has(Number(id)) ? 0 : Math.max(0, (Number(v) || 0) - (Number(min[id]) || 0))), 0);
  return { tong, dung, con: Math.max(0, tong - dung) };
}
