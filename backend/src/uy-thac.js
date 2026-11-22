// ỦY THÁC (17/11/2026) — máy chủ cày thay khi nhân vật đang TỰ ĐÁNH ở bãi luyện công mà vắng mặt quá `vangGiay`.
// Luật chốt (Q&A 16–17/11, docs claude/ke-hoach-chot-20261117.md mục 3):
//   • Bãi: 38 bãi luyện công (travel-catalog kind chính/phụ). Bãi chung tính như bãi riêng (không +10 %); không phó bản, thuyền, thành.
//   • Tốc độ: ĐO từ kill máy chủ đã chấp nhận (nhip.js) khi đang tự đánh ở bãi đó, một mình (bỏ nhịp có tăng ích). Chưa đo bãi này
//     → không ủy thác, báo lý do. Bãi quái vượt cấp nhân vật quá GH.nhip.chenhCapBai → chặn. Thưởng = tiLe (30 %).
//   • Thưởng: kinh nghiệm + tiền + đồ (nhặt theo thẻ Nhặt đồ của Trợ Thủ; túi đầy thì bán). Không tốn thuốc, không chết, không độ luyện.
//   • Giờ: 2 giờ/ngày miễn phí; Bạch Câu Hoàn Đặc Biệt (ms:1157) chỉ CỘNG GIỜ (+4 giờ/viên, vẫn 30 %); tổng tối đa 6 giờ/ngày (0 giờ VN
//     tính lại); giờ Bạch Câu Hoàn chưa dùng giữ qua ngày. Mỗi lần vắng chốt MỘT biên nhận, chia lô 2.000 kill/lượt (phần dư giữ ở ut.du), trần 4.000 kill/ngày.
// Quái/rơi dùng đúng các hàm của /api/nhip (bảng native-spawns, mob-hp, drop-weighted, trangbi) — không có bảng thưởng riêng.
import { ymdVN } from "./gio.js";
import { GH, killCanThiet } from "./gioihan.js";
import EXP_TABLE from "./exp-table.json";
import BAI from "./bai-cap.json";
import CATALOG from "./travel-catalog.json";
import SPAWN from "./native-spawns.json";
import ITEMS from "./item-catalog.json";
import GIA_THUOC from "./gia-thuoc.json";
import { quaiDaBiet } from "./mobhp.js";
import { capQuaiNguon } from "./map-native-levels.js";
import { sinhQuaiNguon } from "./native-spawns.js";
import { normalDropRewards, eliteDropRewards, dropItemKey } from "./drop-weighted.js";
import { roiTrangBiNguon } from "./trangbi.js";
import { dropLuck } from "./npc-luck.js";
import { nhanMon } from "./tui.js";
import { chuanNhat, nhatMon } from "../../src/game/auto.js";
import { giaBanMon } from "./gia-ban-mon.js";

import { UT } from "./uy-thac-luat.js";
export { UT };

export const BAI_UY_THAC = new Set(Object.entries(CATALOG.zones).filter(([, z]) => z.kind === "chính" || z.kind === "phụ").map(([id]) => String(id)));
export const laBaiUyThac = (zone) => BAI_UY_THAC.has(String(zone));

const BAI_CAP = BAI.bai || {};
const need = (l) => EXP_TABLE[Math.min(Math.max(l - 1, 0), EXP_TABLE.length - 1)] || 1e9;
const utOf = (hero) => { const s = hero.srv && typeof hero.srv === "object" ? hero.srv : (hero.srv = {}); return s.ut && typeof s.ut === "object" ? s.ut : (s.ut = {}); };
const capBai = (zone) => { const c = BAI_CAP[String(zone)]; return c ? Number(c[0]) || 0 : 0; };

