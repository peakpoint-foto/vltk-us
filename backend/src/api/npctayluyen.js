// /api/npc-tay-luyen — Thợ Luyện Đồ Xanh (tpl 387, npc_tho_luyen_doxanh.lua + vt_green_refine_core.lua) — cụm 2, 12/11/2026.
// Tẩy luyện 1 trang bị XANH (món trong túi có dòng thuộc tính, cấp đồ 1..10, không tính ngựa): gieo lại các dòng KHÔNG khoá.
//   Tray PC: 1 trang bị + 1 Huyền Tinh (cấp >= cấp đồ) + tối đa 3 Đá Giữ Dòng (mỗi loại 1) + tuỳ chọn 1 Thủy Tinh + 1 Phúc Duyên Lộ; phí Tiền Đồng (hero.xu) tăng theo số lần đã tẩy.
//   Cấp thuộc tính (tier) mỗi dòng: RollMagicLevel — 25% + may mắn + cộng VIP (tối đa 95%) vào 3 cấp cao nhất [max-2, max], còn lại 1..max (max = cấp đồ, tối đa 10).
//   VIP theo số lần tẩy: bảo đảm N dòng không khoá đạt tier >= mốc. Khí Vận: đủ 100 điểm thì lần kế có 1 dòng không khoá lên tier tối đa (rồi về 0), mỗi lần tẩy thường +1 điểm.
// Bản web: dòng = [khoá, số] theo thứ tự (lẻ = tiền tố, chẵn = hậu tố chỉ thuộc tính cùng hệ), bảng tier ở backend/src/tb-index.json (cùng bảng gieo dòng khi rơi đồ).
// Đá "Ân" (dòng chẵn) phải cùng Ngũ Hành với đồ: bản web tách mỗi đá Ân thành 5 vật phẩm theo hệ (do-vang.json -> tayLuyen.da).
// Máy chủ quyết toàn bộ; khoá/ nguyên liệu/ phí được kiểm trước rồi mới trừ.
import { SO_O, json, loi } from "../util.js";
import { coMon, truMon } from "./npchang.js";
import IX from "../tb-index.json";
import GOC from "../do-goc-base.json";
import V from "../do-vang.json";
import {chayNT,XungDot} from '../nguyentu.js';
import {activityOwner,activityWrite} from '../activity-schema.js';
import {itemData} from '../item-data.js';
import {issueNpcOperation,checkNpcOperation,commitNpcOperation,NpcOperationError} from '../npc-operation.js';

const TL = V.tayLuyen;
const HE = ["Kim", "Mộc", "Thủy", "Hỏa", "Thổ"];
const nf = (n) => Number(n || 0).toLocaleString("vi-VN");

const LOAI = { meleeweapon: 0, rangeweapon: 1, armor: 2, ring: 3, amulet: 4, boot: 5, belt: 6, helm: 7, cuff: 8, pendant: 9 };
// tên thuộc tính -> hệ của dòng hậu tố (hàng có p === 0)
// (thuộc tính dùng chung mọi hệ như damage2addmana_p thì bỏ ra — không suy ra được hệ)
const HE_CUA = (() => {
  const m = new Map(), nhieu = new Set();
  for (const r of IX.rows) if (r[1] === 0 && r[2] >= 0) { if (m.has(r[0]) && m.get(r[0]) !== r[2]) nhieu.add(r[0]); m.set(r[0], r[2]); }
  for (const k of nhieu) m.delete(k);
  return m;
})();

export const capDo = (k) => { const g = GOC.items[k]; return g ? Math.max(1, Math.min(10, g.cl | 0)) : 0; };
export const loaiDo = (k) => { const p = String(k || "").split(":")[0]; return Object.prototype.hasOwnProperty.call(LOAI, p) ? p : ""; };
export const laXanh = (b) => !!b && !!loaiDo(b.k) && Array.isArray(b.d) && b.d.length > 0 && capDo(b.k) >= 1;
// hệ của món: từ dòng hậu tố có sẵn (-1 nếu chưa biết)
export function heCuaMon(d) {
  for (let i = 1; i < d.length; i += 2) { const h = HE_CUA.get(d[i][0]); if (h != null) return h; }
  return -1;
}
export const chiPhiLan = (tong) => TL.chiPhi[String(tong)] != null ? TL.chiPhi[String(tong)] : TL.chiPhi.macDinh;
export const vipCua = (lanThu) => { let t = TL.vip[0]; for (const x of TL.vip) if (lanThu >= x.tu) t = x; return t; };
const ngau = (a, b, rnd) => a + Math.floor(rnd() * (b - a + 1));

