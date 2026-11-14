// /api/npc-vang — hệ TRANG BỊ VÀNG của 3 NPC Tương Dương (cụm 1, 12/11/2026). Mọi số do MÁY CHỦ quyết (client chỉ gửi việc + mã).
//   vo-danh        Thương Nhân Vô Danh (tpl 2445, npcvodanh.lua)   — đổi điểm Vinh Dự lấy Vô Danh Ký Thạch / 5 trang sức Vô Danh; đổi Loa Truyền Tin lấy Ký Thạch
//   truyen-thuyet  Thợ Rèn Truyền Thuyết (tpl 202, npcphangiai.lua) — chế Hoàng Kim môn phái (hệ mới) từ 10 Mảnh + 5 Huyền Tinh cấp 10;
//                                                                    nâng 1 HKMP bất kỳ + 50 Mảnh + 100 Ký Thạch thành trang bị Vô Danh tuỳ chọn
//   vo-song        Thợ Rèn Vô Song (tpl 201, npcvosong.lua)         — Vô Danh → Càn Khôn (3 Liên Hoa + 1 Nhất Thạch + 1 vạn vạn), Càn Khôn → Vô Song (1 Bàn Cổ Thạch + 2 vạn vạn)
// Bảng ở backend/src/do-vang.json (sinh bằng tools/chuan-hoa/do-vang.mjs từ goldequip.txt + 3 script PC). Món vàng = khoá hk:<mã PC>; dòng thuộc tính
// tung ngẫu nhiên trong khoảng của magicattrib_ge.txt lúc cấp món (như AddGoldItem). Điểm Vinh Dự = hero.vinhDu (PC: task WLLS_TASKID_HONOUR).
import { SO_O, json, loi } from "../util.js";
import { nhanMon } from "../tui.js";
import { chayNT, XungDot } from "../nguyentu.js";
import { activityOwner, activityWrite } from "../activity-schema.js";
import { coMon, truMon } from "./npchang.js";
import V from "../do-vang.json";
import {itemData} from '../item-data.js';
import {issueNpcOperation,checkNpcOperation,commitNpcOperation,NpcOperationError} from '../npc-operation.js';

const BAN_DO = 78;
const NPC = {
  "tien-dong": { ten: "Thương Nhân Trang Bị" },
  "vo-danh": { ten: "Thương Nhân Vô Danh" },
  "truyen-thuyet": { ten: "Thợ Rèn Truyền Thuyết" },
  "vo-song": { ten: "Thợ Rèn Vô Song" },
};
const tenMon = (k) => (V.items[k] && V.items[k].n) || (V.vat[k] && V.vat[k].n) || String(k);
const nf = (n) => Number(n || 0).toLocaleString("vi-VN");
const idCua = (k) => { const m = /^hk:(\d+)$/.exec(String(k || "")); return m ? Number(m[1]) : 0; };
const trong = (id, a) => id >= a.min && id <= a.max;
const KH = V.khoang;
const laHKMP = (id) => V.hkmp.some((s) => s.mon.includes(id));
const laVD = (id) => trong(id, KH.vodanh);
const laCK = (id) => trong(id, KH.cankhon);
const dsVD = new Set(V.vodanh.flatMap((p) => p.nhanh.flatMap((n) => n.mon)));

// tung dòng thuộc tính: [khoá, nhỏ, lớn(, mã chiêu)] -> [khoá, số(, mã chiêu)]
export function tungDong(dm, rnd = Math.random) {
  return (dm || []).map((l) => {
    const lo = Math.min(l[1], l[2]), hi = Math.max(l[1], l[2]);
    const v = lo + Math.floor(rnd() * (hi - lo + 1));
    return l[3] ? [l[0], v, l[3]] : [l[0], v];
  });
}
// cấp 1 món vàng vào túi (mỗi món một ô, dòng đã tung). Trả false nếu hết chỗ (túi không đổi).
export function capMonVang(hero, id, rnd = Math.random) {
  const k = "hk:" + id, m = V.items[k];
  if (!m) return false;
  // Gold catalog always supplies attributes; receiving the complete item keeps each roll distinct.
  if (!Array.isArray(m.dm) || !m.dm.length) return false;
  return nhanMon(hero, {k, n: 1, d: tungDong(m.dm,rnd)});
}
const monTrongTui = (hero, loc) => (hero.bag || []).filter((b) => b && loc(idCua(b.k)))
  .map((b) => ({ u: b.u, id: idCua(b.k), ten: tenMon(b.k) }));

