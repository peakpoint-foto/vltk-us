// THƯỞNG DÙNG CHUNG (F0): cộng EXP cho nhân vật + lên cấp theo bảng máy chủ.
// Trước đây mỗi endpoint tự chép vòng `while (lvl < EXP_TABLE.length && exp >= need(lvl))` (datau.js,
// minhchu.js, nhiemvu.js, phonghoa.js, ruongtb.js, tongkim.js, viemde.js, vuotai.js, nhip.js) — lệch nhau
// ở mốc cấp khi EXP vượt nhiều cấp. Từ đây: MỌI chỗ cộng EXP dùng `congExp` để một quy tắc duy nhất:
//   - EXP âm/rác = 0; cấp luôn >= 1; dừng ở cấp cuối bảng (không tràn mảng).
//   - Mỗi cấp tiêu đúng `EXP_TABLE[cấp - 1]` (bảng 200 cấp: 100 = 50.000.000, 120 = 100.000.000, 150 = 800.000.000).
import EXP_TABLE from "./exp-table.json";

export const CAP_TOI_DA = EXP_TABLE.length;

// EXP cần để lên cấp kế khi đang ở `lvl` (kẹp trong bảng; quá bảng = 1e9 như các chỗ cũ)
export const canLenCap = (lvl) => Number(EXP_TABLE[Math.min(Math.max(1, Number(lvl) | 0) - 1, EXP_TABLE.length - 1)]) || 1e9;

// Tổng EXP quy đổi (EXP đang giữ + EXP của các cấp đã lên) — dùng để so/ghi thống kê
export const tongExp = (hero) => {
  const lvl = Math.max(1, Number(hero && hero.lvl) || 1);
  let t = Math.max(0, Number(hero && hero.exp) || 0);
  for (let l = 1; l < lvl; l++) t += Number(EXP_TABLE[l - 1]) || 0;
  return t;
};

// Cộng `n` EXP vào hero (sửa hero.exp/hero.lvl tại chỗ) — trả SỐ CẤP đã lên trong lần này.
export function congExp(hero, n) {
  if (!hero || typeof hero !== "object") return 0;
  let lvl = Math.max(1, Number(hero.lvl) || 1);
  let exp = Math.max(0, Number(hero.exp) || 0) + Math.max(0, Math.round(Number(n) || 0));
  const lvl0 = lvl;
  while (lvl < EXP_TABLE.length && exp >= (Number(EXP_TABLE[lvl - 1]) || 1e9)) {
    exp -= Number(EXP_TABLE[lvl - 1]) || 1e9;
    lvl += 1;
  }
  hero.lvl = lvl;
  hero.exp = exp;
  return lvl - lvl0;
}
