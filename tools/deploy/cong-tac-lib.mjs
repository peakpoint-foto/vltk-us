export const CONG_TAC = [
  "thuong-dn", "thuong-online", "thuong-cap", "tan-thu", "phuc-duyen",
  "xem-do", "lich-su", "thong-bao-hen", "gian-lan", "tom-tat-phien",
  "thong-ke", "nhac-hoat-dong", "to-cao", "ban-be", "loi-nhan",
  "diem-danh", "uy-thac", "bao-loi", "npc-hang", "npc-cong-trang",
  "npc-su-kien", "bang", "cong-thanh", "npc-kim-hoang", "npc-tay-luyen",
  "npc-huyen-tinh", "npc-vang",
];

export const MAC_DINH_TAT = new Set([
  "uy-thac", "thuong-dn", "thuong-online", "thuong-cap", "tan-thu",
  "phuc-duyen", "diem-danh", "npc-hang", "npc-cong-trang", "npc-su-kien",
  "bang", "cong-thanh", "npc-kim-hoang", "npc-tay-luyen", "npc-huyen-tinh",
  "npc-vang",
]);

export const CONTAIN = [...MAC_DINH_TAT];

export function dangBat(ct, ten) {
  if (!ct || typeof ct !== "object" || Array.isArray(ct)) return false;
  return MAC_DINH_TAT.has(ten) ? ct[ten] === true : ct[ten] !== false;
}

export function mergeCongTac(current, desired) {
  const out = current && typeof current === "object" && !Array.isArray(current) ? { ...current } : {};
  for (const ten of CONG_TAC) {
    if (!(ten in desired)) continue;
    const bat = desired[ten] === true;
    if (MAC_DINH_TAT.has(ten)) {
      if (bat) out[ten] = true;
      else delete out[ten];
    } else if (bat) {
      delete out[ten];
    } else {
      out[ten] = false;
    }
  }
  return out;
}

export function trangThai(ct) {
  return Object.fromEntries(CONG_TAC.map((ten) => [ten, dangBat(ct || {}, ten)]));
}
