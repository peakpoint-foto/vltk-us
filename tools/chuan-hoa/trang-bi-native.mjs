// Đầy đủ660mẫu trang bị thường và bảng thuộc tính v4 của server1.
import fs from "node:fs";
import path from "node:path";
import { bangPc, docJson, WEB, CO } from "./lib.mjs";
export function sourceEquipment() {
  const keys = new Map(docJson("assets/data/dong-xanh.json").rows.map((r) => [r.a, r.k]));
  const items = {};
  for (const prefix of ["meleeweapon", "rangeweapon", "armor", "ring", "amulet", "boot", "belt", "helm", "cuff", "pendant"]) {
    for (const r of bangPc(`settings/item/004/${prefix}.txt`).rows) {
      const c = r._c;
      items[`${prefix}:${r._i}`] = { detail: +c[2], particular: +c[3], level: +c[11],
        base: Array.from({ length: 7 }, (_, i) => c.slice(13 + i * 3, 16 + i * 3).map((s) => s === "" ? -1 : +s)) };
    }
  }
  const rows = bangPc("settings/item/004/magicattrib.txt").rows.filter((r) => r._c.slice(12, 22).some((v) => +v > 0)).map((r) => {
    const c = r._c, a = +c[4], k = keys.get(a);
    // Type139 bị magicattrib_limit cấm hoàn toàn, vẫn giữ trong RNG để engine
    // thử lại đúng chuỗi; không bỏ hàng rồi chuẩn hoá xác suất.
    if (!k && a !== 139) throw new Error(`Chưa ánh xạ thuộc tính ${a}`);
    return { a, k: k || "native139", pre: +c[1], series: c[2] === "" ? -1 : +c[2], level: +c[3],
      p: [[+c[5], +c[6]], [+c[7], +c[8]], [+c[9], +c[10]]], w: c.slice(12, 22).map(Number) };
  });
  const limits = bangPc("settings/item/004/magicattrib_limit.txt").rows.map((r) => ({ a: +r.MagicType,
    min: [+r.Min1, +r.Min2, +r.Min3], max: [+r.Max1, +r.Max2, +r.Max3] }));
  return { items, rows, limits };
}
if (CO.sinh) {
  const data = sourceEquipment();
  fs.writeFileSync(path.join(WEB, "backend/src/trang-bi-native.json"), JSON.stringify({ _nguon: "server1 settings/item/004 + ELF Gen_Equipment/Gen_MagicAttrib; tools/chuan-hoa/trang-bi-native.mjs --sinh", ...data }));
  console.log(`trang-bi-native: ${Object.keys(data.items).length}món/${data.rows.length}hàng thuộc tính`);
}
