// /api/xem-do (F2): xem trang bị người chơi KHÁC đang ở gần.
// Luật: phải CÙNG BÃI và cách nhau ≤ GH.xemDo.gan theo vị trí MÁY CHỦ giữ (hero.srv.vt, còn mới),
// chỉ trả đúng các trường cần cho khung xem — KHÔNG trả túi, vàng, rương, EXP, nhiệm vụ…
// Giới hạn tốc độ theo (người, việc) để không dò được ai đang ở đâu.
import { json, loi } from "../util.js";
import { GH } from "../gioihan.js";
import { CAU_ONLINE } from "../solieu.js";
import { chanViec } from "../gioihan-viec.js";

const ten2 = (s) => String(s == null ? "" : s).trim().slice(0, 40);

// vị trí máy chủ còn mới? { z, x, y } hoặc null
function viTriMoi(hero) {
  const vt = hero && hero.srv && hero.srv.vt;
  if (!vt || !(Number(vt.t) > 0)) return null;
  if (Date.now() - Number(vt.t) > GH.xemDo.giayViTri * 1000) return null;
  const z = Number(vt.z), x = Number(vt.x), y = Number(vt.y);
  if (!Number.isFinite(z) || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { z, x, y };
}

export async function xemDo(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const chan = await chanViec(env, nd, "xem-do", { toiDa: GH.xemDo.moiPhut, cuaMs: 60000, thongDiep: "Xem đồ quá nhanh" });
  if (chan) return chan;

  const ten = ten2(body.ten);
  const slot = Number(body.o) | 0;
  if (!ten) return loi(400, "Thiếu tên người cần xem");
  if (slot < 0 || slot >= 3) return loi(400, "Ô nhân vật 0..2");

  // nhân vật của mình: cần vị trí máy chủ còn mới để so khoảng cách
  const rowMe = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!rowMe) return loi(409, "Chưa có nhân vật ở ô này");
  let me; try { me = JSON.parse(rowMe.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }
  const vtMe = viTriMoi(me);
  if (!vtMe) return loi(409, "Chưa xác định được vị trí — đi lại vài giây rồi thử lại", "chua-co-vi-tri");

  // người đang chơi thật (nhịp trong 3 phút): khớp tên tài khoản trước, rồi mới tới tên nhân vật
  const onl = await env.DB.prepare(CAU_ONLINE).all().catch(() => ({ results: [] }));
  const ds = onl.results || [];
  let uid = 0, slotDich = -1;
  const theoTk = ds.find((r) => String(r.ten) === ten);
  if (theoTk) { uid = Number(theoTk.user_id) | 0; slotDich = Number(theoTk.slot) | 0; }
  else {
    const r = await env.DB.prepare(
      "SELECT c.user_id, c.slot FROM characters c JOIN online o ON o.user_id = c.user_id AND o.slot = c.slot " +
      "WHERE json_extract(c.data, '$.name') = ? AND o.luc > datetime('now','-3 minutes') LIMIT 1"
    ).bind(ten).first().catch(() => null);
    if (r) { uid = Number(r.user_id) | 0; slotDich = Number(r.slot) | 0; }
  }
  if (!uid || slotDich < 0) return loi(404, "Không thấy người chơi nào ở gần đây", "khong-thay");
  if (uid === Number(nd.id) && slotDich === slot) return loi(409, "Đây là nhân vật của bạn", "chinh-minh");

  const rowDich = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(uid, slotDich).first();
  if (!rowDich) return loi(404, "Không thấy người chơi nào ở gần đây", "khong-thay");
  let dich; try { dich = JSON.parse(rowDich.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }
  const vtDich = viTriMoi(dich);
  if (!vtDich || vtDich.z !== vtMe.z) return loi(404, "Không thấy người chơi nào ở gần đây", "khong-thay");
  if (Math.hypot(vtDich.x - vtMe.x, vtDich.y - vtMe.y) > GH.xemDo.gan) {
    return loi(404, "Không thấy người chơi nào ở gần đây", "khong-thay");
  }

  // chỉ trường cần cho khung Soi đồ (windows.js soiDo): không túi/vàng/rương/chỉ số ẩn
  const equip = {};
  for (const [o, it] of Object.entries(dich.equip && typeof dich.equip === "object" ? dich.equip : {})) {
    if (it && it.k) equip[o] = it;
  }
  return json({
    nv: {
      name: String(dich.name || ""),
      lvl: Number(dich.lvl) | 0,
      fac: dich.fac == null ? null : dich.fac,
      facKey: dich.facKey || null,
      series: Number(dich.series) | 0,
      sex: dich.sex === "f" ? "f" : "m",
      equip,
      attr: dich.attr && typeof dich.attr === "object" ? dich.attr : {},
    },
  });
}