// ---- ĐO TỐC ĐỘ -----------------------------------------------------------------------------------------------------------------
// Gọi sau mỗi nhịp đã xử lý kill: `kills` = số kill máy chủ ĐÃ CHẤP NHẬN trong nhịp, `giay` = giây thật kể từ nhịp trước.
export function ghiMau(hero, { zone, giay, kills, auto, tangIch = false }) {
  if (!auto || tangIch || !laBaiUyThac(zone)) return;
  if (!(giay > 0) || giay > UT.nhipLienTuc) return;
  const ut = utOf(hero), toc = ut.toc && typeof ut.toc === "object" ? ut.toc : (ut.toc = {});
  const m = Array.isArray(toc[zone]) ? toc[zone] : (toc[zone] = [0, 0]);
  m[0] += Math.max(0, kills | 0); m[1] += giay;
  if (m[1] > UT.doGiuToiDa) { m[0] /= 2; m[1] /= 2; }
}
// Đánh dấu trạng thái SAU nhịp: đang tự đánh ở bãi luyện công thì vắng quá vangGiay sẽ ủy thác tại bãi này.
export function danhDau(hero, { bay, zone, auto }) {
  const ut = utOf(hero);
  ut.t = bay; ut.z = Number(zone) | 0; ut.dang = auto && laBaiUyThac(zone) ? 1 : 0;
}
const daDo = (m) => Array.isArray(m) && m[0] >= UT.doToiThieuKill && m[1] >= UT.doToiThieuGiay;
// tốc độ kill/giây của bãi `zone`: chỉ dùng mẫu đo đúng bãi đó; chưa đo bãi này thì null (không lấy bãi khác)
export function tocBai(hero, zone) {
  const toc = (hero.srv && hero.srv.ut && hero.srv.ut.toc) || {};
  if (!daDo(toc[zone])) return null;
  const m = toc[zone];
  return { bai: Number(zone), toc: Math.min(UT.tocToiDa, m[0] / m[1]), tuBaiKhac: false };
}

// Bãi có quái vượt cấp nhân vật quá ngưỡng của /api/nhip thì không ủy thác (chặn cày bãi cao).
export function capQuaCao(hero, zone) {
  const cap = BAI_CAP[String(zone)];
  if (!cap) return false;
  const lvl = Math.max(1, Number(hero && hero.lvl) || 1);
  return Math.max(Number(cap[0]) || 0, Number(cap[1]) || 0) > lvl + GH.nhip.chenhCapBai;
}

// ---- GIỜ -----------------------------------------------------------------------------------------------------------------------
export function gioConLai(hero, now = Date.now()) {
  const ut = utOf(hero), hom = ymdVN(now);
  const fr = ut.ngay === hom ? Number(ut.fr) || 0 : 0, bu = ut.ngay === hom ? Number(ut.bu) || 0 : 0;
  const conNgay = Math.max(0, UT.gioNgay * 3600 - fr - bu), conMienPhi = Math.max(0, UT.gioMienPhi * 3600 - fr), bch = Math.max(0, Number(hero.bch) || 0);
  return { hom, fr, bu, conNgay, conMienPhi, bch, duoc: Math.min(conNgay, conMienPhi + bch) };
}
export function congBachCau(hero, gio = UT.gioMoiBch) { hero.bch = Math.max(0, Number(hero.bch) || 0) + Math.max(0, gio) * 3600; return hero.bch; }

// ---- MÔ PHỎNG ------------------------------------------------------------------------------------------------------------------
function quaiBai(zone) {
  const rec = (SPAWN.maps[String(zone)] || {}).records || {};
  const ds = Object.entries(rec).filter(([m]) => quaiDaBiet(m)).map(([m, rows]) => [m, rows.reduce((a, r) => a + r[2], 0)]).filter(([, w]) => w > 0);
  return { ds, tong: ds.reduce((a, [, w]) => a + w, 0) };
}
const tenMon = (k) => { const id = String(k).replace(/^\D+/, ""); return ITEMS[id] || ""; };
const laThuoc = (k) => Object.hasOwn(GIA_THUOC.gia || {}, String(k));

