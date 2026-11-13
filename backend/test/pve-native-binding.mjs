import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import CATALOG from '../src/pve-catalog.json';
const root=new URL('../../',import.meta.url),hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const manifest=JSON.parse(readFileSync(new URL('assets/data/pve-native/manifest.json',root),'utf8'));
assert.equal(manifest.engine.file,'assets/data/pve-native/engine.json');
const engineBytes=readFileSync(new URL(manifest.engine.file,root));assert.equal(hash(engineBytes),manifest.engine.sha256);const engine=JSON.parse(engineBytes);
assert.equal(engine.source.sha256,'0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900');assert.equal(engine.types.KNpc.members.m_SubWorldIndex,'0x1170');assert.equal(engine.types.KNpc.members.m_ReviveFrame,'0x1804');assert.ok(engine.functions['_ZN9KSubWorld8ActivateEv'].instructions.some(row=>row.target==='_ZN4KNpc8ActivateEv'));
let count=0;
for(const[zone,profile]of Object.entries(CATALOG.zones)){
  const ref=profile.nativeSpawns,expected=manifest.zones[zone];assert.ok(ref,`missing server1 spawn binding for zone${zone}`);assert.ok(expected);assert.equal(ref.file,`assets/data/pve-native/${zone}.json`);assert.equal(ref.sha256,expected.sha256);assert.equal(ref.count,expected.count);
  const bytes=readFileSync(new URL(ref.file,root));assert.equal(hash(bytes),ref.sha256);const data=JSON.parse(bytes);assert.equal(data.zone,Number(zone));assert.equal(data.spawns.length,ref.count);assert.equal(new Set(data.spawns.map(r=>r.key)).size,ref.count);
  assert.equal(data.nativePath,data.worldPolicy.path);
  assert.equal(ref.regions,Object.keys(data.regions).length);assert.equal(ref.status,ref.regions?'region-data':'missing-native-regions');
  for(const record of data.spawns){assert.ok(Number.isInteger(record.tpl)&&record.tpl>=0);assert.ok(Number.isInteger(record.native_x)&&Number.isInteger(record.native_y));assert.ok(data.templates[record.tpl]);}
  count++;
}
const case19=manifest.zones['19'];assert.equal(case19.count,828);assert.equal(case19.viewportCount,68);assert.equal(case19.counts['11'],284);assert.equal(case19.counts['12'],544);assert.equal(CATALOG.zones['19'].nativeSpawns.count,828);
assert.equal(manifest.zones['342'].count,748);assert.equal(manifest.zones['342'].regions,748);assert.equal(manifest.zones['342'].viewportCount,53);
console.log(`${count} native source bindings verified; map19 has828 native NPCs and68 in current web crop`);
