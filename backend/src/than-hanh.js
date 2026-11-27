// THẦN HÀNH PHÙ (ms:1266) — server1 script/item/ib/shenxingfu.lua, quyết định chủ dự án 17/11/2026:
// không hết hạn, không bị trừ; menu 3 mục: đi thành thị/thôn trấn chỉ định · đi bãi luyện công · đặt điểm hồi sinh.
// (Hai mục "Tìm Boss Đại/Tiểu Hoàng Kim" ẩn: web chưa có hệ boss Hoàng Kim chạy thật.)
// Điều kiện lấy từ shenxingfu.lua: cấp ≥ 5; không dùng ở bản đồ 375–386, 416–511, 44, 175, 197, 208–223, 336–339,
// 387–395 và các hoạt động có sổ riêng (Tống Kim, Phong Hỏa, ải, Viêm Đế...).
import CATALOG from './travel-catalog.json';
import SITES from './city-storage.json';

const KHOA = 'ms:1266', CAP_TOI_THIEU = 5;
// 3360 = mã bản đồ Phong Lăng Độ (bến đò) của web, cùng bản đồ c336 với 336 mà shenxingfu.lua cấm (336–339): cấm cả hai.
const DAI_CAM = [[375, 386], [416, 511], [208, 223], [336, 339], [387, 395]], LE_CAM = new Set([44, 175, 197, 3360]);
export const khuCam = (z) => LE_CAM.has(z) || DAI_CAM.some(([a, b]) => z >= a && z <= b);
const laThanh = (e) => e && ['thành', 'thôn'].includes(e.kind), laBai = (e) => e && ['chính', 'phụ'].includes(e.kind);
export const THAN_HANH = {
  khoa: KHOA, capToiThieu: CAP_TOI_THIEU,
  // z: bản đồ đang đứng; ctx.tk/ph: mã bãi Tống Kim / Phong Hỏa; ctx.hoatDong(z): có phải bãi hoạt động
  duocDung(z, lvl, ctx = {}) {
    const zone = Number(z);
    if (!Number.isInteger(zone) || zone <= 0 || khuCam(zone)) return false;
    if (zone === ctx.tk || zone === ctx.ph || (ctx.hoatDong && ctx.hoatDong(zone))) return false;
    return (Number(lvl) || 1) >= CAP_TOI_THIEU;
  },
  dsThanh: () => Object.entries(CATALOG.zones).filter(([id, e]) => laThanh(e) && Number(id) !== CATALOG.signup.z).map(([id]) => Number(id)),
  dsLuyen: () => Object.entries(CATALOG.zones).filter(([, e]) => laBai(e)).map(([id]) => Number(id)),
};
// Đặt điểm hồi sinh = điểm hồi sinh của rương gần nhất trong thành/thôn đang đứng (như mở rương: SetRevPos). null nếu không ở thành/thôn có rương.
export function diemHoiSinhGanNhat(pos) {
  if (!pos || !laThanh(CATALOG.zones[pos.z]) || pos.z === CATALOG.signup.z) return null;
  let tot = null, d0 = Infinity;
  for (const s of SITES.sites) { if (s.map !== pos.z) continue; const d = Math.hypot(pos.x - s.x, (pos.y - s.y) * 2); if (d < d0) { d0 = d; tot = s; } }
  return tot ? { ...tot.revival } : null;
}
