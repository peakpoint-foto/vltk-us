import assert from "node:assert/strict";
import fs from "node:fs";
import { taoThuongSoNhap, itemRandom } from "../src/so-nhap-trang-bi.js";

// Kết quả từ Gen_Equipment của chính ELF server1, chạy trong tiến trình thử
// riêng dừng ở main. Không lấy kết quả từ bộ sinh JavaScript làm expected.
const raw = fs.readFileSync(new URL("../../docs/CHUAN-HOA/starter-equipment-native.txt", import.meta.url), "utf8");
const refs = raw.split(/\r?\n/).filter((l) => l.startsWith("REF "));
assert.equal(refs.length, 240);
for (const line of refs) {
  const [type, series, seed, ok, ...values] = line.slice(4).split(" ").map(Number);
  assert.equal(ok, 1);
  const key = ["meleeweapon:1", "amulet:1", "amulet:11"][type];
  const got = taoThuongSoNhap(key, series, type === 0 ? 50 : 60, type === 0 ? [1, 2] : [2, 2], seed);
  assert.deepEqual(got.pcReward.magic, [values.slice(0, 4), values.slice(4, 8)].filter((v) => v[0] !== 0), line);
  assert.deepEqual(values.slice(8), [type === 0 ? 0 : 4, type === 2 ? 1 : 0, 1], "đúng Detail/Particular/Level của món");
  assert.equal(got.d.length, got.pcReward.magic.length);
}
assert.deepEqual(taoThuongSoNhap("meleeweapon:1", 3, 50, [1, 2], 3).d, [["manamax_v", 6]]);
const r = itemRandom(3), r2 = itemRandom(3);
assert.equal(r(0), 0);
for (const bound of [1, 100, 1000000, 0xffffffff]) assert.equal(r(bound), r2(bound));
assert.throws(() => taoThuongSoNhap("amulet:1", 5, 60, [2, 2], 1));
assert.throws(() => taoThuongSoNhap("amulet:1", 0, 60, [3, 2], 1));
assert.throws(() => taoThuongSoNhap("amulet:1", 0, 60, [2, 2], NaN));
console.log("OK  240 mẫu trang bị thưởng khớp Gen_Equipment native server1");
