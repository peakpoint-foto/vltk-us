import assert from "node:assert/strict";
import { QUAI_CHUNG } from "../src/phong/quai-chung.js";
import { docJson, iniPc } from "../../tools/chuan-hoa/lib.mjs";
import { mauQuai } from "../src/mobhp.js";
import { GH } from "../src/gioihan.js";
const profiles = docJson("backend/src/quai-chung-config.json").zones, native = iniPc("settings/maplist.ini").List;
const server = docJson("backend/src/bai-cap.json").bai, client = docJson("assets/data/maplist.json").maps;
let count = 0, sourceMaps = 0, correctedMaps = 0;
for (const [zone, profile] of Object.entries(profiles)) {
  const enabled = Number(native[`${zone}_NpcAutoLevelFlag`]) === 1;
  const expected = enabled ? [Number(native[`${zone}_NpcAutoLevelMin`]), Number(native[`${zone}_NpcAutoLevelMax`])] : [profile.level, profile.level];
  if (enabled) {
    assert.deepEqual(server[zone], expected); assert.deepEqual(client[zone].autoLevel, expected);
    assert.equal(expected[0], expected[1], "các map trong corpus hiện tại có cấp cố định");
    sourceMaps++; if (profile.level !== expected[0]) correctedMaps++;
  }
  for (const [tpl, boss] of [...profile.normal.map(id => [id, 0]), ...(profile.boss ? [[profile.boss, 1]] : [])]) {
    const q = { seq: 0, mobs: new Map(), chu: "LevelTest", bossCredit: profile.bossEvery }, sock = { ten: "LevelTest", zone: +zone };
    const ph = { qc: new Map([[+zone, q]]), socks: new Set(), env: {} };
    QUAI_CHUNG.sinh(ph, +zone, [[tpl, 199, 0, 1, 400, 400, boss, 0]], sock);
    const mob = [...q.mobs.values()][0]; assert.ok(mob);
    assert.equal(mob.lvl, expected[0], `map${zone}/tpl${tpl}: cấp phải theo autoLevel server1`);
    const hp = Math.max(1, Math.min(5e6, mauQuai(tpl, mob.se, expected[0]) * (GH.qc.heSoMau || 10) * (boss ? 6 : 1)));
    assert.equal(mob.hpMax, hp, `map${zone}/tpl${tpl}: máu phải dùng cấp đã sửa`); count++;
  }
}
assert.equal(sourceMaps, 36); assert.equal(correctedMaps, 15);
console.log(`Cấp bãi chung: ${count} spawn/45map,36map đối chiếu trực tiếp INI,15map sửa cấp sai; HP theo cấp nguồn đạt`);
