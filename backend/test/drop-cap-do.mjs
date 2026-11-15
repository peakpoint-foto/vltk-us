import assert from "node:assert/strict";
import fs from "node:fs";
import { sourceDropLevels } from "../../tools/chuan-hoa/drop-cap-do.mjs";
import DATA from "../src/drop-cap-do.json";
import SOURCE from "../src/drops-source.json";
import { itemRandom } from "../src/so-nhap-trang-bi.js";
import { capMonNative, chonMonNguon } from "../src/drop-cap-do.js";
import { soDongNative } from "../src/trang-bi-native.js";
const source = sourceDropLevels(); assert.deepEqual(DATA.catalog, source.catalog); assert.deepEqual(DATA.tables, source.tables);
assert.deepEqual(DATA.npcSeries, source.npcSeries);
const main = { MinItemLevelScale: 20, MaxItemLevelScale: 10, MinItemLevel: 1, MaxItemLevel: 10 };
const refs = fs.readFileSync(new URL("../../docs/CHUAN-HOA/drop-level-native.txt", import.meta.url), "utf8").split(/\r?\n/).filter((s) => s.startsWith("DROPLV "));
assert.equal(refs.length, 2400);
for (const line of refs) {
  const [mode, mob, seed, expected] = line.slice(7).split(" ").map(Number), random = itemRandom(seed);
  random(1); // Vé chọn dòng gGenRandomItem được gieo trước cấp món.
  assert.equal(capMonNative(main, mode ? { min: 3, max: 8 } : {}, mob, random), expected, line);
}
const slots = fs.readFileSync(new URL("../../docs/CHUAN-HOA/drop-magic-slots-native.txt", import.meta.url), "utf8").split(/\r?\n/).filter((s) => s.startsWith("DROPMAG "));
assert.equal(slots.length, 1200);
for (const line of slots) {
  const [, mob, seed, expected] = line.slice(8).split(" ").map(Number), random = itemRandom(seed);
  random(1); const grade = capMonNative(main, {}, mob, random);
  const count = soDongNative(random);
  assert.equal(grade * (1 + (count >= 5 ? 10 : 0) + (count >= 6 ? 100 : 0)), expected, line);
}
// Particular do dòng nguồn chỉ định; không được bốc một loại trang bị khác.
const link = SOURCE.maps[19][11], table = SOURCE.tables[link.file];
for (const row of table.rows.filter((r) => r?.[0] === 0 && r[3] > 0)) {
  const got = chonMonNguon(19, 11, 25, row, false, () => 0);
  if (got) assert.equal(got.k, DATA.catalog[`${row[1]}:${row[2]}:${got.grade}`].k);
}
assert.equal(chonMonNguon(999999, 11, 25, [0, 0, 0, 1]), null);
assert.equal(chonMonNguon(19, 11, 25, [...table.rows[0]]), null, "dòng phải thuộc bảng nguồn đã chọn");
assert.throws(() => capMonNative({ ...main, MinItemLevelScale: 0 }, {}, 25));
console.log("Cấp trang bị rơi: 2400mẫu cấp +1200mẫu số ô native + catalog/override/hệ NPC nguồn đạt");
