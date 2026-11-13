import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import CATALOG from '../src/pve-catalog.json';
const root=new URL('../../',import.meta.url),hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const manifest=JSON.parse(readFileSync(new URL('assets/data/pve-native/manifest.json',root),'utf8'));
let count=0;
for(const[zone,profile]of Object.entries(CATALOG.zones)){
  const ref=profile.nativeSpawns,expected=manifest.zones[zone];assert.ok(ref,`missing server1 spawn binding for zone${zone}`);assert.ok(expected);assert.equal(ref.file,`assets/data/pve-native/${zone}.json`);assert.equal(ref.sha256,expected.sha256);assert.equal(ref.count,expected.count);
  const bytes=readFileSync(new URL(ref.file,root));assert.equal(hash(bytes),ref.sha256);const data=JSON.parse(bytes);assert.equal(data.zone,Number(zone));assert.equal(data.spawns.length,ref.count);assert.equal(new Set(data.spawns.map(r=>r.key)).size,ref.count);
  for(const record of data.spawns){assert.ok(Number.isInteger(record.tpl)&&record.tpl>=0);assert.ok(Number.isInteger(record.native_x)&&Number.isInteger(record.native_y));assert.ok(data.templates[record.tpl]);}
  count++;
}
const case19=manifest.zones['19'];assert.equal(case19.count,828);assert.equal(case19.viewportCount,68);assert.equal(case19.counts['11'],284);assert.equal(case19.counts['12'],544);assert.equal(CATALOG.zones['19'].nativeSpawns.count,828);
console.log(`${count} native source bindings verified; map19 has828 native NPCs and68 in current web crop`);
