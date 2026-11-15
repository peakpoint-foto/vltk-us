import assert from "node:assert/strict";
import { docJson, iniPc, pcPath } from "../../tools/chuan-hoa/lib.mjs";
import { GameMap } from "../../src/game/map.js";
const full = docJson("assets/web/map/full/index.json"), meta = full.maps.c80;
assert.ok(meta, "Dương Châu80 phải có trong web"); assert.equal(meta.client.id, 80); assert.equal(meta.name, "Dương Châu");
assert.equal(meta.client.path, iniPc("settings/maplist.ini", "gbk").List[80]);
const zone = full.zones.find(z => z.id === 80); assert.equal(zone.kind, "thành"); assert.equal(zone.map, "c80");
const map = new GameMap("c80", meta, full.jmo.c80, null, {}), extra = docJson("assets/data/npc-them.json"), npcs = extra.maps[80];
const source = docJson("docs/CHUAN-HOA/duong-chau-npc-region.json"); assert.equal(source.length, 79); assert.equal(npcs.length, 10);
assert.equal(npcs.filter(n => n.script === "s1:duong-chau-station").length, 4);
assert.equal(npcs.filter(n => n.tpl === 387 && n.script === "s1:duong-chau-smith").length, 1);
assert.ok(npcs.some(n => n.tpl === 308));
for (const n of npcs) {
  const record = source.find(r => r.tpl === n.tpl && r.script === n.scriptGoc && r.x === n.sourceXY[0] && r.y === n.sourceXY[1]); assert.ok(record); assert.ok(pcPath(n.scriptGoc));
  const x = (n.x - meta.client.region[0] * 512) * 0.75, y = (n.y - meta.client.region[1] * 1024) / 2 * 0.75;
  assert.ok(map.walkable(x, y), `${n.name}: phải đứng trên vùng đi được`);
}
const smith = extra.scripts["s1:duong-chau-smith"].nodes.main;
assert.ok(smith.opts.some(o => o[1] === "soNhapCitySmith"));
assert.ok(!smith.opts.some(o => o[1] === "soNhapBank"), "không gán nhầm nhiệm vụ tiền trang cho thợ rèn");
console.log("Dương Châu80: map thành nguồn,4XaPhu/VLTN/thợrèn trên vùng đi được và đúng vai trò");
