// /api/lich-su (F7): 50 dòng giao dịch gần nhất của CHÍNH người gọi.
// Chỉ đọc; không nhận tham số tên người khác nên không xem được sổ của người khác.
import { json, loi } from "../util.js";

export async function lichSu(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const n = Math.min(50, Math.max(1, Number(body.n) || 50));
  const r = await env.DB.prepare(
    "SELECT slot, ten, loai, chi_tiet, tien, luc FROM lich_su_gd WHERE user_id = ? ORDER BY id DESC LIMIT ?"
  ).bind(nd.id, n).all().catch(() => null);
  if (!r) return loi(500, "Chưa đọc được sổ giao dịch");
  return json({
    ds: (r.results || []).map((x) => ({
      slot: x.slot | 0, ten: x.ten, loai: x.loai, chiTiet: x.chi_tiet, tien: Number(x.tien) || 0, luc: x.luc,
    })),
    n,
  });
}
