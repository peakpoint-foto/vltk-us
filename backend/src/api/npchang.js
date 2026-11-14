// /api/npc-hang — hàng của 4 NPC Tương Dương (M3 "handler trọn gói"): mua/bán bằng ngôn lượng,
// ghép nguyên liệu, đổi điểm Tống Kim / Phúc Duyên. Bảng ở backend/src/npc-hang.json (lấy từ script PC).
// Mọi giá/điểm do MÁY CHỦ quyết; client chỉ gửi việc + mã món + số lượng.
import { SO_O, json, loi } from "../util.js";
import { nhanMon } from "../tui.js";
import { chayNT, chanNT, XungDot } from "../nguyentu.js";
import { activityOwner, activityWrite } from "../activity-schema.js";
import ITEM_DB from "../item-catalog.json";
import HANG from "../npc-hang.json";
import {issueNpcOperation,checkNpcOperation,commitNpcOperation,NpcOperationError} from '../npc-operation.js';

const ten = (k) => ITEM_DB[String(k).replace(/^ms:/, "")] || String(k);
const soLuong = (v) => {const n=Number(v??1);return Number.isSafeInteger(n)&&n>=1&&n<=999?n:null;};

export const coMon = (hero, k) => {
  return (hero.bag || []).reduce((sum,b)=>b?.k===k&&Number.isSafeInteger(Number(b.n))&&Number(b.n)>0?sum+Number(b.n):sum,0);
};
export const truMon = (hero, k, n) => {
  if(!Number.isSafeInteger(n)||n<1||coMon(hero,k)<n)return false;
  const bag=hero.bag||[];
  for(const b of [...bag]){
    if(b?.k!==k||!Number.isSafeInteger(Number(b.n))||Number(b.n)<1)continue;
    const take=Math.min(n,Number(b.n));b.n=Number(b.n)-take;n-=take;
    if(b.n===0)bag.splice(bag.indexOf(b),1);
    if(n===0)break;
  }
  return true;
};

