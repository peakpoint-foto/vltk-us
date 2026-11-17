// TĂNG ÍCH TỔ ĐỘI (tin 58–59, 85; quyết định 17/11/2026): CHỈ ở bản quái chung của bãi luyện công. Từ 2 người cùng đội đang online cùng bãi:
// mỗi người +5 % tốc chạy VÀ tốc đánh (tối đa 8 người = +40 %), +2 sinh lực / nội lực mỗi giây mỗi người, kinh nghiệm +5 % mỗi mốc 2 / 4 / 6 / 8 người.
// Client (World.tangIchDoi) tự cộng tốc độ + hồi; máy chủ: nhân kinh nghiệm, nới trần hồi và trần sát thương theo tốc đánh (nhip.js), và loại mẫu
// đo tốc độ của ủy thác (uy-thac.js ghiMau tangIch). Số người = thành viên cùng đội có nhịp trong 60 giây gần nhất ở cùng bãi (bảng online).
// Bản chung/riêng do nhip.js ghi vào srv.chung lúc vào bãi (không tin cờ s.c gửi mỗi nhịp).
import CATALOG from "./travel-catalog.json";
const BAI_LUYEN = new Set(Object.entries(CATALOG.zones).filter(([, z]) => z.kind === "chính" || z.kind === "phụ").map(([id]) => String(id)));   // 38 bãi luyện công
export const TANG_ICH = { toc: 5, hoi: 2, kn: 5, moc: [2, 4, 6, 8], toiDa: 8 };
export const tangIchTheoN = (n) => {
  n = Math.max(1, Math.min(TANG_ICH.toiDa, Number(n) || 1));
  return n < 2 ? { n, toc: 0, hoi: 0, kn: 0 } : { n, toc: n * TANG_ICH.toc, hoi: n * TANG_ICH.hoi, kn: TANG_ICH.moc.filter((m) => n >= m).length * TANG_ICH.kn };
};
const dem = new Map();   // uid -> { t, zone, n }  (đệm 20 s: một nhịp ~ 5 s, không cần hỏi D1 mỗi nhịp)
// n người (≥ 1) cùng đội đang ở `zone` — chỉ hỏi khi đang ở bản quái chung của bãi luyện công
export async function soNguoiDoi(env, uid, zone, chung, now = Date.now()) {
  if (!chung || !BAI_LUYEN.has(String(zone))) return 1;
  const c = dem.get(uid);
  if (c && c.zone === zone && now - c.t < 20000) return c.n;
  let n = 1;
  try {
    const r = await env.DB.prepare(
      "SELECT COUNT(*) AS c FROM doi_thanh_vien m JOIN online o ON o.user_id = m.user_id " +
      "WHERE m.doi_id = (SELECT doi_id FROM doi_thanh_vien WHERE user_id = ?) AND o.zone = ? AND o.c = 1 AND o.luc > datetime('now','-1 minute')").bind(uid, zone).first();
    n = Math.max(1, Math.min(TANG_ICH.toiDa, Number(r && r.c) || 1));
  } catch { n = 1; }
  if (dem.size > 5000) dem.clear();
  dem.set(uid, { t: now, zone, n });
  return n;
}
export const xoaDemTangIch = () => dem.clear();
