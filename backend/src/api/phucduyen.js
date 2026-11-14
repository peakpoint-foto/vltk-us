// /api/phuc-duyen (F5): đổi giờ online tích luỹ thành điểm phúc duyên.
// Luật PC (script/global/fuyuan.lua):
//   • 1 điểm mỗi 3600 s tích luỹ; nhận cần ≥ 7200 s HỢP LỆ;
//   • thời gian hợp lệ: quá 4 giờ tổng thì cứ 2 giờ thêm bị trừ 1 giờ (chống treo máy);
//   • tối đa 100 điểm mỗi lần; lần nhận thứ 2 trong ngày +2 điểm;
//   • điểm lưu ở hero.pd.diem (máy chủ giữ); tiêu ở cửa hàng 93 với giá KTC.pd (thanh.js muaPd).
// Đồng hồ do /api/nhip ghi vào hero.srv.fy (thongke.js): { s: tổng giây, ng: ngày nhận cuối, ln: số lần ngày đó }.
import { SO_O, json, loi } from "../util.js";
import { GH } from "../gioihan.js";
import { ymdVN, soNgay, hms } from "../gio.js";

import { chayNT } from "../nguyentu.js";
import { activityOwner, activityWrite } from "../activity-schema.js";

// giây HỢP LỆ theo luật PC (đã trừ phần vượt 4 giờ)
export function giayHopLe(tong) {
  const g = GH.phucDuyen;
  const t = Math.max(0, Math.floor(Number(tong) || 0));
  if (t <= g.giamSau) return t;
  return Math.max(0, t - Math.floor((t - g.giamSau) / g.giamMoi) * 3600);
}

const MENU = (diem, coThe) => ({
  text: "Phúc duyên tích luỹ theo giờ online. Mỗi giờ được một điểm; cần đủ hai giờ hợp lệ mới đổi được.",
  opts: [
    ["Đổi điểm phúc duyên", coThe ? "nhan" : null],
    ["Xem thời gian tích luỹ", "xem"],
    ["Giải thích cách tính", "about"],
    ["Mở cửa hàng phúc duyên", "shop"],
    ["Thôi", null],
  ],
});

export async function phucDuyen(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o) | 0;
  if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");

  const raw = env.DB.raw;
  const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật ở ô này");
  if (!activityOwner(c, row, slot)) return loi(409, "Nhân vật đã thay đổi — hãy mở lại đổi Phúc Duyên");
  let hero; try { hero = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }

  const g = GH.phucDuyen, ng = ymdVN();
  const srv = hero.srv && typeof hero.srv === "object" ? hero.srv : (hero.srv = {});
  const fy = srv.fy && typeof srv.fy === "object" ? srv.fy : (srv.fy = { s: 0, ng: 0, ln: 0 });
  hero.pd = hero.pd && typeof hero.pd === "object" ? hero.pd : (hero.pd = {});
  const tong = Math.max(0, (Number(fy.s) || 0) - (Number(fy.da) || 0));
  const hopLe = giayHopLe(tong);
  const diemGoiY = Math.min(g.toiDa, Math.floor(hopLe / g.moiDiem));
  const cungNgay = Number(fy.ng) === ng;
  const lan = cungNgay ? Math.max(0, Number(fy.ln) || 0) : 0;
  const info = () => ({
    tong, hopLe, ...hms(hopLe),
    diem: Math.max(0, Number(hero.pd.diem) || 0),
    diemGoiY, du: hopLe >= g.toiThieu,
    lan, lanHomNay: lan,
    canGiay: g.toiThieu, toiDa: g.toiDa, lan2: g.lan2,
  });

  const viec = body.viec || "mo";
  if (viec === "shop") return json({ shop: 93, diem: Math.max(0, Number(hero.pd.diem) || 0), nv: info() });
  if (viec === "about") {
    return json({
      talk: [
        "Mỗi giờ online tích luỹ được 1 điểm phúc duyên.",
        "Cần ít nhất 2 giờ hợp lệ cho một lần đổi, tối đa 100 điểm mỗi lần.",
        "Tích luỹ quá 4 giờ trong ngày thì cứ thêm 2 giờ bị trừ 1 giờ hợp lệ (chống treo máy).",
        "Lần đổi thứ hai trong cùng ngày được thêm 2 điểm.",
        "Điểm dùng để mua ở Thần bí Thương Nhân Liễu Ất (cửa hàng phúc duyên).",
      ],
      nv: info(),
    });
  }
  if (viec === "mo" || viec === "xem") {
    const i = info();
    return json({
      say: MENU(i.diem, i.du), diem: i.diem, nv: i,
      talk: [
        `Đã tích luỹ ${i.hopLe / 3600 | 0} giờ ${Math.floor((i.hopLe % 3600) / 60)} phút hợp lệ` + (i.du ? ` — đổi được ${i.diemGoiY} điểm.` : " — chưa đủ 2 giờ."),
        `Điểm phúc duyên hiện có: ${i.diem}.`,
      ],
    });
  }
  if (viec !== "nhan") return loi(400, "việc chưa hỗ trợ: " + viec);

  if (hopLe < g.toiThieu) {
    const con = hms(g.toiThieu - hopLe);
    return loi(409, `Chưa đủ 2 giờ hợp lệ (còn ${con.g} giờ ${con.p} phút ${con.gi} giây)`, "chua-du-gio");
  }
  const goc = Math.min(g.toiDa, Math.floor(hopLe / g.moiDiem));
  const them = lan >= 1 ? g.lan2 : 0;          // lần thứ 2 trong ngày (kể cả lần 3, 4… PC chỉ nói lần 2)
  const nhan = goc + them;
  fy.da = (Number(fy.da) || 0) + goc * g.moiDiem;
  fy.ng = ng; fy.ln = (cungNgay ? lan : 0) + 1;
  hero.pd.diem = Math.max(0, Number(hero.pd.diem) || 0) + nhan;
  await chayNT(raw, activityWrite(raw, nd.id, slot, hero, row));
  return json({
    nv: info(), pd: hero.pd, diem: hero.pd.diem, nhan,
    talk: [`Đổi ${goc} điểm phúc duyên` + (them ? ` (lần thứ ${lan + 1} trong ngày: +${them})` : "") + `. Còn lại: ${hero.pd.diem} điểm.`],
    tin: [`Phúc duyên: +${nhan} điểm (đang có ${hero.pd.diem})`],
  });
}
