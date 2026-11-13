// Build trusted spawn profiles from checked-in map configuration, never requests.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const source = readFileSync(new URL('../assets/web/map/map.json', import.meta.url));
const base = JSON.parse(source);
const fullSource = readFileSync(new URL('../assets/web/map/full/index.json', import.meta.url));
// Same image override order as the client's mergeFullMaps.
const images = { ...base.maps, ...JSON.parse(fullSource).maps };
const zones = {};
for (const zone of base.zones) {
  if (!Number.isInteger(zone.id) || !Array.isArray(zone.m) || !zone.m.length) continue;
  const image = images[zone.map];
  if (!Number.isSafeInteger(image?.w) || image.w <= 0 || !Number.isSafeInteger(image?.h) || image.h <= 0) {
    throw new Error(`Missing trusted image bounds for zone ${zone.id}`);
  }
  zones[zone.id] = { bounds: { width: image.w, height: image.h }, level: Math.floor((zone.lo + zone.hi) / 2),
    normal: zone.m, boss: zone.boss ?? null, bossEvery: 250 };
}
writeFileSync(new URL('../backend/src/quai-chung-config.json', import.meta.url), JSON.stringify({
  source: 'assets/web/map/map.json', sha256: createHash('sha256').update(source).digest('hex'),
  fullSource: 'assets/web/map/full/index.json', fullSha256: createHash('sha256').update(fullSource).digest('hex'), zones,
}, null, 2) + '\n');
console.log('Generated', Object.keys(zones).length, 'trusted shared-monster profiles');
