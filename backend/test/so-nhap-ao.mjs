import assert from "node:assert/strict";
import fs from "node:fs";
import { taoThuongSoNhap } from "../src/so-nhap-trang-bi.js";
const raw = fs.readFileSync(new URL("../../docs/CHUAN-HOA/starter-armor-native.txt", import.meta.url), "utf8");
const refs = raw.split(/\r?\n/).filter((l) => l.startsWith("ARMOR "));
assert.equal(refs.length, 320);
for (const line of refs) {
  const [sex, series, seed, ok, a, v1, v2, v3, detail, part, level] = line.slice(6).split(" ").map(Number);
  assert.equal(ok, 1);
  const got = taoThuongSoNhap(sex ? "armor:91" : "armor:1", series, 255, [7], seed);
  assert.deepEqual(got.pcReward.magic, a ? [[a, v1, v2, v3]] : [], line);
  assert.deepEqual([detail, part, level], [2, sex ? 9 : 0, 1]);
  assert.equal(got.d.length, got.pcReward.magic.length);
}
assert.throws(() => taoThuongSoNhap("armor:1", 0, 60, [7], 1));
assert.throws(() => taoThuongSoNhap("armor:1", 0, 255, [7, 7], 1));
assert.throws(() => taoThuongSoNhap("amulet:1", 0, 255, [7], 1));
console.log("OK  320 áo thưởng khớp Gen_Equipment native server1");
