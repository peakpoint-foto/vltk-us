// /api/thuong-online (F3): thưởng giờ online trong ngày.
// Luật PC (script/bonus_onlinetime/*): giờ online cộng dồn theo NGÀY (0h giờ VN); đủ 3600 s tích luỹ thì
// nhận được một lần, tối đa 6 lần/ngày; mỗi lần trừ 3600 s; cần cấp ≥ 150 (PC cho "hoặc đã chuyển sinh",
// web chưa có chuyển sinh). EXP thưởng là web chọn (PC phát vật phẩm) — xem GH.thuongOnl.
// Đồng hồ do /api/nhip ghi vào hero.srv.onl (thongke.js) nên client không sửa được, không nhận hai lần.
import { SO_O, json, loi } from "../util.js";
import { GH } from "../gioihan.js";
import { ymdVN, hms } from "../gio.js";
import { congExp } from "../thuong.js";
import { chayNT } from "../nguyentu.js";
import { activityOwner, activityWrite } from "../activity-schema.js";

export async function thuongOnline(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o) | 0;
  if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");

  const raw = env.DB.raw;
  const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật ở ô này");
  if (!activityOwner(c, row, slot)) return loi(409, "Nhân vật đã thay đổi — hãy mở lại nhận thưởng");
  let hero; try { hero = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }

  const g = GH.thuongOnl, ng = ymdVN();
  const srv = hero.srv && typeof hero.srv === "object" ? hero.srv : (hero.srv = {});
  // ngày mới = đồng hồ mới (không ghi vào nhân vật ở đây, chỉ hiện 0 cho tới nhịp đầu ngày)
  const onl = srv.onl && srv.onl.ng === ng ? srv.onl : { ng, s: 0, nhan: 0, da: 0 };
  const tichLuy = Math.max(0, Math.floor((Number(onl.s) || 0) - (Number(onl.da) || 0)));
  const nhan = Number(onl.nhan) || 0;
  const lvl = Math.max(1, Number(hero.lvl) || 1);
  const info = () => {
    const da = Number(onl.da) || 0, nhanNow = Number(onl.nhan) || 0;
    const tich = Math.max(0, Math.floor((Number(onl.s) || 0) - da));
    return {
      giay: tich, ...hms(tich),
      nhan: nhanNow, conLai: Math.max(0, g.toiDa - nhanNow),
      canGiay: g.giay, exp: g.exp, cap: g.cap,
      duGio: tich >= g.giay, duCap: lvl >= g.cap,
    };
  };

  const viec = body.viec || "mo";
  if (viec === "mo" || viec === "xem") return json({ nv: info() });
  if (viec !== "nhan") return loi(400, "việc chưa hỗ trợ: " + viec);

  if (nhan >= g.toiDa) return loi(409, `Hôm nay đã nhận đủ ${g.toiDa} lần`, "het-luot");
  if (tichLuy < g.giay) {
    const con = hms(g.giay - tichLuy);
    return loi(409, `Chưa đủ ${g.giay / 3600} giờ online (còn ${con.g} giờ ${con.p} phút ${con.gi} giây)`, "chua-du-gio");
  }
  if (lvl < g.cap) return loi(409, `Cần cấp ${g.cap} mới nhận được thưởng online`, "chua-du-cap");

  onl.da = (Number(onl.da) || 0) + g.giay;
  onl.nhan = nhan + 1;
  srv.onl = onl;
  const lenCap = congExp(hero, g.exp);
  await chayNT(raw, activityWrite(raw, nd.id, slot, hero, row));
  return json({
    nv: info(), hero: { exp: hero.exp, lvl: hero.lvl }, lenCap,
    msg: `Nhận thưởng online lần ${onl.nhan}/${g.toiDa}: +${g.exp.toLocaleString("vi-VN")} EXP` + (lenCap ? ` (lên ${lenCap} cấp)` : ""),
  });
}
