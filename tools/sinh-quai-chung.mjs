// Build trusted spawn profiles from checked-in map configuration, never requests.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { GameMap } from '../src/game/map.js';
import { docFull } from './chuan-hoa/lib.mjs';
const source = readFileSync(new URL('../assets/web/map/map.json', import.meta.url));
const base = JSON.parse(source);
const fullSource = readFileSync(new URL('../assets/web/map/full/index.json', import.meta.url));
// Same image override order as the client's mergeFullMaps.
const full = docFull();
const images = { ...base.maps, ...full.maps };
const obstacles = { ...base.jmo, ...full.jmo };
const walkableSource = readFileSync(new URL('../src/game/map.js', import.meta.url));
const compiled = new Map();
const zones = {};
for (const zone of base.zones) {
  if (!Number.isInteger(zone.id) || !Array.isArray(zone.m) || !zone.m.length) continue;
  const image = images[zone.map];
  if (!Number.isSafeInteger(image?.w) || image.w <= 0 || !Number.isSafeInteger(image?.h) || image.h <= 0) {
    throw new Error(`Missing trusted image bounds for zone ${zone.id}`);
  }
  if (!compiled.has(zone.map)) {
    const map = new GameMap(zone.map, image, obstacles[image.jmo], null, base);
    if (!map.grid || ![map.gw,map.gh,map.cw,map.ch].every(n=>Number.isSafeInteger(n)&&n>0)) {
      throw new Error(`Missing trusted walkable grid for zone ${zone.id}`);
    }
    const bits = Buffer.alloc(Math.ceil(map.grid.length / 8));
    for (let i=0; i<map.grid.length; i++) if (map.grid[i]) bits[i>>3] |= 1 << (i&7);
    compiled.set(zone.map,{gw:map.gw,gh:map.gh,cw:map.cw,ch:map.ch,bits:bits.toString('base64')});
  }
  zones[zone.id] = { bounds: { width: image.w, height: image.h }, walkable: compiled.get(zone.map), level: Math.floor((zone.lo + zone.hi) / 2),
    normal: zone.m, boss: zone.boss ?? null, bossEvery: 250 };
}
writeFileSync(new URL('../backend/src/quai-chung-config.json', import.meta.url), JSON.stringify({
  source: 'assets/web/map/map.json', sha256: createHash('sha256').update(source).digest('hex'),
  fullSource: 'assets/web/map/full/index.json', fullSha256: createHash('sha256').update(fullSource).digest('hex'), zones,
  walkableSource: 'src/game/map.js', walkableSha256: createHash('sha256').update(walkableSource).digest('hex'),
}, null, 2) + '\n');
console.log('Generated', Object.keys(zones).length, 'trusted shared-monster profiles');
