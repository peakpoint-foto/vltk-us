import assert from "node:assert/strict";
import fs from "node:fs";
import { Lua } from "../../tools/chuan-hoa/lua.mjs";
import { docPc, iniPc } from "../../tools/chuan-hoa/lib.mjs";
import { taoThuongSoNhap } from "../src/so-nhap-trang-bi.js";
import { thongTinSuaAo } from "../src/so-nhap-sua-ao.js";
const L = new Lua();
for (const name of ["Include", "IncludeLib"]) L.G.set(name, { js: () => {} });
L.run(docPc("script/item/repairitem.lua"));
const cfg = iniPc("settings/item/abraderate.ini").Repair;
const refs = fs.readFileSync(new URL("../../docs/CHUAN-HOA/starter-armor-native.txt", import.meta.url), "utf8").split(/\r?\n/).filter((l) => l.startsWith("ARMORMETA "));
assert.equal(refs.length, 320); let cases = 0;
for (const line of refs) {
  const [sex, series, seed, price, sum, orgMax, max] = line.slice(10).split(" ").map(Number);
  const it = taoThuongSoNhap(sex ? "armor:91" : "armor:1", series, 255, [7], seed);
  for (let cur = 0; cur < max; cur++) {
    it.ben = cur;
    const expected = Math.trunc(L.call("get_repair_price", [1, 0, 0, 2, sex ? 9 : 0, orgMax, max, cur, price, +cfg.ItemPriceScale, +cfg.MagicPriceScale, sum]));
    assert.deepEqual(thongTinSuaAo(it), { price: expected, max, current: cur }); cases++;
  }
  it.ben = max; assert.equal(thongTinSuaAo(it), null);
}
const sample = taoThuongSoNhap("armor:1", 0, 255, [7], 3); sample.ben = 14;
assert.equal(thongTinSuaAo(sample).price, 4);
for (const bad of [{ ...sample, ben: -1 }, { ...sample, ben: 0.5 }, { ...sample, ben: undefined }, { ...sample, pcReward: undefined }, { ...sample, k: "armor:2" }, { ...sample, pcReward: { ...sample.pcReward, levels: [1] } }]) assert.equal(thongTinSuaAo(bad), null);
console.log(`Sửa áo: ${cases} giá khớp Lua native, metadata320mẫu ELF, từ chối món/độ bền không hợp lệ`);
