// Catalog cấp/loại trang bị và override dòng rơi từ server1; không đổi trọng số.
import fs from "node:fs";
import path from "node:path";
import { bangPc, iniPc, docJson, WEB, CO } from "./lib.mjs";
export function sourceDropLevels() {
  const prefixes = ["meleeweapon", "rangeweapon", "armor", "ring", "amulet", "boot", "belt", "helm", "cuff", "pendant"];
  const client = new Set(docJson("assets/web/item/items.json").items.map((i) => i.k));
  const catalog = {}, tables = {};
  for (const prefix of prefixes) for (const row of bangPc(`settings/item/004/${prefix}.txt`).rows) {
    const c = row._c, key = `${prefix}:${row._i}`;
    const nativeKey = `${+c[2]}:${+c[3]}:${+c[11]}`;
    if (+c[1] !== 0) throw new Error(`Không phải trang bị: ${key}`);
    if (catalog[nativeKey]) throw new Error(`Trùng loại/cấp native: ${nativeKey}`);
    catalog[nativeKey] = { k: key, prefix, client: client.has(key) };
  }
  const dropSource = docJson("backend/src/drops-source.json");
  for (const file of Object.keys(dropSource.tables)) {
    const ini = iniPc(file), rows = {};
    for (let i = 1; i <= +ini.Main.Count; i++) {
      const r = ini[String(i)]; if (!r || +r.Genre !== 0 || !(+r.RandRate > 0)) continue;
      const quality = Number(r.Quality ?? 0);
      if (quality === 0 && Number(r.EnchasableRate ?? ini.Main.EnchasableRate ?? 0) !== 0) throw new Error(`Chưa hỗ trợ trang bị khảm: ${file}/${i}`);
      rows[i - 1] = { quality, min: Number(r.MinItemLevel ?? -1), max: Number(r.MaxItemLevel ?? -1), series: Number(r.Series ?? ini.Main.Series ?? -1) };
    }
    tables[file] = rows;
  }
  const npcs = bangPc("settings/npcs.txt").rows, npcSeries = {};
  for (const mobs of Object.values(dropSource.maps)) for (const id of Object.keys(mobs)) {
    const series = Number(npcs[Number(id)]?.Series);
    if (!Number.isInteger(series) || series < -1 || series > 4) throw new Error(`Thiếu/sai hệ nguồn của quái ${id}`);
    npcSeries[id] = series;
  }
  return { catalog, tables, npcSeries };
}
if (CO.sinh) {
  const data = sourceDropLevels();
  fs.writeFileSync(path.join(WEB, "backend/src/drop-cap-do.json"), JSON.stringify({ _nguon: "server1 settings/item/004 + settings/droprate; tools/chuan-hoa/drop-cap-do.mjs --sinh", ...data }));
  console.log(`drop-cap-do: ${Object.keys(data.catalog).length} món native, ${Object.keys(data.tables).length} bảng`);
}
