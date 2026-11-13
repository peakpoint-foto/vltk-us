// GIỚI HẠN TỐC ĐỘ DÙNG CHUNG theo (người dùng, việc) — F0(d).
// Đếm bằng D1 (bảng gioi_han_viec) nên đúng trên nhiều isolate, không như Map trong bộ nhớ.
// Cửa sổ cố định: cua = Math.floor(now / cuaMs). Mỗi việc khai `toiDa` lần trong `cuaMs`.
//
// Dùng ở route mới:
//   const chan = await chanViec(env, nd, "xem-do", { toiDa: 30, cuaMs: 60000 });
//   if (chan) return chan;                      // đã trả 429 kèm "thu-lai-sau" (giây)
// hoặc lấy số liệu: await demViec(env, nd.id, "xem-do", 60000) -> { dem, conLai, choGiay }
import { loi, json } from "./util.js";

// Quá nhiều dòng cũ (cửa sổ đã qua) thì dọn — chạy 1/50 lần để không tốn câu D1 mỗi lượt.
let lan = 0;

export async function demViec(env, uid, viec, cuaMs, tang = 0) {
  const cua = Math.floor(Date.now() / Math.max(1000, cuaMs));
  const ten = String(viec).slice(0, 40);
  try {
    if (tang) {
      const r = await env.DB.prepare(
        "INSERT INTO gioi_han_viec (user_id, viec, cua, dem) VALUES (?,?,?,1) " +
        "ON CONFLICT(user_id, viec, cua) DO UPDATE SET dem = dem + 1 RETURNING dem"
      ).bind(uid, ten, cua).first();
      // 1/50 lượt: xoá dòng của cửa sổ đã đóng (giữ cửa sổ hiện tại và cửa sổ trước)
      if (++lan % 50 === 0) {
        await env.DB.prepare("DELETE FROM gioi_han_viec WHERE cua < ?").bind(cua - 1).run().catch(() => {});
      }
      return Number((r && r.dem) || 1);
    }
    const r = await env.DB.prepare("SELECT dem FROM gioi_han_viec WHERE user_id = ? AND viec = ? AND cua = ?")
      .bind(uid, ten, cua).first();
    return Number((r && r.dem) || 0);
  } catch {
    return -1;   // D1 lỗi: -1 = "không biết" -> người gọi cho qua (không chặn oan khi máy chủ trục trặc)
  }
}

// Trả Response 429 nếu vượt, null nếu còn lượt. `toiDa` phải >= 1.
export async function chanViec(env, nd, viec, { toiDa = 30, cuaMs = 60000, thongDiep } = {}) {
  const uid = Number(nd && nd.id) | 0;
  if (!uid) return loi(401, "Chưa đăng nhập", "chua-dang-nhap");
  const dem = await demViec(env, uid, viec, cuaMs, 1);
  if (dem < 0 || dem <= toiDa) return null;
  const giay = Math.max(1, Math.ceil((cuaMs - (Date.now() % cuaMs)) / 1000));
  return json({
    loi: (thongDiep || "Thao tác quá nhanh") + ` — thử lại sau ${giay} giây`,
    ma: "thu-lai-sau", choGiay: giay, viec: String(viec),
  }, 429);
}
