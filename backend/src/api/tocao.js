// /api/to-cao (F13): tố cáo người chơi. Bảng to_cao.
// Luật: cấp ≥ 10; tối đa 5 tố cáo/ngày/người; nội dung ≤ 300 ký tự; quản trị xem ở viec `to-cao`.
import { SO_O, json, loi } from "../util.js";
import { GH } from "../gioihan.js";
import { ymdVN } from "../gio.js";
import { timNguoi } from "../timnguoi.js";

export async function toCao(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o) | 0;
  if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật ở ô này");
  let hero; try { hero = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }

  const g = GH.toCao, ngay = ymdVN();
  const dem = async () => Number((await env.DB.prepare("SELECT COUNT(*) AS n FROM to_cao WHERE tu_user_id = ? AND ngay = ?")
    .bind(nd.id, ngay).first().catch(() => ({ n: 0 }))).n) || 0;

  const viec = body.viec || "ds";
  if (viec === "ds") {
    const st = await env.DB.prepare(
      "SELECT id, bi_ten, loai, noi_dung, ngay, trang_thai, luc FROM to_cao WHERE tu_user_id = ? ORDER BY id DESC LIMIT 20"
    ).bind(nd.id).all().catch(() => ({ results: [] }));
    const d = await dem();
    return json({
      ds: (st.results || []).map((x) => ({ id: x.id | 0, biTen: x.bi_ten, loai: x.loai, noiDung: x.noi_dung, ngay: x.ngay | 0, trangThai: x.trang_thai, luc: x.luc })),
      conLai: Math.max(0, g.toiDaNgay - d), toiDaNgay: g.toiDaNgay, cap: g.cap,
    });
  }
  if (viec !== "gui") return loi(400, "việc chưa hỗ trợ: " + viec);

  if ((Number(hero.lvl) || 1) < g.cap) return loi(409, `Cần cấp ${g.cap} mới tố cáo được`, "chua-du-cap");
  const d = await dem();
  if (d >= g.toiDaNgay) return loi(409, `Hôm nay đã tố cáo ${g.toiDaNgay} lần`, "het-luot");
  const tenBi = String(body.ten || "").trim().slice(0, 40);
  if (!tenBi) return loi(400, "Thiếu tên người bị tố cáo");
  const dich = await timNguoi(env, tenBi);
  if (!dich) return loi(404, "Không thấy người chơi này", "khong-thay");
  if (dich.uid === Number(nd.id)) return loi(409, "Không tự tố cáo mình", "chinh-minh");
  const noiDung = String(body.noiDung || body.noi_dung || "").trim().slice(0, g.dai);
  if (noiDung.length < 5) return loi(400, "Nội dung tố cáo quá ngắn (≥ 5 ký tự)");
  const loai = String(body.loai || "khac").trim().slice(0, 20);

  await env.DB.prepare(
    "INSERT INTO to_cao (tu_user_id, tu_ten, bi_ten, loai, noi_dung, ngay, trang_thai, luc) VALUES (?,?,?,?,?,?, 'moi', datetime('now'))"
  ).bind(nd.id, nd.ten, dich.tenNv || dich.ten, loai, noiDung, ngay).run();
  return json({ ok: true, msg: "Đã gửi tố cáo — quản trị sẽ xem xét.", conLai: Math.max(0, g.toiDaNgay - d - 1) });
}
