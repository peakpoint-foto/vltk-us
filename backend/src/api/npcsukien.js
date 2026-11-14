// /api/npc-su-kien — cụm 4 (12/11/2026): NPC sự kiện theo tháng (script/sukien_nam/thangN/npc_thangN.lua).
//   thang11 Tửu Dược Sư (tpl 1213): mua Hoàng Linh Chi (30.000 ngân lượng) / Hổ Cốt (1 Tiền Đồng), nấu Tiên Linh Tửu / Hổ Cốt Tửu
//           (1 Hoàng Linh Chi hoặc Hổ Cốt + 1 Linh Chi Thảo + 1 Nhân Sâm Nghìn Năm + 1 Chỉ Huyết Thảo mỗi lần), số lượng 1..999.
//   thang9 / thang10 / thang12: ngoài tháng của mình NPC trả lời đúng câu "đã kết thúc / chưa tới" của bản PC; trong tháng đó bản web CHƯA có chức năng.
// Tháng mở = tháng thật theo giờ VN (backend/src/sukien-nam.js). Tiền Đồng = hero.xu. Hai loại rượu chưa có công dụng trong dữ liệu PC tìm được
// (không có script dùng 6/1/5159, 6/1/5160) nên ở web chúng là vật phẩm cất giữ.
import { SO_O, json, loi } from "../util.js";
import { nhanMon } from "../tui.js";
import { chayNT, XungDot } from "../nguyentu.js";
import { activityOwner, activityWrite } from "../activity-schema.js";
import { coMon, truMon } from "./npchang.js";
import { T11, SL_TOI_DA, thangMo, thangHienTai } from "../sukien-nam.js";
import {issueNpcOperation,checkNpcOperation,commitNpcOperation,NpcOperationError} from '../npc-operation.js';