// PC RollMagicLevel
export function tungCap(max, may, cong, rnd = Math.random) {
  max = Math.max(1, Math.min(10, max | 0));
  const cao = Math.min(95, 25 + (may || 0) + (cong || 0));
  if (ngau(1, 100, rnd) <= cao && max >= 3) return ngau(max - 2, max, rnd);
  return ngau(1, max, rnd);
}
// chọn thuộc tính + số cho 1 dòng ở tier T (slot 1-based: lẻ = tiền tố). dung = khoá đã có trong món.
export function tungDongTier(loai, slot, tier, he, dung, rnd = Math.random) {
  const t = IX.t[loai], pre = slot % 2 === 1 ? 1 : 0;
  const the = new Map();
  for (const r of IX.rows) {
    const [k, p, se, lv, , , w] = r;
    if (!(w[t] > 0) || p !== pre || dung.has(k)) continue;
    if (!pre && he >= 0 && se !== he) continue;
    const cu = the.get(k);
    if (!cu || Math.abs(lv - tier) < Math.abs(cu[3] - tier)) the.set(k, r);
  }
  if (!the.size) return null;
  let tong = 0;
  for (const r of the.values()) tong += r[6][t];
  let x = rnd() * tong, chon = null;
  for (const r of the.values()) { chon = r; x -= r[6][t]; if (x < 0) break; }
  const [k, , , , mn, mx] = chon;
  return [k, mx <= mn ? mn : ngau(mn, mx, rnd)];
}

// lõi: trả { d: dòng mới, tiers, vip, dungHanhVan } — không đụng hero
export function tayLuyen({ loai, cap, d, khoa, may, lanThu, khiVan, rnd = Math.random }) {
  const vip = vipCua(lanThu);
  const maxT = Math.max(1, Math.min(10, cap));
  const khoaSet = new Set(khoa);
  const tier = d.map((_, i) => (khoaSet.has(i + 1) ? 0 : tungCap(maxT, may, vip.cong, rnd)));
  const mo = d.map((_, i) => i + 1).filter((s) => !khoaSet.has(s));
  const bao = [];
  if (vip.dongBaoDam > 0 && vip.bacBaoDam > 0 && mo.length) {
    const hang = mo.slice(); const g = Math.min(maxT, vip.bacBaoDam);
    for (let n = Math.min(vip.dongBaoDam, hang.length); n > 0; n--) {
      const i = Math.floor(rnd() * hang.length), s = hang.splice(i, 1)[0];
      if (tier[s - 1] < g) tier[s - 1] = g;
      bao.push(s);
    }
  }
  const dungHanhVan = khiVan >= TL.khiVanToiDa;
  if (dungHanhVan && mo.length) tier[mo[Math.floor(rnd() * mo.length)] - 1] = maxT;
  const he0 = heCuaMon(d);
  const he = he0 >= 0 ? he0 : Math.floor(rnd() * 5);
  const dung = new Set(d.filter((_, i) => khoaSet.has(i + 1)).map((l) => l[0]));
  const moi = d.map((l) => l.slice());
  for (const s of mo) {   // gieo tuần tự để "một món không có hai dòng cùng thuộc tính"
    const r = tungDongTier(loai, s, tier[s - 1], he, dung, rnd);
    if (!r) return { loi: `Không gieo được dòng ${s} (hết thuộc tính phù hợp)` };
    dung.add(r[0]); moi[s - 1] = r;
  }
  return { d: moi, tier, vip, dungHanhVan, he };
}

