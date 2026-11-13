// /api/lich-hd — Lịch hoạt động (net.js lichHd): đọc bảng lich_hd do quản trị đặt (mặc định 4 hoạt động).
// Trả {ds:[{id, ten, gio, toi, dang}], homNay, ngay, luc}; giờ tính theo giờ VN (UTC+7).
// Logic đọc/tính nằm ở backend/src/lich.js (dùng chung với F11 nhắc hoạt động).
import { json } from "../util.js";
import { dsLich } from "../lich.js";

export async function lichHd(c) {
  const { env } = c;
  const r = await dsLich(env);
  return json({ ds: r.ds, homNay: {}, ngay: r.ngay, luc: r.luc });
}
