// /api/npc-su-kien — cụm 4 (12/11/2026): NPC sự kiện theo tháng (script/sukien_nam/thangN/npc_thangN.lua).
//   thang11 Tửu Dược Sư (tpl 1213): mua Hoàng Linh Chi (30.000 ngân lượng) / Hổ Cốt (1 Tiền Đồng), nấu Tiên Linh Tửu / Hổ Cốt Tửu
//           (1 Hoàng Linh Chi hoặc Hổ Cốt + 1 Linh Chi Thảo + 1 Nhân Sâm Nghìn Năm + 1 Chỉ Huyết Thảo mỗi lần), số lượng 1..999.
//   thang9 / thang10 / thang12: ngoài tháng của mình NPC trả lời đúng câu "đã kết thúc / chưa tới" của bản PC; trong tháng đó bản web CHƯA có chức năng.
// Tháng mở = tháng thật theo giờ VN (backend/src/sukien-nam.js). Tiền Đồng = hero.xu. Hai loại rượu chưa có công dụng trong dữ liệu PC tìm được
// (không có script dùng 6/1/5159, 6/1/5160) nên ở web chúng là vật phẩm cất giữ.
import { SO_O, json, loi } from "../util.js";
import { conCho } from "../luoi.js";
import { themMon } from "../tui.js";
import { coMon, truMon } from "./npchang.js";
import { T11, SL_TOI_DA, thangMo, thangHienTai } from "../sukien-nam.js";

export const LOI_DONG = {
  9: "Sự kiện tháng 9 đã kết thúc. Hẹn gặp lại Đại hiệp vào tháng 9 năm sau!",
  10: "Sự kiện tháng 10 đã kết thúc. Hẹn gặp lại Đại hiệp vào tháng 10 năm sau!",
  11: "Sự kiện tháng 11 đã kết thúc. Hẹn gặp lại Đại hiệp vào tháng 11 năm sau!",
  12: "Giờ phút giáng sinh chưa tới, tuần lộc của ta vẫn đang nghỉ ngơi. Hẹn gặp lại Đại hiệp vào mùa đông nhé!",
};
const luu = (env, nd, slot, hero) => env.DB.prepare(
  "UPDATE characters SET data = ?, sua_luc = datetime('now') WHERE user_id = ? AND slot = ?"
).bind(JSON.stringify(hero), nd.id, slot).run();

export async function npcSuKien(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o) | 0;
  if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật ở ô này");
  let hero; try { hero = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }
  const npcK = String(body.npc || "");
  const m = /^thang(9|10|11|12)$/.exec(npcK);
  if (!m) return loi(400, "NPC không có hệ này");
  const thang = Number(m[1]);
  const viec = String(body.viec || "ds");
  const mo = thangMo(env, thang);
  const nf = (n) => Number(n || 0).toLocaleString("vi-VN");

  if (viec === "ds") {
    if (!mo) return json({ thang, mo: false, dong: LOI_DONG[thang], thangNay: thangHienTai(env) });
    if (thang !== 11) return json({ thang, mo: true, chuaCoWeb: true, dong: "", thangNay: thang });
    const dem = {};
    for (const k of [T11.mua.hlc.k, T11.mua.hc.k, ...T11.thao, T11.nau.utlt.ra, T11.nau.uhct.ra]) dem[k] = coMon(hero, k);
    return json({ thang, mo: true, ten: T11.ten, mua: T11.mua, thao: T11.thao, nau: T11.nau, dem, gold: Math.max(0, Number(hero.gold) || 0), xu: Math.max(0, Number(hero.xu) || 0), toiDa: SL_TOI_DA });
  }
  if (!mo) return loi(409, LOI_DONG[thang], "het-su-kien");
  if (thang !== 11) return loi(409, "Sự kiện tháng này chưa có ở bản web", "chua-mo");

  const n = Number(body.n) | 0;
  if (!Number.isInteger(n) || n < 1 || n > SL_TOI_DA) return loi(400, `Số lượng 1..${SL_TOI_DA}`);
  const tra = (msg, extra = {}) => json({ ok: true, msg, nv: { bag: hero.bag, gold: hero.gold, xu: hero.xu }, ...extra });

  if (viec === "mua") {
    const h = T11.mua[String(body.id || "")];
    if (!h) return loi(400, "NPC không bán món này");
    const tong = h.gia * n;
    if (h.tien === "gold") {
      if ((Number(hero.gold) || 0) < tong) return loi(409, `Không đủ ${nf(tong / 10000)} vạn lượng!`, "thieu-tien");
    } else if ((Number(hero.xu) || 0) < tong) return loi(409, `Không đủ ${nf(tong)} Tiền Đồng!`, "thieu-tien");
    if (!conCho(hero.bag || (hero.bag = []), h.k) && !coMon(hero, h.k)) return loi(409, "Hành trang không đủ chỗ trống!", "het-o");
    if (h.tien === "gold") hero.gold = (Number(hero.gold) || 0) - tong; else hero.xu = (Number(hero.xu) || 0) - tong;
    themMon(hero, h.k, n);
    await luu(env, nd, slot, hero);
    return tra(`Mua thành công ${n} ${h.ten}!`);
  }
  if (viec === "nau") {
    const r = T11.nau[String(body.loai || "")];
    if (!r) return loi(400, "Không có công thức này");
    for (const k of T11.thao) if (coMon(hero, k) < n) return loi(409, `Không có đủ ${n} bộ 3 loại thảo dược!`, "thieu-nguyen-lieu");
    if (coMon(hero, r.goc) < n) return loi(409, `Không đủ ${n} ${r.goc === T11.mua.hlc.k ? "Hoàng Linh Chi" : "Hổ Cốt"}!`, "thieu-nguyen-lieu");
    const bak = JSON.stringify(hero.bag || []);
    for (const k of T11.thao) truMon(hero, k, n);
    truMon(hero, r.goc, n);
    if (!conCho(hero.bag, r.ra) && !coMon(hero, r.ra)) { hero.bag = JSON.parse(bak); return loi(409, "Hành trang cần ít nhất 2 ô trống!", "het-o"); }
    themMon(hero, r.ra, n);
    await luu(env, nd, slot, hero);
    return tra(`Nấu thành công ${n} ${r.ten}!`);
  }
  return loi(400, "việc chưa hỗ trợ: " + viec);
}
