// Số liệu vận hành (task 15/16) — đo bằng dữ liệu thật, không ước lượng.
//
// Hai bảng:
//   online   mỗi tài khoản một dòng, cập nhật tối đa 1 lần/phút khi gọi /api/nhip.
//   so_nhip  mỗi dòng là một nhịp CÓ giết quái: giây kể từ nhịp trước, số kill nhận,
//            số kill bị cắt vì vượt ngưỡng (chạm GH.nhip), cấp nhân vật.
//
// Ghi theo lô (≥ 20 dòng hoặc quá 45 giây) để không tốn một lượt D1 cho mỗi nhịp.
// Mất lô khi isolate bị thu hồi là chấp nhận được: cần xu hướng, không cần kế toán.

import { damBaoBang } from "./schema.js";
import {queueOnlineWrite} from './online-write-batch.js';

const HANG = [];
const HAN_DONG = 20;
const CHO_MS = 45_000;
let lanGhi = 0;
let dangGhi = null;

const ONLINE_MS = 60_000;
const daGhiOnline = new WeakMap(); // DB binding -> user_id -> reserved write

export function ghiSoNhip(env, r) {
  HANG.push({ ...r, ngay: new Date().toISOString().slice(0, 10), phut: Math.floor(Date.now() / 60_000) });
  if (HANG.length >= HAN_DONG || Date.now() - lanGhi > CHO_MS) return xaHang(env);
  return Promise.resolve(0);
}

export function xaHang(env) {
  if (dangGhi || !HANG.length) return dangGhi || Promise.resolve(0);
  const lo = HANG.splice(0, 200);
  lanGhi = Date.now();
  dangGhi = (async () => {
    try {
      await damBaoBang(env);
      await env.DB.batch(lo.map((r) => env.DB.prepare(
        "INSERT INTO so_nhip (ngay, phut, user_id, ten, zone, giay, kill, cat, cap, vang, luc) VALUES (?,?,?,?,?,?,?,?,?,?,datetime('now'))"
      ).bind(r.ngay, r.phut, r.uid | 0, String(r.ten || ""), r.zone | 0,
        Math.round((Number(r.giay) || 0) * 10) / 10, r.kill | 0, r.cat | 0, r.cap | 0,
        Math.round((Number(r.vang) || 0) * 100) / 100)));
    } catch { /* mất mẫu còn hơn làm hỏng nhịp chơi */ }
    finally { dangGhi = null; }
    return lo.length;
  })();
  return dangGhi;
}

export async function ghiOnline(env, { uid, ten, zone, slot, c = 0 },context) {
  const now = Date.now();
  const db=typeof env.DB.raw?.batch==='function'?env.DB.raw:env.DB;
  let written=daGhiOnline.get(db);if(!written){written=new Map();daGhiOnline.set(db,written);}
  const previous=written.get(uid);
  const cNgay=c?1:0, doi=(zone|0)!==(previous?.zone)||(slot|0)!==(previous?.slot)||cNgay!==(previous?.c);
  if(!uid||(previous&&!doi&&now-previous.at<ONLINE_MS))return;
  const reservation={at:now,zone:zone|0,slot:slot|0,c:cNgay};written.set(uid,reservation);
  if(written.size>5000)for(const [key,value] of written)if(now-value.at>ONLINE_MS)written.delete(key);
  try {
    const stamp=new Date(now).toISOString().replace('T',' ').slice(0,-1);
    await queueOnlineWrite(db,async()=>{
      await damBaoBang(env);
      return db.prepare("INSERT INTO online (user_id, ten, zone, slot, luc, c) VALUES (?,?,?,?,?,?) " +
        "ON CONFLICT(user_id) DO UPDATE SET ten=excluded.ten, zone=excluded.zone, slot=excluded.slot, luc=excluded.luc, c=excluded.c WHERE online.luc IS NULL OR online.luc <= excluded.luc")
        .bind(uid | 0, String(ten || ""), zone | 0, slot | 0,stamp, c ? 1 : 0);
    },context);
  } catch(error) {
    if(written.get(uid)===reservation)written.delete(uid);
    console.error('online-write-failed',['online-write-batch-ack','online-write-batch-timeout'].includes(error?.message)?error.message:'storage');
  }
}

// Số người đang chơi thật: có nhịp trong 3 phút gần nhất.
export const CAU_ONLINE = "SELECT user_id, ten, zone, slot, luc FROM online WHERE luc > datetime('now','-3 minutes')";

// Tài khoản đang bị khoá: kiểm tối đa 1 lần/phút mỗi người (bảng quản trị khoá thì có hiệu lực ngay
// ở nhịp kế tiếp, không phải chờ đăng nhập lại).
const KHOA = new Map();
// xoá đệm khoá (dùng khi quản trị vừa mở khoá, hoặc trong test)
export function xoaKhoaCache() { KHOA.clear(); }
export async function biKhoa(env, uid) {
  const now = Date.now(), c = KHOA.get(uid);
  if (c && now - c.t < 60_000) return c.k;
  let k = null;
  try {
    const r = await env.DB.prepare("SELECT den, ly_do FROM khoa_tk WHERE user_id = ?").bind(uid).first();
    if (r) {
      const iso = new Date().toISOString().slice(0, 19).replace("T", " ");
      if (!r.den || String(r.den) > iso) k = { den: r.den, lyDo: r.ly_do };
      else await env.DB.prepare("DELETE FROM khoa_tk WHERE user_id = ?").bind(uid).run();
    }
  } catch { /* bảng chưa có */ }
  KHOA.set(uid, { t: now, k });
  if (KHOA.size > 5000) for (const [u, v] of KHOA) if (now - v.t > 60_000) KHOA.delete(u);
  return k;
}

