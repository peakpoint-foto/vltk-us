import assert from "node:assert/strict";
import { docJson, iniPc, pcPath } from "../../tools/chuan-hoa/lib.mjs";
import { GameMap } from "../../src/game/map.js";
const full = docJson("assets/web/map/full/index.json"), meta = full.maps.c162;
assert.ok(meta, "Đại Lý162 phải có bản đồ sử dụng được trong web");
assert.equal(meta.client.id, 162); assert.equal(meta.name, "Đại Lý");
assert.equal(meta.client.path, iniPc("settings/maplist.ini", "gbk").List[162]);
const zone = full.zones.find(z => z.id === 162); assert.equal(zone.kind, "thành"); assert.equal(zone.map, "c162");
const grid = full.jmo.c162, map = new GameMap("c162", meta, grid, null, {});
assert.ok(map.cells.length > 0); assert.equal(grid.w, meta.w); assert.equal(grid.h, meta.h);
const npcs = docJson("assets/data/npc-them.json").maps[162];
const region = docJson("docs/CHUAN-HOA/dai-ly-npc-region.json"), lua = docJson("docs/CHUAN-HOA/dai-ly-npc-lua.json");
assert.equal(region.length, 75); assert.equal(npcs.length, 6);
assert.ok(npcs.some(n => n.tpl === 646 && n.name === "Mạc Sầu"), "NPC nhiệm vụ phải đúng mẫu nguồn");
for (const n of npcs) {
  const x = (n.x - meta.client.region[0] * 512) * 0.75;
  const y = ((n.y - meta.client.region[1] * 1024) / 2) * 0.75;
  assert.ok(map.walkable(x, y), `NPC ${n.name} cần đứng trên vùng đi được`);
  assert.ok(n.scriptGoc); assert.ok(n.sourceXY);
  assert.ok(pcPath(n.scriptGoc));
  const record = n.nguon === "pc-lua" ? lua.find(r => r.tpl === n.tpl) : region.find(r => r.tpl === n.tpl && r.script === n.scriptGoc && r.x === n.sourceXY[0] && r.y === n.sourceXY[1]);
  assert.ok(record, `${n.name}: phải có bản ghi nguồn`);
  if (n.nguon === "pc-lua") assert.deepEqual(n.sourceXY, [record.x * 32, record.y * 32]);
}
console.log(`Đại Lý162: map/lưới/thành đúng nguồn,${npcs.length}NPC đi tới được và có script gốc`);