// Chạy `n` kill ở bãi `zone`. hero được cập nhật (kinh nghiệm, cấp, tiền, túi). Trả về biên nhận thô.
export function chayMo(hero, zone, n, giay, rnd = Math.random) {
  const G = GH.nhip, nhat = chuanNhat(hero.auto && hero.auto.nhat), { ds, tong } = quaiBai(zone);
  const R = { quai: 0, ta: 0, trum: 0, kn: 0, len: 0, tien: 0, ban: 0, banTien: 0, day: 0, bo: 0, giu: [], giuN: 0, giuD: {}, dacBiet: {} };
  if (!tong) return R;
  const lvl0 = Math.max(1, Number(hero.lvl) || 1);
  let lvl = lvl0, exp = Math.max(0, Number(hero.exp) || 0), expDa = 0;
  const luck = dropLuck(hero, giay);
  const laTrangSuc = (k) => /nhẫn|dây chuyền|ngọc bội/i.test(tenMon(k));
  const nhan = (m, d) => {
    if (!nhatMon(nhat, m, laTrangSuc)) { R.bo++; return; }
    if (!nhanMon(hero, d)) {   // túi đầy: trang bị / thuốc bán cho NPC; đồ đặc biệt (đồ chí, mật đồ, Thủy Tinh…) không bán giá rẻ → bỏ qua
      if (m.loai === "db") { R.bo++; return; }
      const tien = giaBanMon(d.k); hero.gold = (Number(hero.gold) || 0) + tien; R.day++; R.banTien += tien; return;
    }
    if (m.loai === "do" || m.loai === "thuoc" || m.loai === "db") { R.giuN++; if (m.loai === "do") R.giuD[m.dong] = (R.giuD[m.dong] || 0) + 1; else R.dacBiet[m.ten || String(m.k)] = (R.dacBiet[m.ten || String(m.k)] || 0) + 1; }
    if (m.loai === "do" && R.giu.length < UT.giuToiDa) R.giu.push({ n: m.ten || String(m.k), d: m.dong });
  };
  for (let i = 1; i <= n; i++) {
    let r = rnd() * tong, mobId = ds[ds.length - 1][0];
    for (const [m, w] of ds) { if (r < w) { mobId = m; break; } r -= w; }
    const sp = sinhQuaiNguon(zone, mobId, rnd); if (!sp) continue;
    const cap = BAI_CAP[String(zone)];
    const lvThat = capQuaiNguon(zone, Number(mobId), sp.level, 0) ?? (cap ? Math.min(Math.max(sp.level, cap[0]), cap[1]) : sp.level);
    const mobLvl = Math.min(lvThat, lvl + G.vuotCapQuai);
    const thuLinh = i % UT.thuLinh === 0, tinhAnh = !thuLinh && i % UT.tinhAnh === 0;
    const kind = thuLinh ? 1 : tinhAnh ? 2 : 0, mult = thuLinh ? 6 : tinhAnh ? 2 : 1;
    R.quai++; if (thuLinh) R.trum++; else if (tinhAnh) R.ta++;
    const e = Math.max(1, Math.round((need(mobLvl) / killCanThiet(mobLvl)) * mult));
    exp += e; expDa += e;
    while (lvl < EXP_TABLE.length && exp >= need(lvl)) { exp -= need(lvl); lvl += 1; }
    const w = kind === 0 ? normalDropRewards(zone, mobId, lvThat, sp.series, rnd) : eliteDropRewards(zone, mobId, lvThat, sp.series, rnd);
    if (!w) continue;
    if (w.money > 0) { if (nhat.tien) { hero.gold = (Number(hero.gold) || 0) + w.money; R.tien += w.money; } else R.bo++; }
    for (const row of w.rows) {
      const [genre, detail, particular] = row;
      if (genre === 0) {
        const tb = roiTrangBiNguon(zone, mobId, lvThat, row, kind !== 0, luck, { series: sp.series, random: rnd });
        if (tb) nhan({ loai: "do", ten: tenMon(tb.k), k: tb.k, dong: Array.isArray(tb.d) ? tb.d.length : 0, dl: tb.d || [] }, { ...tb, k: String(tb.k), n: 1, m: mobLvl });
      } else {
        const iid = dropItemKey(genre, detail, particular);
        if (iid) nhan({ loai: laThuoc(iid) ? "thuoc" : "db", ten: tenMon(iid), k: iid }, { k: String(iid), n: 1 });
      }
    }
  }
  hero.exp = exp; hero.lvl = lvl;
  R.kn = expDa; R.len = lvl - lvl0;
  return R;
}

