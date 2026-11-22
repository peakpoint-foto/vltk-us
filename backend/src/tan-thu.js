// Túi hỗ trợ tân thủ (Thần Tiên Tỷ Tỷ, Ba Lăng huyện): vũ khí cấp 1 hợp môn phái (người chơi chọn loại)
// + Tiên Thảo Lộ. Vũ khí có đủ 6 dòng xanh, mỗi dòng ở 30% khoảng giá trị của dòng đó.
import IX from './tb-index.json';

export const TAN_THU_ZONE = 53;
export const TIEN_THAO_LO = {k: 'ms:71', n: 4};
export const DONG_XANH = 6, MUC_DONG = 0.3;
// Loại vũ khí cấp 1 (id trong tb-index.mon): [tiền tố, id, tên]
export const VU_KHI = {
  kiem: ['meleeweapon', 1, 'Kiếm'], dao: ['meleeweapon', 11, 'Đao'], con: ['meleeweapon', 21, 'Côn'],
  thuong: ['meleeweapon', 31, 'Thương'], chuy: ['meleeweapon', 41, 'Chùy'], songDao: ['meleeweapon', 51, 'Song đao'],
  trienThu: ['meleeweapon', 61, 'Triền thủ'], phiTieu: ['rangeweapon', 1, 'Phi tiêu'], tuTien: ['rangeweapon', 11, 'Tụ tiễn'],
  phiDao: ['rangeweapon', 21, 'Phi đao'],
};
// Môn phái (id char.json) -> loại vũ khí được chọn. Môn phái không rõ: 3 loại phổ thông.
export const THEO_PHAI = {
  0: ['con', 'dao', 'trienThu'], 1: ['dao', 'thuong', 'chuy'], 2: ['phiTieu', 'tuTien', 'phiDao'], 3: ['dao', 'trienThu'],
  4: ['kiem', 'trienThu'], 5: ['songDao', 'dao'], 6: ['con', 'trienThu'], 7: ['thuong', 'dao'], 8: ['kiem', 'trienThu'], 9: ['dao', 'kiem'],
};
export const MAC_DINH = ['kiem', 'dao', 'con'];
export const loaiChoPhai = (phai) => THEO_PHAI[phai] || MAC_DINH;

// 6 dòng xanh cho vũ khí: xen kẽ tiền tố/hậu tố như Gen_Equipment, cấp dòng thấp nhất, giá trị = min + 30% (max-min)
export function dongTanThu(prefix, he, random = Math.random) {
  const t = IX.t[prefix], dung = new Set(), ra = [];
  for (let i = 0; i < DONG_XANH; i++) {
    const pre = i % 2 === 0 ? 1 : 0, the = new Map();
    for (const r of IX.rows) {
      const [k, p, se, lv, , , w] = r;
      if (!(w[t] > 0) || p !== pre || dung.has(k) || (!pre && se !== he)) continue;
      const cu = the.get(k);
      if (!cu || lv < cu[3]) the.set(k, r);
    }
    if (!the.size) break;
    let tong = 0;
    for (const r of the.values()) tong += r[6][t];
    let x = random() * tong, chon = null;
    for (const r of the.values()) { chon = r; x -= r[6][t]; if (x < 0) break; }
    const [, , , , mn, mx] = chon;
    dung.add(chon[0]); ra.push([chon[0], Math.round(mn + (mx - mn) * MUC_DONG)]);
  }
  return ra;
}
export function taoVuKhiTanThu(loai, series, random = Math.random) {
  const def = VU_KHI[loai];
  if (!def) return null;
  const he = Number.isInteger(series) && series >= 0 && series <= 4 ? series : 0;
  return {k: def[0] + ':' + def[1], n: 1, s: he, m: 1, d: dongTanThu(def[0], he, random)};
}
