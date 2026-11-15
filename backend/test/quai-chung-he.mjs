import assert from "node:assert/strict";
import { QUAI_CHUNG } from "../src/phong/quai-chung.js";
import { docJson, bangPc } from "../../tools/chuan-hoa/lib.mjs";
import {pickNativeSpawn,nativeSpawnAllowed} from '../../src/game/native-spawn.js';
import { QC_ENABLED_ZONES } from '../src/quai-chung-rules.js';
import { validQcSpawn } from '../src/quai-chung-spawn.js';
const walkable=(p)=>{for(let y=50;y<p.bounds.height;y+=50)for(let x=50;x<p.bounds.width;x+=50)if(validQcSpawn(p,x,y))return [x,y];return null;};
const profiles = docJson("backend/src/quai-chung-config.json").zones, rows = bangPc("settings/npcs.txt").rows;
const levels = docJson("backend/src/bai-cap.json").bai;
const native=docJson('backend/src/native-spawns.json').maps;
const originalRandom = Math.random; let count = 0, closed = 0;
try {
  for (const [zone, profile] of Object.entries(profiles)) { const bat = QC_ENABLED_ZONES.includes(+zone), diem = bat ? walkable(profile) : null;
   for (const [tpl, boss] of [...profile.normal.map(id => [id, 0]), ...(profile.boss ? [[profile.boss, 1]] : [])]) {
    const series = Number(rows[tpl].Series), forged = (series + 1) % 5;
    assert.ok(Number.isInteger(series) && series >= 0 && series <= 4);
    Math.random = () => (forged + 0.1) / 5;
    const q = { seq: 0, mobs: new Map(), chu: "SpawnTest", bossCredit: profile.bossEvery }, sock = { ten: "SpawnTest", zone: +zone };
    const ph = { qc: new Map([[+zone, q]]), socks: new Set(), env: {} };
    QUAI_CHUNG.sinh(ph, +zone, [[tpl, 199, forged, 1, diem ? diem[0] : 400, diem ? diem[1] : 400, boss, 0]], sock);
    if(!bat){assert.equal(q.mobs.size, 0, `map${zone}/tpl${tpl}: bãi ngoài policy phải bị từ chối`); closed++; continue;}
    assert.equal(q.mobs.size, 1, `map${zone}/tpl${tpl}: sinh được quái cấu hình hợp lệ`);
    const mob = [...q.mobs.values()][0];
    const expected=pickNativeSpawn(native[zone],tpl,Math.random);
    if(expected){assert.equal(mob.se,expected.series);assert.equal(mob.lvl,expected.level);assert.equal(nativeSpawnAllowed(native[zone],tpl,mob.lvl,mob.se),true);}
    else assert.equal(mob.se, series, `map${zone}/tpl${tpl}: producer chưa có record giữ fallback template`);
    const recordLevels=docJson('backend/src/map-native-levels.json').maps[zone]?.[tpl];
    if(native[zone]?.dynamic?.[tpl])assert.equal(mob.lvl,native[zone].dynamic[tpl].level);
    else if(recordLevels)assert.ok(recordLevels.some(([lv])=>lv===mob.lvl));
    else assert.equal(mob.lvl, levels[zone]?.[0] ?? profile.level, `map${zone}/tpl${tpl}: bỏ cấp199 client khai`); count++;
   }
  }
} finally { Math.random = originalRandom; }
const catalog = docJson("backend/src/npc-series.json");
for (const [id, series] of Object.entries(catalog.values)) assert.equal(series, Number(rows[id].Series));
assert.ok(Object.keys(catalog.values).length >= 2500);
assert.ok(count >= 3 && closed >= 40, `policy: ${count} spawn trong bãi mở, ${closed} bị từ chối`);
console.log(`Bãi chung: ${count} spawn trong policy, ${closed} bị từ chối ngoài policy; cấu hình dùng region/auto khi có nguồn, fallback template cho producer chưa công bố; bỏ hệ/cấp client giả`);