export async function npcTayLuyen(c) {
  try{return await handleTayLuyen(c);}catch(error){if(error instanceof NpcOperationError)return loi(409,error.message,'npc-operation');throw error;}
}
async function handleTayLuyen(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o ?? 0);
  if (!Number.isInteger(slot) || slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const raw=env.DB.raw;
  const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật ở ô này");
  if(!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi — hãy mở lại tẩy luyện');
  let hero; try { hero = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }
  const luu=()=>chayNT(raw,activityWrite(raw,nd.id,slot,hero,row));
  hero.tayLuyen = hero.tayLuyen || { tong: 0, kv: 0 };
  const T = hero.tayLuyen;
  const tong = Math.max(0, Number(T.tong) || 0), kv = Math.max(0, Number(T.kv) || 0);
  const xu = () => Math.max(0, Number(hero.xu) || 0);
  const viec = String(body.viec || "ds");

  if (viec === "ds") {
    const dem = {};
    const ghi = (k) => { dem[k] = coMon(hero, k); };
    for (let l = 1; l <= 10; l++) ghi("ms:" + (9109 + l));
    for (const d of TL.da) for (const k of d.k) ghi(k);
    for (const k of Object.keys(TL.thuyTinh)) ghi(k);
    for (const k of Object.keys(TL.phucDuyen)) ghi(k);
    return json({
      npcOp: await issueNpcOperation(row,'tay-luyen',env.SESSION_KEY,hero),nv:hero,
      xu: xu(), tong, kv, kvMax: TL.khiVanToiDa, phi: chiPhiLan(tong), dem,
      do: (hero.bag || []).filter(laXanh).map((b) => ({ u: b.u, k: b.k, cap: capDo(b.k), he: heCuaMon(b.d), d: b.d })),
      da: TL.da, thuyTinh: TL.thuyTinh, phucDuyen: TL.phucDuyen,
    });
  }
  if (viec !== "tay") return loi(400, "việc chưa hỗ trợ: " + viec);
  const operation=await checkNpcOperation(hero,row,'tay-luyen',body,env.SESSION_KEY);
  if(operation.replay){
    const current=await raw.prepare('SELECT id, ver FROM characters WHERE user_id = ? AND slot = ?').bind(nd.id,slot).first();
    if(!current||current.id!==row.id)return loi(409,'Nhân vật đã thay đổi');
    if(current.ver!==row.ver)throw new XungDot();
    return json(operation.response);
  }

  // ---- kiểm trước ----
  const u = Number(body.u);
  if(!Number.isSafeInteger(u)||u<1)return loi(400,'Mã vật phẩm không hợp lệ');
  const mon = (hero.bag || []).find((b) => b && Number(b.u) === u);
  const intentKey=`refine:${nd.id}:${slot}`,intent=JSON.stringify({item:mon?{u:mon.u,n:mon.n,data:itemData(mon)}:null,tong,kv});
  if(c.requestMemo?.has(intentKey)&&c.requestMemo.get(intentKey)!==intent)return loi(409,'Vật phẩm đã thay đổi — hãy chọn lại món cần tẩy luyện');
  c.requestMemo?.set(intentKey,intent);
  if (!mon || !loaiDo(mon.k)) return loi(409, "Cần 1 Trang Bị Xanh trong hành trang", "thieu-nguyen-lieu");
  if (!Array.isArray(mon.d) || !mon.d.length) return loi(409, "Không nhận đồ trắng hoặc trang bị không có thuộc tính.", "thieu-nguyen-lieu");
  const cap = capDo(mon.k);
  if (cap < 1) return loi(409, "Loại trang bị này chưa hỗ trợ tẩy luyện (chỉ nhận trang bị cấp 1-10).");
  const d = mon.d.map((l) => l.slice());
  const he = heCuaMon(d);

  // khoá dòng
  if(body.khoa!==undefined&&!Array.isArray(body.khoa))return loi(400,'Danh sách dòng giữ không hợp lệ');
  const requestedLocks=(body.khoa||[]).map(Number);
  if(requestedLocks.some(value=>!Number.isSafeInteger(value)||value<1||value>d.length))return loi(400,'Mã dòng giữ không hợp lệ');
  const khoa = [...new Set(requestedLocks)];
  if (khoa.length > TL.toiDaKhoa) return loi(409, `Chỉ được dùng tối đa ${TL.toiDaKhoa} Đá Giữ Dòng`);
  const tru = []; // [khoá vật phẩm, số]
  for (const s of khoa) {
    const cf = TL.da.find((x) => x.slot === s);
    if (!cf) return loi(409, `Không có Đá Giữ Dòng cho dòng ${s}`);
    if (s > d.length || !d[s - 1]) return loi(409, `Dòng ${s} đang trống, không thể khoá.`);
    let kd;
    if (cf.an) {
      if (he < 0) return loi(409, `Không đọc được Ngũ Hành của trang bị để dùng ${cf.ten}.`);
      kd = cf.k[he];
    } else kd = cf.k[0];
    if (coMon(hero, kd) < 1) return loi(409, `Thiếu ${cf.ten}${cf.an ? " (hệ " + HE[he] + ")" : ""}`, "thieu-nguyen-lieu");
    tru.push([kd, 1]);
  }
  if (khoa.length >= d.length) return loi(409, "Không còn dòng nào để tẩy luyện (đã khoá hết).");

  // Huyền Tinh: cấp thấp nhất >= cấp đồ (hoặc theo body.ht nếu hợp lệ)
  let ht = Number(body.ht ?? 0);
  if(!Number.isSafeInteger(ht)||ht<0||ht>10)return loi(400,'Cấp Huyền Tinh không hợp lệ');
  if (ht) { if (ht < cap || ht > 10) return loi(409, `Huyền Tinh Khoáng Thạch phải có cấp ${cap} trở lên (đang đặt cấp ${ht}).`); }
  else for (let l = cap; l <= 10; l++) if (coMon(hero, "ms:" + (9109 + l)) > 0) { ht = l; break; }
  const crystalIntentKey=`${intentKey}:crystal`;
  if(c.requestMemo?.has(crystalIntentKey)&&c.requestMemo.get(crystalIntentKey)!==ht)return loi(409,'Huyền Tinh đã thay đổi — hãy chọn lại nguyên liệu');
  c.requestMemo?.set(crystalIntentKey,ht);
  if (!ht || coMon(hero, "ms:" + (9109 + ht)) < 1) return loi(409, `Cần 1 Huyền Tinh Khoáng Thạch cấp ${cap} trở lên`, "thieu-nguyen-lieu");
  tru.push(["ms:" + (9109 + ht), 1]);

  let may = 0;
  const tt = body.tt ? String(body.tt) : "", pd = body.pd ? String(body.pd) : "";
  if (tt) { if (!TL.thuyTinh[tt]) return loi(409, "Thủy Tinh không hợp lệ"); if (coMon(hero, tt) < 1) return loi(409, "Thiếu Thủy Tinh", "thieu-nguyen-lieu"); may += TL.thuyTinh[tt]; tru.push([tt, 1]); }
  if (pd) { if (!TL.phucDuyen[pd]) return loi(409, "Phúc Duyên Lộ không hợp lệ"); if (coMon(hero, pd) < 1) return loi(409, "Thiếu Phúc Duyên Lộ", "thieu-nguyen-lieu"); may += TL.phucDuyen[pd]; tru.push([pd, 1]); }
  may = Math.min(TL.maySoLonNhat, may);

  const phi = chiPhiLan(tong);
  if (xu() < phi) return loi(409, `Không đủ Tiền Đồng. Cần ${nf(phi)} Tiền Đồng, hiện có ${nf(xu())}.`, "thieu-tien");

  const rollKey=`${intentKey}:roll`;
  let kq=c.requestMemo?.get(rollKey);
  if(kq)kq=structuredClone(kq);
  else{
    kq=tayLuyen({loai:loaiDo(mon.k),cap,d,khoa,may,lanThu:tong+1,khiVan:kv});
    c.requestMemo?.set(rollKey,structuredClone(kq));
  }
  if (kq.loi) return loi(409, kq.loi);

  // ---- ghi ----
  for (const [k, n] of tru) truMon(hero, k, n);
  hero.xu = xu() - phi;
  mon.d = kq.d;
  T.tong = tong + 1;
  T.kv = kq.dungHanhVan ? 0 : Math.min(TL.khiVanToiDa, kv + TL.khiVanMoiLan);
  const response=commitNpcOperation(hero,row,operation,{
    ok: true, msg: `Tẩy luyện thành công [${mon.k}]!`,
    cu: d, moi: kq.d, khoa, tier: kq.tier, vip: kq.vip.ten, vipCong: kq.vip.cong, bao: kq.vip.dongBaoDam, baoBac: kq.vip.bacBaoDam,
    lan: T.tong, kv: T.kv, kvMax: TL.khiVanToiDa, hanhVan: kq.dungHanhVan, phi, may, ht,
    xu: hero.xu, nv: hero,
  });
  await luu();return json(response);
}