export const LOI_DONG = {
  9: "Sự kiện tháng 9 đã kết thúc. Hẹn gặp lại Đại hiệp vào tháng 9 năm sau!",
  10: "Sự kiện tháng 10 đã kết thúc. Hẹn gặp lại Đại hiệp vào tháng 10 năm sau!",
  11: "Sự kiện tháng 11 đã kết thúc. Hẹn gặp lại Đại hiệp vào tháng 11 năm sau!",
  12: "Giờ phút giáng sinh chưa tới, tuần lộc của ta vẫn đang nghỉ ngơi. Hẹn gặp lại Đại hiệp vào mùa đông nhé!",
};
export async function npcSuKien(c) {
  try{return await runNpcSuKien(c);}catch(error){if(error instanceof NpcOperationError)return loi(409,error.message);throw error;}
}
async function runNpcSuKien(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = body.o ?? 0;
  if (!Number.isInteger(slot) || slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const raw = env.DB.raw;
  const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật ở ô này");
  if (!activityOwner(c, row, slot)) return loi(409, "Nhân vật đã thay đổi — hãy mở lại giao dịch");
  let hero; try { hero = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }
  const luu = () => chayNT(raw, activityWrite(raw, nd.id, slot, hero, row));
  const npcK = String(body.npc || "");
  const m = /^thang(9|10|11|12)$/.exec(npcK);
  if (!m) return loi(400, "NPC không có hệ này");
  const thang = Number(m[1]);
  const viec = String(body.viec || "ds");
  const now=Date.now(),mo=thangMo(env,thang,now),family='su-kien:thang11';
  const period=new Date(now+7*3600e3).getUTCFullYear()+'-'+String(thangHienTai(env,now)).padStart(2,'0');
  const nf = (n) => Number(n || 0).toLocaleString("vi-VN");

  if (viec === "ds") {
    if (!mo) return json({ thang, mo: false, dong: LOI_DONG[thang], thangNay: thangHienTai(env,now),nv:hero });
    if (thang !== 11) return json({ thang, mo: true, chuaCoWeb: true, dong: "", thangNay: thang,nv:hero });
    const dem = {};
    for (const k of [T11.mua.hlc.k, T11.mua.hc.k, ...T11.thao, T11.nau.utlt.ra, T11.nau.uhct.ra]) dem[k] = coMon(hero, k);
    return json({ thang, mo: true, ten: T11.ten, mua: T11.mua, thao: T11.thao, nau: T11.nau, dem, gold: Math.max(0, Number(hero.gold) || 0), xu: Math.max(0, Number(hero.xu) || 0), toiDa: SL_TOI_DA,npcOp:await issueNpcOperation(row,family,env.SESSION_KEY,hero,period),nv:hero });
  }
  let operation;
  if(thang===11){
    try{operation=await checkNpcOperation(hero,row,family,body,env.SESSION_KEY,period);}
    catch(error){if(error instanceof NpcOperationError&&!mo)return loi(409,LOI_DONG[thang],'het-su-kien');throw error;}
    if(operation.replay){
      const current=await raw.prepare('SELECT id, ver FROM characters WHERE user_id = ? AND slot = ?').bind(nd.id,slot).first();
      if(!current||current.id!==row.id)return loi(409,'Nhân vật đã thay đổi');
      if(current.ver!==row.ver)throw new XungDot();
      return json(operation.response);
    }
  }
  if (!mo) return loi(409, LOI_DONG[thang], "het-su-kien");
  if (thang !== 11) return loi(409, "Sự kiện tháng này chưa có ở bản web", "chua-mo");

  const n = Number(body.n);
  if (!Number.isSafeInteger(n) || n < 1 || n > SL_TOI_DA) return loi(400, `Số lượng 1..${SL_TOI_DA}`);
  const tra = async(msg,extra={})=>{const response=commitNpcOperation(hero,row,operation,{ok:true,msg,nv:hero,...extra});await luu();return json(response);};

  if (viec === "mua") {
    const id=String(body.id||''),h=Object.hasOwn(T11.mua,id)?T11.mua[id]:null;
    if (!h) return loi(400, "NPC không bán món này");
    const tong = h.gia * n;
    if (h.tien === "gold") {
      if ((Number(hero.gold) || 0) < tong) return loi(409, `Không đủ ${nf(tong / 10000)} vạn lượng!`, "thieu-tien");
    } else if ((Number(hero.xu) || 0) < tong) return loi(409, `Không đủ ${nf(tong)} Tiền Đồng!`, "thieu-tien");
    if (!nhanMon(hero, {k: h.k, n})) return loi(409, "Hành trang không đủ chỗ trống!", "het-o");
    if (h.tien === "gold") hero.gold = (Number(hero.gold) || 0) - tong; else hero.xu = (Number(hero.xu) || 0) - tong;
    return tra(`Mua thành công ${n} ${h.ten}!`);
  }
  if (viec === "nau") {
    const loai=String(body.loai||''),r=Object.hasOwn(T11.nau,loai)?T11.nau[loai]:null;
    if (!r) return loi(400, "Không có công thức này");
    for (const k of T11.thao) if (coMon(hero, k) < n) return loi(409, `Không có đủ ${n} bộ 3 loại thảo dược!`, "thieu-nguyen-lieu");
    if (coMon(hero, r.goc) < n) return loi(409, `Không đủ ${n} ${r.goc === T11.mua.hlc.k ? "Hoàng Linh Chi" : "Hổ Cốt"}!`, "thieu-nguyen-lieu");
    const bak = JSON.stringify(hero.bag || []);
    for (const k of T11.thao) truMon(hero, k, n);
    truMon(hero, r.goc, n);
    if (!nhanMon(hero, {k: r.ra, n})) { hero.bag = JSON.parse(bak); return loi(409, "Hành trang không đủ ô cho toàn bộ thành phẩm!", "het-o"); }
    return tra(`Nấu thành công ${n} ${r.ten}!`);
  }
  return loi(400, "việc chưa hỗ trợ: " + viec);
}
