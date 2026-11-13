// TIỆN ÍCH CÁ NHÂN (F9–F11): tóm tắt phiên, thống kê 7 ngày, nhắc hoạt động.
// Tất cả chỉ ĐỌC từ dữ liệu MÁY CHỦ đã ghi (hero.srv.pt / hero.srv.tk / bảng lich_hd) — không nhận số client.
import { SO_O, json, loi } from "../util.js";
import { ONL } from "../thongke.js";
import { hms, soNgay, ymdVN } from "../gio.js";
import { dsLich } from "../lich.js";

const docHero = async (env, nd, slot) => {
  const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return null;
  try { return JSON.parse(row.data); } catch { return null; }
};

// F9: phiên đang chơi — từ hero.srv.pt do /api/nhip ghi (thongke.js). Nghỉ quá 10 phút = phiên đã đóng.
export async function tomTatPhien(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o) | 0;
  if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const hero = await docHero(env, nd, slot);
  if (!hero) return loi(409, "Chưa có nhân vật ở ô này");
  const p = hero.srv && hero.srv.pt;
  const now = Date.now();
  const con = p && Number(p.t) > 0 && now - Number(p.t) <= ONL.gapPhienMs;
  if (!con) {
    return json({
      phien: null,
      msg: p ? "Phiên trước đã kết thúc (nghỉ quá 10 phút)." : "Chưa có phiên nào — vào game vài giây rồi xem lại.",
      luc: now,
    });
  }
  const giay = Math.max(0, Math.round((Number(p.t) - Number(p.bd)) / 1000));
  const s = Math.max(0, Math.round(Number(p.s) || 0));
  const h = hms(giay), ho = hms(s);
  return json({
    phien: {
      bd: Number(p.bd) || 0,
      giay, gio: h.g, phut: h.p, giayLe: h.gi,
      giayOnline: s, gioOnline: ho.g, phutOnline: ho.p, giayOnlineLe: ho.gi,
      kill: p.kill | 0, exp: Math.max(0, Number(p.exp) || 0), vang: Math.max(0, Number(p.vang) || 0),
      roi: p.roi | 0, chet: p.chet | 0, nghi: Math.round((now - Number(p.t)) / 1000),
    },
    luc: now,
  });
}

// F10: thống kê 7 ngày gần nhất — hero.srv.tk (thongke.js giữ ≤ ONL.ngayGiu ngày).
export async function thongKe(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o) | 0;
  if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const hero = await docHero(env, nd, slot);
  if (!hero) return loi(409, "Chưa có nhân vật ở ô này");
  const tk = Array.isArray(hero.srv && hero.srv.tk) ? hero.srv.tk : [];
  const ngay = tk.map((d) => ({
    ng: Number(d.ng) | 0,
    ngay: String(Number(d.ng) | 0).replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3"),
    s: Math.max(0, Math.round(Number(d.s) || 0)),
    kill: d.kill | 0,
    exp: Math.max(0, Number(d.exp) || 0),
    vang: Math.max(0, Number(d.vang) || 0),
  })).sort((a, b) => a.ng - b.ng);
  const tong = ngay.reduce((t, d) => ({ s: t.s + d.s, kill: t.kill + d.kill, exp: t.exp + d.exp, vang: t.vang + d.vang }),
    { s: 0, kill: 0, exp: 0, vang: 0 });
  const homNay = ngay.find((d) => d.ng === ymdVN()) || { ng: ymdVN(), s: 0, kill: 0, exp: 0, vang: 0 };
  return json({
    ngay, tong, homNay,
    giu: ONL.ngayGiu,
    gioiHan: { giayNhipToiDa: ONL.giayNhipToiDa },
    luc: Date.now(),
  });
}

// F11: nhắc hoạt động đang diễn ra hoặc sắp tới trong `phut` phút (mặc định 30) — đọc lich_hd.
export async function nhacHoatDong(c) {
  const { request, env } = c;
  const body = await request.json().catch(() => ({}));
  const co = body.phut != null && Number.isFinite(Number(body.phut));
  const phut = co ? Math.min(240, Math.max(1, Math.floor(Number(body.phut)))) : 30;   // thiếu = 30, có số thì kẹp 1..240
  const r = await dsLich(env);
  const now = Date.now();
  const ds = r.ds
    .filter((x) => x.bat && (x.dang || (x.toi != null && x.toi - now <= phut * 60000)))
    .map((x) => ({ ...x, conPhut: x.dang ? 0 : Math.max(0, Math.round((x.toi - now) / 60000)) }))
    .sort((a, b) => (a.dang === b.dang ? (a.toi || 0) - (b.toi || 0) : a.dang ? -1 : 1));
  return json({ ds, phut, ngay: r.ngay, luc: now });
}

// khoảng ngày giữa hai mốc (dùng cho client hiển thị "hôm qua") — giữ ở đây để test dùng chung
export const cachNgay = (a, b) => soNgay(a, b);
