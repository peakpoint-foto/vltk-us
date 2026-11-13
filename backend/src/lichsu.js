// LỊCH SỬ GIAO DỊCH (F7): ghi mỗi lần chuyển đồ/vàng giữa người chơi hoặc qua Chợ Trời.
// Ghi "kiểu phụ": lỗi ghi sổ KHÔNG được làm hỏng giao dịch thật (mọi lỗi bị nuốt, chỉ mất dòng lịch sử).
// Bảng: lich_su_gd(user_id, slot, ten, loai, chi_tiet, tien, luc) — portal/migrations/0004.
import { damBaoBang } from "./schema.js";

export async function ghiGiaoDich(env, { uid, slot, ten, loai, chiTiet, tien }) {
  const u = Number(uid) | 0;
  if (!u) return 0;
  try {
    await damBaoBang(env);
    await env.DB.prepare(
      "INSERT INTO lich_su_gd (user_id, slot, ten, loai, chi_tiet, tien, luc) VALUES (?,?,?,?,?,?,datetime('now'))"
    ).bind(u, Number(slot) | 0, String(ten || "").slice(0, 40), String(loai || "").slice(0, 20),
      String(chiTiet || "").slice(0, 200), Math.max(0, Math.floor(Number(tien) || 0))).run();
    return 1;
  } catch { return 0; }
}

// "ms:5118×10, srv:3×2" — mô tả ngắn cho cột chi_tiet
export const moNgan = (ds) => (Array.isArray(ds) ? ds : [])
  .map((d) => `${String((d && d.k) || "srv:" + ((d && d.u) | 0))}×${Math.max(1, Number(d && d.n) || 1)}`)
  .join(", ").slice(0, 180);