// điểm Tống Kim ở bảng riêng (tong_kim.diem) — PC: task 747
const docDiemTk = async (env, nd, slot) => {
  const r = await env.DB.prepare("SELECT diem FROM tong_kim WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if(!r)return 0;
  if(!Number.isSafeInteger(r.diem)||r.diem<0)throw new NpcOperationError();
  return r.diem;
};

export async function npcHang(c) {
  try{return await runNpcHang(c);}catch(error){if(error instanceof NpcOperationError)return loi(409,error.message);throw error;}
}
async function runNpcHang(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = body.o ?? 0;
  if (!Number.isInteger(slot)||slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const raw=env.DB.raw;
  const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật ở ô này");
  if(!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi, hãy mở lại giao dịch');
  let hero; try { hero = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }

  const npcK = String(body.npc || "").slice(0, 20);
  const cfg = Object.hasOwn(HANG,npcK)?HANG[npcK]:null;
  if (!cfg || npcK.startsWith("_")) return loi(400, "NPC không có bảng hàng");
  const viec = String(body.viec || "ds"),family='hang:'+npcK;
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
  const finish=async(value,commands=[])=>{
    const response=commitNpcOperation(hero,row,operation,{...value,nv:hero});
    await chayNT(raw,[...activityWrite(raw,nd.id,slot,hero,row),...commands]);return json(response);
  };

  // phải đứng đúng bản đồ của NPC (máy chủ giữ vị trí; chưa có nhịp thì lấy vị trí nhân vật)
  const z = Number((hero.srv && hero.srv.vt && hero.srv.vt.z) || (hero.viTri && hero.viTri.z) || 0) | 0;
  if (z !== (cfg.map | 0)) return loi(409, `Phải tới ${cfg.ten} (bản đồ ${cfg.map}) mới giao dịch được`, "sai-ban-do");

  const gold = () => Math.max(0, Number(hero.gold) || 0);

  if (viec === "ds") {
    const diem = cfg.diem === "tk" ? await docDiemTk(env, nd, slot)
      : cfg.diem === "pd" ? Math.max(0, Number(hero.pd && hero.pd.diem) || 0) : null;
    return json({
      npcOp:await issueNpcOperation(row,family,env.SESSION_KEY,hero),nv:hero,
      npc: npcK, ten: cfg.ten, gold: gold(), diem, donViDiem: cfg.diem || null,
      ban: (cfg.ban || []).map((x) => ({ k: x.k, ten: ten(x.k), gia: x.gia, webChon: !!x.webChon })),
      mua: (cfg.mua || []).map((x) => ({ k: x.k, ten: ten(x.k), gia: x.gia })),
      ghep: (cfg.ghep || []).map((x) => ({ id: x.id, ten: x.ten, ra: x.ra, n: x.n, can: x.can.map((y) => ({ k: y.k, ten: ten(y.k), n: y.n })) })),
      doi: (cfg.doi || []).map((x) => ({ ra: x.ra, ten: ten(x.ra), n: x.n, diem: x.diem })),
    });
  }

  if (viec === "mua") {
    const k = String(body.k || "").slice(0, 20);
    const muc = (cfg.ban || []).find((x) => x.k === k);
    if (!muc) return loi(409, "NPC không bán món này");
    const n = soLuong(body.n) , tong = muc.gia * n;
    if(n===null)return loi(400,'Số lượng không hợp lệ (1–999)');
    if (gold() < tong) return loi(409, `Không đủ ngôn lượng (cần ${tong})`, "thieu-tien");
    if (!nhanMon(hero,{k,n})) return loi(409, "Hành trang không đủ chỗ", "het-o");
    hero.gold = gold() - tong;
    return finish({ ok: true, msg: `Mua ${n} ${ten(k)} — trả ${tong} lượng`, gold: hero.gold, nhan: { k, ten: ten(k), n } });
  }

  if (viec === "ban") {
    const k = String(body.k || "").slice(0, 20);
    const muc = (cfg.mua || []).find((x) => x.k === k);
    if (!muc) return loi(409, "NPC không thu mua món này");
    const requested=soLuong(body.n);
    if(requested===null)return loi(400,'Số lượng không hợp lệ (1–999)');
    const n = Math.min(requested, coMon(hero, k));
    if (n < 1) return loi(409, "Trong hành trang không có món này", "khong-co-mon");
    const tong = muc.gia * n;
    truMon(hero, k, n);
    hero.gold = gold() + tong;
    return finish({ ok: true, msg: `Bán ${n} ${ten(k)} — nhận ${tong} lượng`, gold: hero.gold });
  }

  if (viec === "ghep") {
    const id = String(body.id || "").slice(0, 20);
    const ct = (cfg.ghep || []).find((x) => x.id === id);
    if (!ct) return loi(409, "Không có công thức này");
    for (const y of ct.can) if (coMon(hero, y.k) < y.n) return loi(409, `Thiếu ${ten(y.k)} (cần ${y.n})`, "thieu-nguyen-lieu");
    for (const y of ct.can) truMon(hero, y.k, y.n);
    if (!nhanMon(hero,{k:ct.ra,n:ct.n})) return loi(409, "Hành trang không đủ chỗ", "het-o");
    return finish({ ok: true, msg: `Ghép xong ${ct.ten}`, nhan: { k: ct.ra, ten: ten(ct.ra), n: ct.n } });
  }

  if (viec === "doi") {
    const ra = String(body.ra || "").slice(0, 20);
    const muc = (cfg.doi || []).find((x) => x.ra === ra);
    if (!muc) return loi(409, "Không có mức đổi này");
    if (!nhanMon(hero,{k:ra,n:muc.n})) return loi(409, "Hành trang không đủ chỗ", "het-o");
    if (cfg.diem === "tk") {
      const co = await docDiemTk(env, nd, slot);
      if (co < muc.diem) return loi(409, `Không đủ điểm Tống Kim (cần ${muc.diem}, đang có ${co})`, "thieu-diem");
      return finish({ ok: true, msg: `Đổi ${muc.n} ${ten(ra)} — trả ${muc.diem} điểm Tống Kim`, nhan: { k: ra, ten: ten(ra), n: muc.n } },[
        raw.prepare("UPDATE tong_kim SET diem = diem - ? WHERE user_id = ? AND slot = ? AND diem >= ?").bind(muc.diem,nd.id,slot,muc.diem),chanNT(raw)]);
    }
    if (cfg.diem === "pd") {
      hero.pd = hero.pd || {};
      const co = Math.max(0, Number(hero.pd.diem) || 0);
      if (co < muc.diem) return loi(409, `Không đủ điểm Phúc Duyên (cần ${muc.diem}, đang có ${co})`, "thieu-diem");
      hero.pd.diem = co - muc.diem;
      return finish({ ok: true, msg: `Đổi ${muc.n} ${ten(ra)} — trả ${muc.diem} điểm Phúc Duyên`, diem: hero.pd.diem, nhan: { k: ra, ten: ten(ra), n: muc.n } });
    }
    return loi(400, "NPC này không đổi bằng điểm");
  }

  return loi(400, "việc chưa hỗ trợ: " + viec);
}
