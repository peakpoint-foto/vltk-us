import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { alignZoneLevels } from "../../src/game/map-levels.js";
import { docJson, iniPc } from "../../tools/chuan-hoa/lib.mjs";
const maps = docJson("assets/web/map/map.json"), native = iniPc("settings/maplist.ini").List, list = docJson("assets/data/maplist.json");
const before = structuredClone(maps.zones), otherFields = z => { const { lo, hi, ...rest } = z; return rest; };
alignZoneLevels(maps.zones, list);
let count = 0;
for (const zone of maps.zones) {
  assert.deepEqual(otherFields(zone), otherFields(before.find(z => z.id === zone.id)));
  if (["chính", "phụ"].includes(zone.kind) && +native[`${zone.id}_NpcAutoLevelFlag`] === 1) {
    assert.equal(zone.lo, +native[`${zone.id}_NpcAutoLevelMin`]); assert.equal(zone.hi, +native[`${zone.id}_NpcAutoLevelMax`]); count++;
  } else if (["chính", "phụ"].includes(zone.kind) && list.maps[zone.id]?.sourceLevelRange) {
    assert.deepEqual([zone.lo,zone.hi],list.maps[zone.id].sourceLevelRange);
  } else assert.deepEqual(zone, before.find(z => z.id === zone.id));
}
assert.equal(count, 36);
const main = fs.readFileSync(new URL("../../src/game/main.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
assert.ok(main.includes("alignZoneLevels(maps.zones, maplist)"), "boot phải đồng bộ cấp trước khi mở menu/vào map");
const start = main.indexOf("function xaPhuFn("), fn = main.slice(start, main.indexOf("\n}\n", start) + 3);
const hero = { lvl: 100 }, context = vm.createContext({ P: { maps }, FARM_KINDS: new Set(["chính", "phụ"]), hero, Net: { server: false }, luat: () => ({ thieuCap: 0 }), xeChon: z => z.id });
const gates = main.split("\n").filter(line => line.startsWith("const capVao =") || line.startsWith("const moBai ="));
vm.runInContext(gates.join("\n") + "\n" + fn, context);
const target = maps.zones.find(z => z.id === 205);
const menu = vm.runInContext('xaPhuFn("WayPointFun")', context);
assert.equal(menu.opts.find(o => o[1] === 205)?.[0], `${target.n} (cấp 85–85)`);
const grouped = vm.runInContext('xaPhuFn("KhuLuyenCong:85")', context); assert.ok(grouped.opts.some(o => o[1] === 205));
hero.lvl = 10; const low = vm.runInContext('xaPhuFn("WayPointFun")', context); assert.ok(!low.opts.some(o => o[1] === 140), "Dược Vương Cốc cấp15 không mở sớm ở cấp10");
const invalid = [{ id: 1, kind: "chính", lo: 10, hi: 20 }]; alignZoneLevels(invalid, { maps: { 1: { autoLevel: [0, 200] } } }); assert.equal(invalid[0].lo, 10);
console.log("Cấp bản đồ UI:36map khớp INI; menu Xa phu/nhóm cấp/gate dùng cấp nguồn, giữ hình học và thành/thôn đạt");
