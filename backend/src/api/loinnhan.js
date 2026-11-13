// /api/loi-nhan (F15): lời nhắn ngoại tuyến. Bảng loi_nhan.
// Luật: cấp ≥ 10; ≤ 100 ký tự/tin; 10 tin/giờ; giữ 7 ngày; người nhận mở thì đánh dấu đã đọc.
import { SO_O, json, loi } from "../util.js";
import { GH } from "../gioihan.js";
import { timNguoi } from "../timnguoi.js";

export async function loiNhan(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o) | 0;
  if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật ở ô này");
  let hero; try { hero = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }
  const g = GH.loiNhan;

  const ds = async () => {
    const st = await env.DB.prepare(
      "SELECT id, tu_ten, den_ten, chu, doc, luc FROM loi_nhan WHERE den_user_id = ? AND luc >= datetime('now', ?) ORDER BY id DESC LIMIT 50"
    ).bind(nd.id, `-${g.giuNgay} days`).all().catch(() => ({ results: [] }));
    return (st.results || []).map((x) => ({ id: x.id | 0, tu: x.tu_ten, den: x.den_ten, chu: x.chu, doc: !!x.doc, luc: x.luc }));
  };

  const viec = body.viec || "ds";
  if (viec === "ds") {
    const d = await ds();
    return json({ ds: d, chuaDoc: d.filter((x) => !x.doc).length, giuNgay: g.giuNgay, dai: g.dai });
  }
  if (viec === "doc") {
    const id = Number(body.id) | 0;
    if (!id) return loi(400, "Thiếu mã tin");
    const r = await env.DB.prepare("UPDATE loi_nhan SET doc = 1 WHERE id = ? AND den_user_id = ?").bind(id, nd.id).run();
    if (!(r.meta && r.meta.changes)) return loi(409, "Không có tin này", "khong-thay");
    const d2 = await ds();
    return json({ ok: true, ds: d2, chuaDoc: d2.filter((x) => !x.doc).length });
  }
  if (viec !== "gui") return loi(400, "việc chưa hỗ trợ: " + viec);

  if ((Number(hero.lvl) || 1) < g.cap) return loi(409, `Cần cấp ${g.cap} mới gửi tin được`, "chua-du-cap");
  const chu = String(body.chu || body.t || "").trim();
  if (chu.length < 1) return loi(400, "Tin nhắn trống");
  if (chu.length > g.dai) return loi(400, `Tin nhắn tối đa ${g.dai} ký tự`);
  const ten = String(body.ten || "").trim().slice(0, 40);
  if (!ten) return loi(400, "Thiếu người nhận");
  const dich = await timNguoi(env, ten);
  if (!dich) return loi(404, "Không thấy người chơi này", "khong-thay");
  if (dich.uid === Number(nd.id)) return loi(409, "Không tự nhắn cho mình", "chinh-minh");
  const so = Number((await env.DB.prepare("SELECT COUNT(*) AS n FROM loi_nhan WHERE tu_user_id = ? AND luc >= datetime('now','-1 hour')")
    .bind(nd.id).first().catch(() => ({ n: 0 }))).n) || 0;
  if (so >= g.moiGio) return loi(409, `Đã gửi ${g.moiGio} tin trong giờ — chờ bớt rồi gửi`, "het-luot");

  await env.DB.prepare("INSERT INTO loi_nhan (tu_user_id, tu_ten, den_user_id, den_ten, chu, doc, luc) VALUES (?,?,?,?,?,0,datetime('now'))")
    .bind(nd.id, nd.ten, dich.uid, dich.tenNv || dich.ten, chu).run();
  return json({ ok: true, msg: "Đã gửi tin nhắn" });
}
