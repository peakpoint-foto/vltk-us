import assert from 'node:assert/strict';
import fs from 'node:fs';
import {trainingMapGuide} from '../../src/game/training-guide.js';
import {HuongDan} from '../../src/game/huongdan.js';
import {alignZoneLevels} from '../../src/game/map-levels.js';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const maps=read('assets/web/map/map.json'),list=read('assets/data/maplist.json'),before=structuredClone(maps);
const expected=alignZoneLevels(structuredClone(maps.zones),list).filter(z=>['chính','phụ'].includes(z.kind)&&!z.chiThuyen&&z.m?.length);
const rows=trainingMapGuide(maps.zones,list);
assert.deepEqual(maps,before,'guide never mutates boot maps');
assert.equal(rows.length,expected.length,'every directly accessible training map appears once');
assert.equal(new Set(rows.map(r=>r.mapId)).size,rows.length,'no duplicates from overlapping level bands');
for(const row of rows){const zone=expected.find(z=>z.id===row.mapId);assert.deepEqual([row.lo,row.hi],[zone.lo,zone.hi]);assert.equal(row.ten,zone.n);}
assert.deepEqual(rows.find(r=>r.mapId===140)&&[rows.find(r=>r.mapId===140).lo,rows.find(r=>r.mapId===140).hi],[15,15]);
assert.deepEqual(rows.find(r=>r.mapId===205)&&[rows.find(r=>r.mapId===205).lo,rows.find(r=>r.mapId===205).hi],[85,85]);
assert.deepEqual(read('assets/data/map-luyen-cap.json').ds,rows,'published guide must match runtime/source levels');
const fake=Object.create(HuongDan.prototype);fake.api={P:{maps,maplist:list}};fake.w={visible:false};
const oldFetch=globalThis.fetch;globalThis.fetch=()=>{throw Error('must use loaded map authority, not stale file');};
try{assert.deepEqual(await fake.taiMap(),rows);}finally{globalThis.fetch=oldFetch;}
let html='';fake.ML=rows;fake._veMap({set innerHTML(v){html=v;}});
assert.ok(html.includes('cấp 15–15'));
const fresh=Object.create(HuongDan.prototype);fresh.api=fake.api;let initial='';fresh._veMap({set innerHTML(v){initial=v;}});assert.ok(initial.includes('cấp 15–15'),'first render cannot be overwritten by loading state');assert.ok(fresh._dtMap().includes('cấp 15–15'));assert.equal((html.match(/data-mapden="140"/g)||[]).length,1);
assert.deepEqual(trainingMapGuide([{id:1,n:'town',kind:'thành',m:[1]},{id:2,n:'boat',kind:'phụ',m:[1],chiThuyen:true},{id:3,n:'empty',kind:'chính',m:[]}],list),[]);
console.log('Training guide covers '+rows.length+' maps once with source levels and live loaded authority');
