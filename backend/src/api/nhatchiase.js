// Endpoint /api/nhat-chia-se  (tách từ index.js)
import { json, loi } from "../util.js";

export async function nhatChiaSe(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Tham khảo cài đặt nhặt đồ của người khác (net.js nhatChiaSe(o,b): {viec: "ds" | "chiaSe" | "go", nhat}).
    // Mỗi tài khoản chia sẻ một bản; người khác đọc được để áp vào auto.nhat của mình (xử lý ở client).
    const body = await request.json().catch(() => ({}));
    const viec = String(body.viec || "ds");
    const slot = Number(body.o) | 0;
    const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
    if (!row) return loi(409, "Chưa có nhân vật ở ô này");
    const hero = JSON.parse(row.data);
    const cuaToi = async () => {
      const r = await env.DB.prepare("SELECT luc FROM nhat_chia_se WHERE user_id = ?").bind(nd.id).first();
      return r ? String(r.luc).slice(11, 16) : null;
    };
    const dsKhac = async () => {
      const st = await env.DB.prepare(
        "SELECT ten, cap, fac, nhat, luc FROM nhat_chia_se WHERE user_id <> ? ORDER BY luc DESC LIMIT 30").bind(nd.id).all();
      return (st.results || []).map((r) => {
        let nhat = null;
        try { nhat = JSON.parse(r.nhat); } catch { nhat = null; }
        return { ten: r.ten, cap: r.cap | 0, fac: r.fac, gio: String(r.luc).slice(5, 16), nhat };
      }).filter((x) => x.nhat);
    };
    if (viec === "chiaSe") {
      const nhat = body.nhat && typeof body.nhat === "object" ? body.nhat : null;
      if (!nhat) return loi(400, "Thiếu cài đặt nhặt đồ");
      const js = JSON.stringify(nhat);
      if (js.length > 8000) return loi(400, "Cài đặt quá lớn");
      await env.DB.prepare(
        "INSERT INTO nhat_chia_se (user_id, ten, cap, fac, nhat, luc) VALUES (?,?,?,?,?,datetime('now')) " +
        "ON CONFLICT(user_id) DO UPDATE SET ten = excluded.ten, cap = excluded.cap, fac = excluded.fac, " +
        "nhat = excluded.nhat, luc = datetime('now')")
        .bind(nd.id, nd.ten, Math.max(1, Number(hero.lvl) || 1), hero.fac == null ? null : Number(hero.fac), js).run();
      return json({ ok: true, ds: await dsKhac(), toi: await cuaToi(), msg: "Đã chia sẻ cài đặt nhặt đồ" });
    }
    if (viec === "go") {
      await env.DB.prepare("DELETE FROM nhat_chia_se WHERE user_id = ?").bind(nd.id).run();
      return json({ ok: true, ds: await dsKhac(), toi: null, msg: "Đã gỡ bản chia sẻ" });
    }
    return json({ ds: await dsKhac(), toi: await cuaToi() });
}
