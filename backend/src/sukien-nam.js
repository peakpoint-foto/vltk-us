// Sự kiện 12 tháng (cụm 4, 12/11/2026) — theo script/sukien_nam + SKN_ThangMo (cfg_server.lua) + khối rơi 12 tháng của g_npcdeath.lua.
//   * Tháng đang mở = THÁNG THẬT theo giờ Việt Nam (PC dùng GetLocalDate("%m")); CFG_SuKienT1..T12 đều bật. env.SKN_THANG_TEST (1..12) ép mở một tháng để thử.
//   * Rơi nguyên liệu từ QUÁI THƯỜNG: quái cấp ≥ 30 và bãi cấp ≥ 50 (SKN_CAP_QUAI / SKN_CAP_BANDO), tỉ lệ 7% mỗi con, rơi ĐÚNG MỘT món ngẫu nhiên trong bảng
//     (SKN_RoiMot). Bản web chỉ có tháng 11 (thảo dược 5154-5156 -> ms:9203..9205). Tháng 9, 10, 12 chưa có bản web.
//   * Vật phẩm tháng 11 là vật phẩm mới của web (ms:92xx) vì bảng vật phẩm web không có mã PC 6/1/5154..5160.
export const CAP_QUAI = 30, CAP_BANDO = 50, TILE = 0.07;
export const THANG_CO_WEB = [11];

export const T11 = {
  ten: "Tửu Dược Sư",
  mua: {
    hlc: { k: "ms:9201", ten: "Hoàng Linh Chi", gia: 30000, tien: "gold" },    // 3 vạn ngân lượng / cái
    hc: { k: "ms:9202", ten: "Hổ Cốt", gia: 1, tien: "xu" },                   // 1 Tiền Đồng / cái
  },
  thao: ["ms:9203", "ms:9204", "ms:9205"],   // Linh Chi Thảo 5154, Nhân Sâm Nghìn Năm 5155, Chỉ Huyết Thảo 5156 — mỗi bộ cần 1 mỗi loại
  nau: {
    utlt: { ten: "Tiên Linh Tửu", goc: "ms:9201", ra: "ms:9206" },              // + Hoàng Linh Chi 5157 -> Tiên Linh Tửu 5159
    uhct: { ten: "Hổ Cốt Tửu", goc: "ms:9202", ra: "ms:9207" },                 // + Hổ Cốt 5158 -> Hổ Cốt Tửu 5160
  },
  roi: ["ms:9203", "ms:9204", "ms:9205"],
};
export const SL_TOI_DA = 999;   // AskClientForNumber(…, 1, 999, …)

// tháng đang mở theo giờ VN (hoặc tháng ép thử)
export function thangHienTai(env, t = Date.now()) {
  const th = Number(env && env.SKN_THANG_TEST) | 0;
  if (th >= 1 && th <= 12) return th;
  return new Date(t + 7 * 3600e3).getUTCMonth() + 1;
}
export const thangMo = (env, thang, t) => thangHienTai(env, t) === thang;

// bảng rơi của tháng đang mở (chỉ tháng 11 có ở web)
export function bangRoi(env, t) {
  return thangMo(env, 11, t) ? T11.roi : null;
}
// một con quái chết -> khoá món sự kiện rơi (hoặc null). rnd = Math.random.
export function roiSuKien(env, { kind, mobLvl, capBaiNho }, rnd = Math.random, t) {
  const bang = bangRoi(env, t);
  if (!bang || kind !== 0) return null;                 // chỉ quái thường (GetNpcPowerType == 1)
  if ((Number(mobLvl) || 0) < CAP_QUAI) return null;
  if ((Number(capBaiNho) || 0) < CAP_BANDO) return null;
  if (rnd() >= TILE) return null;
  return bang[Math.min(bang.length - 1, Math.floor(rnd() * bang.length))];
}
