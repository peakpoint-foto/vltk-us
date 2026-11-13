// /api/ban-be (F14): danh sách bạn bè. Bảng ban_be — mỗi chiều một dòng, tối đa 50 dòng/người.
// Không cần người kia đồng ý (PC cũng thêm thẳng vào danh sách); ai muốn bỏ thì tự xoá phía mình.
import { SO_O, json, loi } from "../util.js";
import { GH } from "../gioihan.js";
import { timNguoi, DANG_CHOI_SQL } from "../timnguoi.js";

export async function banBe(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o) | 0;
  if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  if (!(await env.DB.prepare("SELECT 1 AS x FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first())) {
    return loi(409, "Chưa có nhân vật ở ô này");
  }
  const g = GH.banBe;

  const ds = async () => {
    const st = await env.DB.prepare(
      "SELECT b.id, b.ban_user_id, b.ban_ten, b.luc, CASE WHEN " + DANG_CHOI_SQL + " THEN 1 ELSE 0 END AS dang " +
      "FROM ban_be b LEFT JOIN online o ON o.user_id = b.ban_user_id WHERE b.user_id = ? AND b.slot = ? ORDER BY b.ban_ten"
    ).bind(nd.id, slot).all().catch(() => ({ results: [] }));
    return (st.results || []).map((x) => ({
      id: x.id | 0, ten: x.ban_ten, dangChoi: !!x.dang, luc: x.luc,
    }));
  };

  const viec = body.viec || "ds";
  if (viec === "ds") return json({ ds: await ds(), toiDa: g.toiDa });

  if (viec === "them") {
    const ten = String(body.ten || "").trim().slice(0, 40);
    if (!ten) return loi(400, "Thiếu tên người chơi");
    const dich = await timNguoi(env, ten);
    if (!dich) return loi(404, "Không thấy người chơi này", "khong-thay");
    if (dich.uid === Number(nd.id)) return loi(409, "Không tự kết bạn với mình", "chinh-minh");
    const so = Number((await env.DB.prepare("SELECT COUNT(*) AS n FROM ban_be WHERE user_id = ? AND slot = ?")
      .bind(nd.id, slot).first().catch(() => ({ n: 0 }))).n) || 0;
    if (so >= g.toiDa) return loi(409, `Danh sách bạn đã đủ ${g.toiDa} người`, "day");
    const co = await env.DB.prepare("SELECT id FROM ban_be WHERE user_id = ? AND slot = ? AND ban_user_id = ?")
      .bind(nd.id, slot, dich.uid).first();
    if (co) return loi(409, "Đã có trong danh sách bạn", "da-co");
    await env.DB.prepare("INSERT INTO ban_be (user_id, slot, ban_user_id, ban_ten, luc) VALUES (?,?,?,?,datetime('now'))")
      .bind(nd.id, slot, dich.uid, dich.tenNv || dich.ten).run();
    return json({ ok: true, msg: `Đã thêm ${dich.tenNv || dich.ten}`, ds: await ds(), toiDa: g.toiDa });
  }

  if (viec === "xoa") {
    const id = Number(body.id) | 0;
    if (!id) return loi(400, "Thiếu mã bạn bè");
    const r = await env.DB.prepare("DELETE FROM ban_be WHERE id = ? AND user_id = ? AND slot = ?").bind(id, nd.id, slot).run();
    if (!(r.meta && r.meta.changes)) return loi(409, "Không có người này trong danh sách", "khong-thay");
    return json({ ok: true, msg: "Đã xoá khỏi danh sách bạn", ds: await ds(), toiDa: g.toiDa });
  }

  return loi(400, "việc chưa hỗ trợ: " + viec);
}
