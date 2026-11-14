// /api/npc-huyen-tinh — Thợ Rèn Huyền Tinh (tpl 202, npcghephuyentin.lua) — cụm 2, 12/11/2026.
// 2 viên Huyền Tinh cùng cấp = 1 viên cao hơn. Cấp 2..9: 100%. Cấp 10: 35%, thất bại mất 1 viên (chỉ mất 1 trong 2).
// Mỗi cấp tối đa 500 lần / lần bấm. Vật liệu: ms:9110..9119 (Huyền Tinh cấp 1..10). Máy chủ quyết toàn bộ.
import { SO_O, json, loi } from "../util.js";
import { conCho } from "../luoi.js";
import { nhanMon } from "../tui.js";
import { chayNT, XungDot } from "../nguyentu.js";
import { activityOwner, activityWrite } from "../activity-schema.js";
import { coMon, truMon } from "./npchang.js";
import {issueNpcOperation,checkNpcOperation,commitNpcOperation,NpcOperationError} from '../npc-operation.js';

export const HT_MAX_MOI_CAP = 500;
export const HT_KEY = (lvl) => "ms:" + (9109 + lvl); // cấp 1 -> ms:9110 … cấp 10 -> ms:9119
export const htTyLe = (capDich) => (capDich === 10 ? 35 : 100);

export function htThongKe(hero) {
  const r = [];
  for (let l = 1; l <= 10; l++) r.push(coMon(hero, HT_KEY(l)));
  return r; // r[0] = số viên cấp 1
}

// ghép tối đa nLan lần từ cấp lvl -> lvl+1. Trả {ok, xit} | {het:true} nếu hết ô. Sửa trực tiếp hero.bag.
export function htGhepCap(hero, lvl, nLan, rnd = Math.random) {
  if (!Number.isInteger(lvl) || lvl < 1 || lvl > 9 || !Number.isSafeInteger(nLan) || nLan < 1) return {ok: 0, xit: 0};
  const dich = lvl + 1;
  let n = Math.min(nLan, Math.floor(coMon(hero, HT_KEY(lvl)) / 2), HT_MAX_MOI_CAP);
  if (n < 1) return { ok: 0, xit: 0 };
  if (!conCho(hero.bag || [], HT_KEY(dich)) && !coMon(hero, HT_KEY(dich))) return { het: true };
  const rate = htTyLe(dich);
  let ok = 0, xit = 0;
  for (let i = 0; i < n; i++) (rnd() * 100 < rate ? ok++ : xit++);
  const trial = {...hero, bag: structuredClone(hero.bag || [])};
  truMon(trial, HT_KEY(lvl), ok * 2 + xit);
  if (ok > 0 && !nhanMon(trial, {k: HT_KEY(dich), n: ok})) return {het: true};
  hero.bag = trial.bag;
  return { ok, xit };
}

export function htChayTu(hero, tu, den, rnd = Math.random) {
  const dong = []; let co = false, het = false;
  for (let lvl = tu; lvl < den; lvl++) {
    const r = htGhepCap(hero, lvl, HT_MAX_MOI_CAP, rnd);
    if (r.het) { dong.push({ cap: lvl + 1, het: true }); het = true; co = true; break; }
    if (r.ok + r.xit > 0) { co = true; dong.push({ cap: lvl + 1, ok: r.ok, xit: r.xit }); }
  }
  return { co, het, dong };
}

export async function npcHuyenTinh(c) {
  try{return await runNpcHuyenTinh(c);}catch(error){if(error instanceof NpcOperationError)return loi(409,error.message);throw error;}
}
async function runNpcHuyenTinh(c) {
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
  const viec = String(body.viec || "ds");
  if (viec === "ds") return json({ dem: htThongKe(hero), toiDa: HT_MAX_MOI_CAP,npcOp:await issueNpcOperation(row,'huyen-tinh',env.SESSION_KEY,hero),nv:hero });
  const operation=await checkNpcOperation(hero,row,'huyen-tinh',body,env.SESSION_KEY);
  if(operation.replay){
    const current=await raw.prepare('SELECT id, ver FROM characters WHERE user_id = ? AND slot = ?').bind(nd.id,slot).first();
    if(!current||current.id!==row.id)return loi(409,'Nhân vật đã thay đổi');
    if(current.ver!==row.ver)throw new XungDot();
    return json(operation.response);
  }
  const key='huyen-tinh-roll:'+operation.id,draws=c.requestMemo?.get(key)||[];let index=0;
  c.requestMemo?.set(key,draws);
  const rnd=()=>{if(index===draws.length)draws.push(Math.random());return draws[index++];};

  const bak = JSON.stringify(hero.bag || []);
  const hoan = () => { hero.bag = JSON.parse(bak); };
  let kq;
  if (viec === "antoan") kq = htChayTu(hero, 1, 9,rnd);
  else if (viec === "tatca") kq = htChayTu(hero, 1, 10,rnd);
  else if (viec === "cap10") {
    const n = Number(body.n ?? 1);
    if (!Number.isSafeInteger(n) || n < 1 || n > HT_MAX_MOI_CAP) return loi(400, `Số lần ghép 1..${HT_MAX_MOI_CAP}`);
    if (Math.floor(coMon(hero, HT_KEY(9)) / 2) < 1) return loi(409, "Cần ít nhất 2 viên Huyền Tinh cấp 9 để ghép lên cấp 10.", "thieu-nguyen-lieu");
    const r = htGhepCap(hero, 9, n,rnd);
    if (r.het) { hoan(); return loi(409, "Hành trang hết ô trống, hãy dọn ít nhất 1 ô rồi ghép lại.", "het-o"); }
    kq = { co: true, het: false, dong: [{ cap: 10, ok: r.ok, xit: r.xit }] };
  } else return loi(400, "việc chưa hỗ trợ: " + viec);

  if (!kq.co) return loi(409, "Trong hành trang không có đủ 2 viên Huyền Tinh cùng cấp để ghép!", "thieu-nguyen-lieu");
  const response=commitNpcOperation(hero,row,operation,{ok:true,msg:'Ghép Huyền Tinh hoàn tất!',dem:htThongKe(hero),nv:hero,dong:kq.dong,het:kq.het});
  await luu();return json(response);
}
