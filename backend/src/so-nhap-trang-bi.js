// Chỉ hỗ trợ các món cấp1 của Sơ nhập. Không dùng
// bộ gieo dòng xanh của web: engine4 lọc bằng ngưỡng rồi chọn đều ứng viên.
import DATA from "./so-nhap-trang-bi.json";

export function itemRandom(seed) {
  let current = seed >>> 0;
  return (bound) => {
    if (!bound) return 0;
    current = (Math.imul(current, 0xf25) + 0x7385) >>> 0;
    return current % bound;
  };
}

export function taoThuongSoNhap(key, series, luck, levels, seed) {
  const def = DATA.items[key];
  const armor = key === "armor:1" || key === "armor:91";
  const supported = Array.isArray(levels) && (armor ? luck === 255 && levels.length === 1 && levels[0] === 7 :
    [50, 60].includes(luck) && levels.length === 2 && levels.every((n) => [1, 2].includes(n)));
  if (!def || !Number.isInteger(series) || series < 0 || series > 4 ||
      !supported || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error("Tham số thưởng Sơ nhập chưa được hỗ trợ");
  const random = itemRandom(seed);
  for (let attempt = 0; attempt < 21; attempt++) {
    // SetAttribute_Base luôn gọi g_Random cho cả7ô, kể cả ô type=-1.
    for (const [, lo, hi] of def.base) random(hi - lo + 1);
    const magic = [], used = new Set();
    for (let slot = 0; slot < levels.length; slot++) {
      const threshold = Math.trunc(random(1000000) * 100 / (100 + luck * 10));
      const candidates = DATA.rows.filter((r) => r.pre === (slot % 2 === 0 ? 1 : 0) &&
        (r.series === -1 || r.series === series) && r.level <= levels[slot] &&
        r.w[def.detail] > threshold && !used.has(r.a));
      if (!candidates.length) break; // engine bỏ toàn bộ các ô còn lại
      const r = candidates[random(candidates.length)];
      const values = r.p.map(([lo, hi]) => lo + random(hi - lo + 1));
      magic.push({ a: r.a, k: r.k, values }); used.add(r.a);
    }
    const valid = magic.every((r) => DATA.limits.filter((l) => l.a === r.a).every((l) =>
      r.values.every((v, i) => l.min[i] === -1 || v > l.min[i] && v < l.max[i])));
    if (valid) return { k: key, n: 1, s: series, m: 1, d: magic.map((r) => [r.k, r.values[0]]),
      pcReward: { version: 4, seed: seed >>> 0, luck, levels: [...levels], magic: magic.map((r) => [r.a, ...r.values]) } };
    random(100); // Gen_Equipment thử lại tối đa21lần khi phạm magicattrib_limit
  }
  throw new Error("Không sinh được trang bị thưởng Sơ nhập");
}
