import assert from "node:assert/strict";
import fs from "node:fs";
import DATA from "../src/trang-bi-native.json";
import { sourceEquipment } from "../../tools/chuan-hoa/trang-bi-native.mjs";
import { taoTrangBiNative } from "../src/trang-bi-native.js";
const source = sourceEquipment();
assert.deepEqual(DATA.items, source.items); assert.deepEqual(DATA.rows, source.rows); assert.deepEqual(DATA.limits, source.limits);
const keys = Object.keys(DATA.items);
const refs = fs.readFileSync(new URL("../../docs/CHUAN-HOA/equipment-native-output.txt", import.meta.url), "utf8").split(/\r?\n/).filter((l) => l.startsWith("EQUIP "));
assert.equal(refs.length, 7920);
for (const line of refs) {
  const [index, profile, seed, series, ok, ...magic] = line.slice(6).split(" ").map(Number);
  const key = keys[index], def = DATA.items[key], levels = Array(profile + 4).fill(def.level);
  const got = taoTrangBiNative(key, series, [0, 10, 50][profile], levels, seed);
  if (!ok) { assert.equal(got, null, line); continue; }
  assert.ok(got, line);
  const expected = Array.from({ length: 6 }, (_, i) => magic.slice(i * 4, i * 4 + 4)).filter((a) => a[0] !== 0);
  assert.deepEqual(got.pcNative.magic, expected, line);
  assert.equal(got.s, series);
  assert.ok(got.d.every(([k]) => k !== "native139"), "thuộc tính cấm không được xuất");
}
assert.throws(() => taoTrangBiNative("armor:1", 5, 0, [1], 1));
assert.throws(() => taoTrangBiNative("armor:1", 0, -1, [1], 1));
console.log("Trang bị native: 7920mẫu/660món/10loại/3mức luck khớp ELF");
