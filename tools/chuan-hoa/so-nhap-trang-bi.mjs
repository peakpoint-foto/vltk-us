// Trang bị thưởng Sơ nhập: version4/cấp1; vũ khí/dây chuyền2 dòng, áo1dòng mức7.
// node tools/chuan-hoa/so-nhap-trang-bi.mjs --sinh
import fs from "node:fs";
import path from "node:path";
import { bangPc, docJson, iniPc, WEB, CO } from "./lib.mjs";

const keys = new Map(docJson("assets/data/dong-xanh.json").rows.map((r) => [r.a, r.k]));
const rows = bangPc("settings/item/004/magicattrib.txt").rows.filter((r) =>
  (+r._c[3] <= 2 && (+r._c[12] > 0 || +r._c[16] > 0)) || (+r._c[3] <= 7 && +r._c[14] > 0)).map((r) => {
  const c = r._c, a = +c[4], k = keys.get(a);
  if (!k) throw new Error(`Chưa ánh xạ thuộc tính ${a}`);
  return { id: r._i - 1, a, k, pre: +c[1], series: c[2] === "" ? -1 : +c[2], level: +c[3],
    p: [[+c[5], +c[6]], [+c[7], +c[8]], [+c[9], +c[10]]], w: { 0: +c[12], 2: +c[14], 4: +c[16] } };
});
const items = {};
for (const [prefix, lines] of [["meleeweapon", [1]], ["amulet", [1, 11]], ["armor", [1, 91]]]) {
  const table = bangPc(`settings/item/004/${prefix}.txt`);
  for (const line of lines) {
    const r = table.rows.find((r) => r._i === line), c = r._c;
    const base = Array.from({ length: 7 }, (_, i) => {
      const at = 13 + i * 3;
      return [c[at] === "" ? -1 : +c[at], c[at + 1] === "" ? -1 : +c[at + 1], c[at + 2] === "" ? -1 : +c[at + 2]];
    });
    if (+c[11] !== 1) throw new Error(`Không phải trang bị cấp1: ${prefix}:${line}`);
    items[`${prefix}:${line}`] = { detail: +c[2], particular: +c[3], price: +c[10], base };
  }
}
const limits = bangPc("settings/item/004/magicattrib_limit.txt").rows.map((r) => ({ a: +r.MagicType,
  min: [+r.Min1, +r.Min2, +r.Min3], max: [+r.Max1, +r.Max2, +r.Max3] }));
const repair = iniPc("settings/item/abraderate.ini").Repair;
if (CO.sinh) {
  fs.writeFileSync(path.join(WEB, "backend/src/so-nhap-trang-bi.json"), JSON.stringify({
    _nguon: "server1 settings/item/004 + ELF Gen_Equipment/Gen_MagicAttrib; tools/chuan-hoa/so-nhap-trang-bi.mjs --sinh",
    version: 4, items, rows, limits,
    repair: { priceScale: +repair.ItemPriceScale, magicScale: +repair.MagicPriceScale } }));
  console.log(`[so-nhap-trang-bi] ${Object.keys(items).length} món, ${rows.length} dòng thuộc tính`);
}
