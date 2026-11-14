import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import CATALOG from '../src/pve-catalog.json';
import {nativePveHp} from '../src/pve-hp.js';
const root=new URL('../../',import.meta.url),hash=b=>createHash('sha256').update(b).digest('hex');
const evidence=JSON.parse(readFileSync(new URL('docs/AUDIT-ECONOMY-20261113/native-hp-evidence.json',root))),supplementBytes=readFileSync(new URL('backend/src/pve-native-hp.json',root)),supplement=JSON.parse(supplementBytes);
assert.equal(supplement.evidenceSha256,hash(readFileSync(new URL('docs/AUDIT-ECONOMY-20261113/native-hp-evidence.json',root))));
assert.equal(CATALOG.sources.find(s=>s.path==='backend/src/pve-native-hp.json').sha256,hash(supplementBytes));
const legacyHash=CATALOG.sources.find(s=>s.path==='backend/src/mob-hp.json').sha256;
assert.equal(CATALOG.hpSource,hash(JSON.stringify([legacyHash,hash(supplementBytes)])));
let checked=0;
for(const [tpl,profile] of Object.entries(evidence.templates))for(let series=0;series<5;series++)for(let level=1;level<=200;level++){
  assert.equal(nativePveHp(Number(tpl),series,level),profile.hp[level-1]);checked++;
}
for(const args of [[999999,0,10],[44,5,85],[44,-1,85],[44,0,0],[44,0,201],[44,0,1.5],['44',0,85],[44,NaN,85]])assert.equal(nativePveHp(...args),null);
assert.equal(nativePveHp(544,0,101),100); // Native engine converts zero Life to100.
console.log(`${checked} supplemental native HP values, invalid inputs and source hashes verified`);
