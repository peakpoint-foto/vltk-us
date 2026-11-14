import assert from "node:assert/strict";
import { QUAI_CHUNG } from "../src/phong/quai-chung.js";
import { docJson, iniPc } from "../../tools/chuan-hoa/lib.mjs";
import { mauQuai } from "../src/mobhp.js";
import { GH } from "../src/gioihan.js";
const profiles = docJson("backend/src/quai-chung-config.json").zones, native = iniPc("settings/maplist.ini").List;
const server = docJson("backend/src/bai-cap.json").bai, client = docJson("assets/data/maplist.json").maps;
let count = 0, sourceMaps = 0, correctedMaps = 0;
const oldRandom=Math.random;Math.random=()=>.999999;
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
    const recordLevels=client[zone]?.spawnLevels?.[tpl];
    const dynamic=client[zone]?.nativeSpawns?.dynamic?.[tpl];
    if(dynamic)assert.equal(mob.lvl,dynamic.level);
    else if(recordLevels)assert.ok(recordLevels.some(([lv])=>lv===mob.lvl));
    else assert.equal(mob.lvl, expected[0], `map${zone}/tpl${tpl}: cấp phải theo autoLevel server1`);
    const hp = Math.max(1, Math.min(5e6, mauQuai(tpl, mob.se, mob.lvl) * (GH.qc.heSoMau || 10) * (boss ? 6 : mob.ta ? 2 : 1)));
    assert.equal(mob.hpMax, hp, `map${zone}/tpl${tpl}: máu phải dùng cấp đã sửa`); count++;
  }
}
Math.random=oldRandom;
assert.equal(sourceMaps, 36); assert.equal(correctedMaps, 15);
// Quái đã lưu trước bản sửa cũng phải rời bãi; không phát thưởng cho lần dọn.
const profile = profiles[75], tpl = profile.normal[0], series = 1; // Khoả Lang: Mộc40/Hỏa40/Thổ20, không có Thủy2.
const mob = (u, lvl, se, boss = 0) => ({ u, tpl: boss ? profile.boss : tpl, lvl, se, boss, hp: 200, hpMax: 1000, dmg: new Map([["old", 800]]) });
const good = mob(3, 95, series), q = { seq: 4, bossCredit: 0, mobs: new Map([[1, mob(1, 125, series)], [2, mob(2, 95, (series + 1) % 5)], [3, good], [4, mob(4, 125, series, 1)]]) };
const grants = new Map([["account", { kn: 100, tin: ["earned"] }]]), ph = { qc: new Map([[75, q]]), qcCho: grants, socks: new Set(), env: {} };
QUAI_CHUNG.lay(ph, 75);
assert.deepEqual([...q.mobs.keys()], [3]); assert.equal(q.mobs.get(3), good); assert.equal(good.hp, 200);
assert.equal(q.seq, 5, "tăng version sau dọn quái cũ, không tái dùng mã quái"); assert.equal(q.bossCredit, profile.bossEvery, "hoàn credit thủ lĩnh chưa bị hạ");
assert.equal(ph.qcCho, grants); assert.deepEqual(grants.get("account"), { kn: 100, tin: ["earned"] });
QUAI_CHUNG.lay(ph, 75); assert.equal(q.seq, 5); assert.equal(q.bossCredit, profile.bossEvery, "không hoàn credit lần hai");
console.log(`Cấp bãi chung: ${count} spawn/45map,36map đối chiếu trực tiếp INI,15map sửa cấp sai; HP theo cấp nguồn đạt`);