// ---- CHỐT ----------------------------------------------------------------------------------------------------------------------
// Gọi ở ĐẦU nhịp đã nạp hero. Trả về biên nhận (client: j.uyThac → baoUyThac) hoặc null nếu không phải trường hợp ủy thác.
export function chot(hero, { now = Date.now(), rnd = Math.random } = {}) {
  const ut = hero.srv && hero.srv.ut;
  if (!ut) return null;
  const du = Math.max(0, Number(ut.du) || 0);
  if (!du && (!ut.dang || !ut.t)) return null;
  const vangMoi = ut.dang && ut.t ? Math.max(0, (now - Number(ut.t)) / 1000) : 0;
  if (!du && vangMoi < UT.vangGiay) return null;
  const vang = du + vangMoi;
  const zone = Number(ut.z) | 0, g = gioConLai(hero, now);
  ut.ngay = g.hom; ut.fr = g.fr; ut.bu = g.bu;
  if (ut.knNgay !== g.hom) { ut.knNgay = g.hom; ut.knDa = 0; }
  const baseRep = { baiId: zone, vang: Math.round(vang), tiLe: UT.tiLe, gioNgay: UT.gioNgay, giay: 0, quai: 0, ta: 0, trum: 0, toc: 0, kn: 0, len: 0, tien: 0, banTien: 0, ban: 0, day: 0, bo: 0, giu: [], giuN: 0, giuD: {}, dacBiet: {} };
  const bo = () => { ut.du = 0; ut.dang = 0; };
  if (capQuaCao(hero, zone)) { bo(); return { ...baseRep, quaCap: 1, conGiay: g.duoc, bch: g.bch }; }
  const t = tocBai(hero, zone);
  if (!t) { bo(); return { ...baseRep, khongDo: 1, conGiay: g.duoc, bch: g.bch }; }
  const dungVang = Math.floor(Math.min(vang, g.duoc));
  if (dungVang <= 0) { bo(); return { ...baseRep, thieuBch: g.conNgay > 0 ? 1 : 0, conGiay: g.duoc, bch: g.bch }; }
  const conKillNgay = Math.max(0, UT.killNgay - (Number(ut.knDa) || 0));
  if (conKillNgay <= 0) { bo(); return { ...baseRep, hetKill: 1, conGiay: g.duoc, bch: g.bch }; }
  const giayTheoKill = Math.min(UT.killMoiLuot, conKillNgay) / (t.toc * UT.tiLe);
  const dung = Math.floor(Math.min(dungVang, giayTheoKill));
  if (dung <= 0) { bo(); return { ...baseRep, thieuBch: g.conNgay > 0 ? 1 : 0, conGiay: g.duoc, bch: g.bch }; }
  const tuMienPhi = Math.min(dung, g.conMienPhi), tuBch = dung - tuMienPhi;
  hero.bch = Math.max(0, g.bch - tuBch);
  ut.fr = g.fr + tuMienPhi; ut.bu = g.bu + tuBch;
  const n = Math.floor(t.toc * dung * UT.tiLe);
  const R = chayMo(hero, zone, n, dung, rnd);
  ut.knDa = (Number(ut.knDa) || 0) + R.quai;
  ut.du = Math.max(0, Math.floor(vang - dung));
  if (ut.du) ut.t = now; else ut.dang = 0;
  const con = gioConLai(hero, now);
  return { ...baseRep, ...R, giay: dung, toc: Math.round(t.toc * 3600), tuBaiKhac: 0,
    thieuBch: dungVang < Math.min(vang, g.conNgay) ? 1 : 0, conGiay: con.duoc, bch: con.bch, conTiep: ut.du > 0 ? 1 : 0 };
}
