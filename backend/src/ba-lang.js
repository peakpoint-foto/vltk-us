// Ba Lăng huyện (zone 53): quái thường mob 42 / 43 / 31 cho EXP và bảng rơi như quái cấp 10 (chuẩn: Hoa Sơn, zone 2, mob 11, cấp 10).
// Quyết định chủ dự án 16/11/2026: ai farm loại quái nào ở Ba Lăng cũng nhận như nhau; từ cấp 11 trở lên EXP giảm 50% (rơi đồ giữ nguyên).
export const BA_LANG = Object.freeze({
  zone: 53,
  mobs: Object.freeze(["42", "43", "31"]),
  capChuan: 10,
  capGiam: 10,                 // nhân vật cấp > capGiam bị giảm EXP
  heSoGiam: 0.5,
  nguon: Object.freeze({ zone: 2, mob: "11" }),
});

// quái thường (loại 0) của Ba Lăng thuộc luật này
export function laBaLang(zone, mobId, loai = 0) {
  return Number(zone) === BA_LANG.zone && BA_LANG.mobs.includes(String(mobId)) && Number(loai) === 0;
}
// hệ số EXP theo cấp nhân vật
export const heSoExpBaLang = (capNv) => ((Number(capNv) || 1) > BA_LANG.capGiam ? BA_LANG.heSoGiam : 1);
