import assert from "node:assert/strict";
import { World } from "../../src/game/world.js";
import { docJson, bangPc } from "../../tools/chuan-hoa/lib.mjs";
const mons = docJson("assets/data/monsters.json"), stats = docJson("assets/data/mobstats.json");
const npcs = bangPc("settings/npcs.txt").rows, sourceSeries = docJson("backend/src/drop-cap-do.json").npcSeries;
const make = () => Object.assign(Object.create(World.prototype), {
  zone: { id: 179, m: [5], lo: 20, hi: 30 }, mobs: [], nextId: 1,
  P: { mons: mons.mons, mobstats: stats, reach: mons.reach, maplist: { maps: { 179: { autoLevel: [25, 25] } } }, npc: { ensure() {}, duration: () => 0.5 } },
  // Fixture không có nativeSpawns: kiểm fallback template cho producer chưa công bố.
  mapSeries: () => 4,
});
let count = 0;
for (const [id, series] of Object.entries(sourceSeries)) {
  assert.equal(series, Number(npcs[id].Series));
  assert.equal(stats.mobs[id].series, series, `${id}: kho chỉ số phải khớp nguồn`);
  for (const ta of [false, true]) {
    const w = make(), mob = w.spawnMob(false, 0, { id: Number(id), at: [400, 400], ta });
    assert.equal(mob.series, series, `${id}: hệ template phải giữ nguyên khi sinh quái`);
    assert.equal(mob.lvl, 25, `${id}: cấp thường lấy autoLevel map179`); count++;
  }
}
const w = make();
assert.equal(w.spawnMob(false, 0, { id: 5, at: [400, 400], series: 2, lvl: 30 }).series, 2, "giữ override hệ của encounter/server");
assert.equal(w.mobs[0].lvl, 30, "cấp riêng NPC nhiệm vụ không bị ép xuống autoLevel25 của bãi");
// Template -1 vẫn đi theo bộ sinh hệ bản đồ.
const random = make(); random.P = { ...random.P, mobstats: { ...stats, mobs: { ...stats.mobs, 5: { ...stats.mobs[5], series: -1 } } } };
assert.equal(random.spawnMob(false, 0, { id: 5, at: [400, 400] }).series, 4);
console.log(`Sinh quái fallback: ${count} trường hợp không có nativeSpawns giữ template; autoLevel/override/random đạt`);
