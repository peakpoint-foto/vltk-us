// SỐ ĐỎ "NHẬN THƯỞNG" (`ntc`) + BÁO MỐC GIỜ ONLINE (`onlBao`) — hai trường nhịp client đã đọc (main.js capNhatThuong / applyServer) mà trước đây
// Worker không gửi (khoảng trống B, docs 16/11). Máy chủ chỉ ĐẾM từ trạng thái nó đang giữ; nhận thưởng vẫn đi qua các route cũ.
//   ntc    = mã các phần thưởng đang chờ nhận: "dn" đăng nhập 42 ngày · "cap" mốc thăng cấp · "onl" online nhận thưởng · "pd" phúc duyên
//   onlBao = dòng tin khi vừa đủ mốc giờ online của ngày (thường 1 giờ) — client chỉ in, không đếm lại
import { GH } from "./gioihan.js";
import { ymdVN } from "./gio.js";
import { MOC } from "./api/thuongcap.js";
import { trangThai as trangThaiDn, SO_NGAY } from "./dangnhap.js";
import { giayHopLe } from "./api/phucduyen.js";
import { docCongTac, dangBat } from "./congtac.js";

const ngayUtc = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);   // đúng như api/thuongdn.js

// giây online tích luỹ CHƯA đổi trong ngày (srv.onl: { ng, s, nhan, da })
export function tichLuyOnl(srv, now = Date.now()) {
  const o = srv && srv.onl;
  if (!o || o.ng !== ymdVN(now)) return 0;
  return Math.max(0, Math.floor((Number(o.s) || 0) - (Number(o.da) || 0)));
}
export const onlNhan = (srv, now = Date.now()) => (srv && srv.onl && srv.onl.ng === ymdVN(now) ? Number(srv.onl.nhan) || 0 : 0);

// Gọi quanh ghiNhip: tl0 = tichLuyOnl TRƯỚC nhịp, tl1 = SAU nhịp → dòng tin khi vừa bước qua mốc `GH.thuongOnl.giay` (đủ cấp, còn lượt)
export function baoMocOnl(hero, tl0, tl1, now = Date.now()) {
  const g = GH.thuongOnl, srv = hero.srv || {};
  if (!(tl0 < g.giay && tl1 >= g.giay)) return [];
  if ((Number(hero.lvl) || 1) < g.cap) return [];
  const nhan = onlNhan(srv, now);
  if (nhan >= g.toiDa) return [];
  return [`Online nhận thưởng: bạn đã online đủ ${g.giay / 3600} giờ — có thể nhận thưởng (lần ${nhan + 1}/${g.toiDa}).`];
}

// các phần thưởng đang chờ nhận. dn = hàng bảng thuong_dn của TÀI KHOẢN ({n, da}) hoặc null; ct = công tắc (congtac.docCongTac)
export function thuongCho(hero, { dn = null, ct = {}, now = Date.now() } = {}) {
  const ds = [], srv = hero.srv && typeof hero.srv === "object" ? hero.srv : {}, lvl = Math.max(1, Number(hero.lvl) || 1);
  if (dangBat(ct, "thuong-dn")) {
    const t = trangThaiDn(dn || {}, ngayUtc(now), ngayUtc(now - 864e5));
    if (!t.daHomNay && t.n <= SO_NGAY) ds.push("dn");
  }
  if (dangBat(ct, "thuong-cap") && MOC.some((m, i) => lvl >= m.cap && ((Number(srv.tc) | 0) >> i & 1) === 0)) ds.push("cap");
  if (dangBat(ct, "thuong-online")) {
    const g = GH.thuongOnl;
    if (lvl >= g.cap && onlNhan(srv, now) < g.toiDa && tichLuyOnl(srv, now) >= g.giay) ds.push("onl");
  }
  if (dangBat(ct, "phuc-duyen")) {
    const g = GH.phucDuyen, tong = Math.max(0, (Number(srv.fy && srv.fy.s) || 0) - (Number(srv.fy && srv.fy.da) || 0));
    if (giayHopLe(tong) >= g.toiThieu) ds.push("pd");
  }
  return ds;
}

// đọc bảng thuong_dn rồi đếm — lỗi đọc thì bỏ "dn" (không làm hỏng nhịp)
export async function thuongChoNhip(env, uid, hero, now = Date.now()) {
  let dn = null, ct = {};
  try { ct = await docCongTac(env); } catch { /* mặc định */ }
  try { dn = await env.DB.prepare("SELECT n, da FROM thuong_dn WHERE user_id = ?").bind(uid).first(); } catch { dn = { n: 1, da: "" }; ct = { ...ct, "thuong-dn": false }; }
  return thuongCho(hero, { dn, ct, now });
}