export async function npcVang(c) {
  try{return await runNpcVang(c);}catch(error){if(error instanceof NpcOperationError)return loi(409,error.message);throw error;}
}
async function runNpcVang(c) {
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
  const pin = item => {
    if(!item||item.n!==1)return false;
    const key=`npc-vang:${nd.id}:${slot}`,signature=JSON.stringify({u:item.u,n:item.n,data:itemData(item)}),memo=c.requestMemo;
    if(memo?.has(key)&&memo.get(key)!==signature)return false;
    memo?.set(key,signature);return true;
  };
  const validId=value=>Number.isSafeInteger(value)&&value>0;

  const npcK = String(body.npc || "").slice(0, 20);
  const cfg = Object.hasOwn(NPC,npcK)?NPC[npcK]:null;
  if (!cfg) return loi(400, "NPC không có hệ trang bị vàng");
  const viec = String(body.viec || "ds"),family='vang:'+npcK;
  let operation;
  if(viec!=='ds'){
    operation=await checkNpcOperation(hero,row,family,body,env.SESSION_KEY);
    if(operation.replay){
      const current=await raw.prepare('SELECT id, ver FROM characters WHERE user_id = ? AND slot = ?').bind(nd.id,slot).first();
      if(!current||current.id!==row.id)return loi(409,'Nhân vật đã thay đổi');
      if(current.ver!==row.ver)throw new XungDot();
      return json(operation.response);
    }
  }
  const z = Number((hero.srv && hero.srv.vt && hero.srv.vt.z) || (hero.viTri && hero.viTri.z) || 0) | 0;
  if (z !== BAN_DO) return loi(409, `Phải tới Tương Dương (bản đồ ${BAN_DO}) mới giao dịch được`, "sai-ban-do");

  const menu=async value=>json({...value,npcOp:await issueNpcOperation(row,family,env.SESSION_KEY,hero),nv:hero});
  const finish=async value=>{const response=commitNpcOperation(hero,row,operation,{...value,nv:hero});await luu();return json(response);};
  const rollKey='npc-vang-roll:'+operation?.id,memo=c.requestMemo,draws=memo?.get(rollKey)||[];let drawIndex=0;
  if(operation)memo?.set(rollKey,draws);
  const cap=id=>capMonVang(hero,id,()=>{if(drawIndex===draws.length)draws.push(Math.random());return draws[drawIndex++];});
  if (npcK === "tien-dong") {
    const shop = V.shopDong;
    if (!shop?.bat) return loi(409, "Thương Nhân Trang Bị đang tạm nghỉ");
    const xu = Math.max(0, Number(hero.xu) || 0);
    if (viec === "ds") return menu({ npc: npcK, ten: cfg.ten, xu,
      bo: shop.bo.map((b, i) => ({ i, ten: b.ten, gia: b.gia, mon: b.mon.map((id) => ({ id, ten: tenMon("hk:" + id) })) })) });
    if (viec !== "mua") return loi(400, "việc chưa hỗ trợ");
    const bo = Number.isInteger(body.bo) ? shop.bo[body.bo] : null;
    if (!bo) return loi(400, "Bộ trang bị không hợp lệ");
    const ids = body.caBo === true ? bo.mon : bo.mon.filter((id) => id === body.id);
    if (!ids.length) return loi(400, "NPC không bán món này");
    const gia = bo.gia * ids.length;
    if (xu < gia) return loi(409, "Không đủ Tiền Đồng", "thieu-tien");
    // Tất cả thay đổi ở bản nhân vật trong bộ nhớ; chỉ ghi một lần khi đủ
    // chỗ cho toàn bộ bộ trang bị, tránh trừ tiền/cấp dở dang.
    for (const id of ids) if (!cap(id)) return loi(409, "Hành trang không đủ chỗ trống", "het-o");
    hero.xu = xu - gia;
    return finish({ ok: true, msg: `Đã mua ${ids.length} trang bị với giá ${gia} Tiền Đồng` });
  }
  const gold = () => Math.max(0, Number(hero.gold) || 0);
  const diem = () => Math.max(0, Number(hero.vinhDu) || 0);
  const VT = V.vat;
  const tra = (msg, extra = {}) => finish({ ok: true, msg, gold: gold(), vinhDu: diem(), ...extra });
  const chua = (k) => ({ k, ten: tenMon(k), co: coMon(hero, k) });

  // ---------------- danh sách ----------------
  if (viec === "ds") {
    if (npcK === "vo-danh") {
      const vd = V.vinhDu;
      return menu({
        npc: npcK, ten: cfg.ten, gold: gold(), vinhDu: diem(),
        hang: [{ id: "kt", ten: `${vd.ktThach.n} ${tenMon(VT_KT())}`, diem: vd.ktThach.diem },
          ...vd.trangSuc.map((x) => ({ id: "ts:" + x.id, ten: tenMon("hk:" + x.id), diem: x.diem }))],
        loa: coMon(hero, V.vat_k.loa),
      });
    }
    if (npcK === "truyen-thuyet") {
      const cp = V.chiPhi;
      return menu({
        npc: npcK, ten: cfg.ten, gold: gold(),
        dem: { manh: coMon(hero, VT_MANH()), ht10: coMon(hero, VT_HT10()), ktThach: coMon(hero, VT_KT()) },
        chiPhi: { cheHKMP: cp.cheHKMP, nangVoDanh: cp.nangVoDanh }, tenVat: { manh: tenMon(VT_MANH()), ht10: tenMon(VT_HT10()), ktThach: tenMon(VT_KT()) },
        hkmp: V.hkmp.map((s, i) => ({ i, ten: s.ten, mon: s.mon.map((id) => ({ id, ten: tenMon("hk:" + id) })) })),
        vodanh: V.vodanh.map((p, i) => ({ i, ten: p.ten, nhanh: p.nhanh.map((n) => ({ ten: n.ten, mon: n.mon.map((id) => ({ id, ten: tenMon("hk:" + id) })) })) })),
        hkmpTrongTui: monTrongTui(hero, laHKMP),
      });
    }
    // vo-song
    const cp = V.chiPhi;
    return menu({
      npc: npcK, ten: cfg.ten, gold: gold(),
      dem: { lienHoa: coMon(hero, VT_LH()), nhatThach: coMon(hero, VT_NT()), banCo: coMon(hero, VT_BC()) },
      tenVat: { lienHoa: tenMon(VT_LH()), nhatThach: tenMon(VT_NT()), banCo: tenMon(VT_BC()) },
      chiPhi: { nangCanKhon: cp.nangCanKhon, nangVoSong: cp.nangVoSong },
      vodanh: monTrongTui(hero, laVD), cankhon: monTrongTui(hero, laCK),
    });
  }

  // đảm bảo thao tác không làm hỏng túi nếu hết chỗ: chụp túi, trừ, rồi kiểm chỗ cho món mới; hết chỗ thì trả lại
  const bakBag = JSON.stringify(hero.bag || []), bakGold = hero.gold, bakDiem = hero.vinhDu;
  const hoan = () => { hero.bag = JSON.parse(bakBag); hero.gold = bakGold; if (bakDiem === undefined) delete hero.vinhDu; else hero.vinhDu = bakDiem; };

  // ---------------- Thương Nhân Vô Danh ----------------
  if (npcK === "vo-danh") {
    if (viec === "mua") {
      const id = String(body.id || "");
      const vd = V.vinhDu;
      if (id === "kt") {
        if (diem() < vd.ktThach.diem) return loi(409, `Không đủ ${nf(vd.ktThach.diem)} điểm Vinh Dự (đang có ${nf(diem())})`, "thieu-diem");
        if (!nhanMon(hero, {k: VT_KT(), n: vd.ktThach.n})) return loi(409, "Hành trang không đủ ô cho toàn bộ vật phẩm", "het-o");
        hero.vinhDu = diem() - vd.ktThach.diem;
        return tra(`Mua thành công ${vd.ktThach.n} ${tenMon(VT_KT())}`, { nhan: { k: VT_KT(), ten: tenMon(VT_KT()), n: vd.ktThach.n } });
      }
      const ts = vd.trangSuc.find((x) => "ts:" + x.id === id);
      if (!ts) return loi(409, "NPC không bán món này");
      if (diem() < ts.diem) return loi(409, `Không đủ ${nf(ts.diem)} điểm Vinh Dự (đang có ${nf(diem())})`, "thieu-diem");
      if (!cap(ts.id)) return loi(409, "Hành trang không đủ ô cho trang bị", "het-o");
      hero.vinhDu = diem() - ts.diem;
      return tra(`Đổi thành công ${tenMon("hk:" + ts.id)}!`, { nhan: { k: "hk:" + ts.id, ten: tenMon("hk:" + ts.id), n: 1 } });
    }
    if (viec === "loa") { // đổi hết Loa Truyền Tin lấy Vô Danh Ký Thạch 1:1 (PC: doi_loa_ok; bản web bỏ ràng buộc nhiệm vụ Tiêu Dao Tử)
      const n = coMon(hero, V.vat_k.loa);
      if (n < 1) return loi(409, "Trong hành trang không có Loa Truyền Tin", "khong-co-mon");
      truMon(hero, V.vat_k.loa, n);
      if (!nhanMon(hero, {k: VT_KT(), n})) { hoan(); return loi(409, "Hành trang không đủ ô cho toàn bộ vật phẩm", "het-o"); }
      return tra(`Đã đổi ${n} Loa Truyền Tin lấy ${n} ${tenMon(VT_KT())}`, { nhan: { k: VT_KT(), ten: tenMon(VT_KT()), n } });
    }
    return loi(400, "việc chưa hỗ trợ: " + viec);
  }

  // ---------------- Thợ Rèn Truyền Thuyết ----------------
  if (npcK === "truyen-thuyet") {
    const cp = V.chiPhi;
    if (viec === "che") { // chế HKMP hệ mới
      const id = body.id;
      if(!validId(id))return loi(400,'Mã công thức không hợp lệ');
      if (!laHKMP(id)) return loi(409, "Không có món Hoàng Kim môn phái này");
      const c1 = cp.cheHKMP;
      if (coMon(hero, VT_MANH()) < c1.manh || coMon(hero, VT_HT10()) < c1.ht10) {
        return loi(409, `Cần ${c1.manh} ${tenMon(VT_MANH())} và ${c1.ht10} ${tenMon(VT_HT10())} (đang có ${coMon(hero, VT_MANH())} và ${coMon(hero, VT_HT10())})`, "thieu-nguyen-lieu");
      }
      truMon(hero, VT_MANH(), c1.manh); truMon(hero, VT_HT10(), c1.ht10);
      if (!cap(id)) { hoan(); return loi(409, "Hành trang đã đầy!", "het-o"); }
      return tra(`Chế tạo thành công ${tenMon("hk:" + id)} - Hoàng Kim Môn Phái (hệ mới)!`, { nhan: { k: "hk:" + id, ten: tenMon("hk:" + id), n: 1 } });
    }
    if (viec === "nang") { // nâng 1 HKMP bất kỳ -> Vô Danh tuỳ chọn
      const id = body.id, u = body.u;
      if(!validId(id)||!validId(u))return loi(400,'Mã trang bị hoặc vật phẩm không hợp lệ');
      if (!dsVD.has(id)) return loi(409, "Không có trang bị Vô Danh này");
      const phoi = (hero.bag || []).find((b) => b && b.u === u && laHKMP(idCua(b.k)));
      if (!pin(phoi)) return loi(409, "Phôi trang bị không còn đúng lựa chọn — hãy mở lại giao dịch", "thieu-nguyen-lieu");
      const c2 = cp.nangVoDanh;
      if (coMon(hero, VT_MANH()) < c2.manh || coMon(hero, VT_KT()) < c2.ktThach) {
        return loi(409, `Cần ${c2.manh} ${tenMon(VT_MANH())} và ${c2.ktThach} ${tenMon(VT_KT())} (đang có ${coMon(hero, VT_MANH())} và ${coMon(hero, VT_KT())})`, "thieu-nguyen-lieu");
      }
      hero.bag.splice(hero.bag.indexOf(phoi), 1);
      truMon(hero, VT_MANH(), c2.manh); truMon(hero, VT_KT(), c2.ktThach);
      if (!cap(id)) { hoan(); return loi(409, "Hành trang đã đầy!", "het-o"); }
      return tra(`Nâng cấp thành công ${tenMon("hk:" + id)}!`, { nhan: { k: "hk:" + id, ten: tenMon("hk:" + id), n: 1 } });
    }
    return loi(400, "việc chưa hỗ trợ: " + viec);
  }

  // ---------------- Thợ Rèn Vô Song ----------------
  if (viec === "nang") {
    const u = body.u, buoc = String(body.buoc || "");
    if(!validId(u))return loi(400,'Mã vật phẩm không hợp lệ');
    const b = (hero.bag || []).find((x) => x && x.u === u);
    const id = b ? idCua(b.k) : 0;
    if (buoc === "cankhon") { // Vô Danh -> Càn Khôn
      const cp = V.chiPhi.nangCanKhon;
      if (!b || !laVD(id)||!pin(b)) return loi(409, "Trang bị Vô Danh không còn đúng lựa chọn — hãy mở lại giao dịch", "thieu-nguyen-lieu");
      if (gold() < cp.tien) return loi(409, `Ngươi không đủ ${nf(cp.tien)} lượng mang theo trên người!`, "thieu-tien");
      if (coMon(hero, VT_LH()) < cp.lienHoa || coMon(hero, VT_NT()) < cp.nhatThach) {
        return loi(409, `Cần ${cp.lienHoa} ${tenMon(VT_LH())} và ${cp.nhatThach} ${tenMon(VT_NT())}`, "thieu-nguyen-lieu");
      }
      hero.bag.splice(hero.bag.indexOf(b), 1);
      truMon(hero, VT_LH(), cp.lienHoa); truMon(hero, VT_NT(), cp.nhatThach);
      hero.gold = gold() - cp.tien;
      const dich = id + KH.offset;
      if (!cap(dich)) { hoan(); return loi(409, "Hành trang đã đầy! Vui lòng dọn dẹp trước khi nâng cấp.", "het-o"); }
      return tra("Nâng cấp thành công Trang bị Càn Khôn!", { nhan: { k: "hk:" + dich, ten: tenMon("hk:" + dich), n: 1 } });
    }
    if (buoc === "vosong") { // Càn Khôn -> Vô Song
      const cp = V.chiPhi.nangVoSong;
      if (!b || !laCK(id)||!pin(b)) return loi(409, "Trang bị Càn Khôn không còn đúng lựa chọn — hãy mở lại giao dịch", "thieu-nguyen-lieu");
      if (gold() < cp.tien) return loi(409, `Ngươi không đủ ${nf(cp.tien)} lượng mang theo trên người!`, "thieu-tien");
      if (coMon(hero, VT_BC()) < cp.banCo) return loi(409, `Cần ${cp.banCo} ${tenMon(VT_BC())}`, "thieu-nguyen-lieu");
      hero.bag.splice(hero.bag.indexOf(b), 1);
      truMon(hero, VT_BC(), cp.banCo);
      hero.gold = gold() - cp.tien;
      const dich = id + KH.offset;
      if (!cap(dich)) { hoan(); return loi(409, "Hành trang đã đầy! Vui lòng dọn dẹp trước khi nâng cấp.", "het-o"); }
      return tra("Nâng cấp thành công Trang bị Vô Song!", { nhan: { k: "hk:" + dich, ten: tenMon("hk:" + dich), n: 1 } });
    }
    return loi(400, "bước nâng chưa hỗ trợ");
  }
  return loi(400, "việc chưa hỗ trợ: " + viec);
}
// khoá vật liệu (cấu hình trong do-vang.json)
function VT_MANH() { return V.vat_k.manhHK; }
function VT_KT() { return V.vat_k.ktThach; }
function VT_LH() { return V.vat_k.lienHoa; }
function VT_NT() { return V.vat_k.nhatThach; }
function VT_BC() { return V.vat_k.banCo; }
function VT_HT10() { return V.vat_k.ht10; }
