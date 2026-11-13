import SOURCE from "./drops-source.json";
import DATA from "./drop-cap-do.json";

// gGenRandomItem0x8094ffc..0x809507c; kết quả cuối luôn kẹp1..10.
export function capMonNative(main, row, mobLevel, random = (n) => Math.floor(Math.random() * n)) {
  const minScale = Number(main.MinItemLevelScale), maxScale = Number(main.MaxItemLevelScale);
  if (!(minScale > 0 && maxScale > 0) || !Number.isInteger(mobLevel) || mobLevel < 1) throw new Error("Tham số cấp món native không hợp lệ");
  let lo = row.min ?? -1, hi = row.max ?? -1;
  if (lo < 0 || hi < 0) {
    lo = Math.trunc((mobLevel - 1) / minScale) + 1;
    hi = Math.trunc((mobLevel - 1) / maxScale) + 1;
    if (lo > hi) [lo, hi] = [hi, lo];
    const lower = Number(main.MinItemLevel), upper = Number(main.MaxItemLevel);
    if (!Number.isInteger(lower) || !Number.isInteger(upper) || lower > upper) throw new Error("Giới hạn cấp món native không hợp lệ");
    lo = Math.min(upper, Math.max(lower, lo)); hi = Math.min(upper, Math.max(lower, hi));
  }
  return Math.min(10, Math.max(1, lo + random(hi - lo + 1)));
}

// Không bốc lại khi dòng chỉ định loại/cấp không có định nghĩa client.
export function chonMonNguon(zone, mob, mobLevel, row, elite = false, random) {
  if (!SOURCE.maps[String(zone)]?.[String(mob)]) return null;
  const link = elite ? SOURCE.elites[String(zone)] : SOURCE.maps[String(zone)]?.[String(mob)];
  const table = link && SOURCE.tables[link.file], index = table?.rows.indexOf(row) ?? -1;
  const spec = index >= 0 && DATA.tables[link.file]?.[index];
  if (!spec || spec.quality !== 0 || row[0] !== 0) return null;
  const grade = capMonNative(table.main, spec, mobLevel, random);
  const def = DATA.catalog[`${row[1]}:${row[2]}:${grade}`];
  return def?.client ? { k: def.k, prefix: def.prefix, grade, series: spec.series, npcSeries: DATA.npcSeries[String(mob)] } : null;
}
