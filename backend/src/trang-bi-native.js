// Gen_Equipment/Gen_MagicAttrib version4 của server1, bảng004.
import DATA from "./trang-bi-native.json";
import { itemRandom } from "./so-nhap-trang-bi.js";

export function soDongNative(random = (n) => Math.floor(Math.random() * n)) {
  return Math.min(6, random(4) + 4);
}

export function taoTrangBiNative(key, series, luck, levels, seed) {
  const def = Object.hasOwn(DATA.items, key) && DATA.items[key];
  if (!def || !Number.isInteger(series) || series < 0 || series > 4 ||
      !Number.isInteger(luck) || luck < 0 || luck > 255 ||
      !Array.isArray(levels) || !levels.length || levels.length > 6 || levels.some((n) => !Number.isInteger(n) || n < 1 || n > 10) ||
      !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error("Tham số trang bị native không hợp lệ");
  const random = itemRandom(seed);
  for (let attempt = 0; attempt < 21; attempt++) {
    for (const [, lo, hi] of def.base) random(hi - lo + 1);
    const magic = [], used = new Set();
    for (let slot = 0; slot < levels.length; slot++) {
      const threshold = Math.trunc(random(1000000) * 100 / (100 + luck * 10));
      const choices = DATA.rows.filter((r) => r.pre === (slot % 2 ? 0 : 1) &&
        (r.series === -1 || r.series === series) && r.level <= levels[slot] && r.w[def.detail] > threshold && !used.has(r.a));
      if (!choices.length) break;
      const row = choices[random(choices.length)], values = row.p.map(([lo, hi]) => lo + random(hi - lo + 1));
      magic.push({ a: row.a, k: row.k, values }); used.add(row.a);
    }
    const valid = magic.every((r) => DATA.limits.filter((l) => l.a === r.a).every((l) =>
      r.values.every((v, i) => l.min[i] === -1 || v > l.min[i] && v < l.max[i])));
    if (valid) return { k: key, n: 1, s: series, d: magic.map((r) => [r.k, r.values[0]]),
      pcNative: { version: 4, seed, luck, levels: [...levels], magic: magic.map((r) => [r.a, ...r.values]) } };
    random(100);
  }
  return null; // Gen_Equipment thất bại sau21lượt, không bốc món khác.
}
