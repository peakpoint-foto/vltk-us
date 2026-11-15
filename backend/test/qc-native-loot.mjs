import assert from 'node:assert/strict';
import SOURCE from '../src/drops-source.json';
import LEVELS from '../src/drop-cap-do.json';
import {chonMonNguon} from '../src/drop-cap-do.js';
import {roiTrangBiNguon} from '../src/trangbi.js';
import {makeQcLoot,readQcLoot,validQcLootMetadata,canQueueQcLoot,newQcLootGrant,QC_LOOT} from '../src/qc-loot.js';
const table=SOURCE.tables[SOURCE.maps[145][3].file],row=table.rows.find(r=>r[0]===0&&chonMonNguon(145,3,32,r,false,()=>0));assert.ok(row);
const item=roiTrangBiNguon(145,3,32,row,false,0,{series:1,random:()=>0});assert.equal(item.s,1,'inherit actual Wood victim, not Fire template');
const index=table.rows.indexOf(row),spec=LEVELS.tables[SOURCE.maps[145][3].file][index],old=spec.series;
try{spec.series=4;assert.equal(roiTrangBiNguon(145,3,32,row,false,0,{series:1,random:()=>0}).s,4,'fixed source series overrides victim');}finally{spec.series=old;}
assert.throws(()=>roiTrangBiNguon(145,3,32,row,false,0,{series:9,random:()=>0}));
const victim={tpl:3,lvl:32,se:1,x:400,y:500};let selected;
for(let i=0;i<20000;i++){const seed=Math.imul(i,2654435761)>>>0,m=makeQcLoot(victim,145,10,seed);if(readQcLoot(m).items.some(it=>it.pcNative)){selected=m;break;}}
assert.ok(selected,'a real source weighted row yields native equipment');assert.ok(validQcLootMetadata(selected));
assert.deepEqual(makeQcLoot(victim,145,10,selected.seed),selected,'deterministic materialization');
for(const it of readQcLoot(selected).items.filter(it=>it.pcNative))assert.equal(it.s,1);
assert.equal(makeQcLoot(victim,99999,0,0),null,'unsupported producer is not a fabricated drop table');
assert.equal(validQcLootMetadata({...selected,se:9}),false);
assert.equal(validQcLootMetadata({...selected,loot:'invalid'}),false);
assert.equal(validQcLootMetadata({...selected,loot:JSON.stringify({items:Array(25).fill({k:'ms:1',n:1}),money:0,luck:0})}),false);
const owner={uid:1,o:0,characterId:5},grant=newQcLootGrant('account',owner,145,selected);
assert.equal(grant.kind,'qcLoot');assert.equal(grant.kn,0);assert.deepEqual(readQcLoot(grant.metadata),readQcLoot(selected));
assert.ok(new TextEncoder().encode(JSON.stringify({v:1,type:'drop',value:grant})).byteLength<QC_LOOT.recordBytes);
assert.throws(()=>newQcLootGrant('account',{...owner,characterId:0},145,selected));
const ph={qcDrops:new Map()};assert.ok(canQueueQcLoot(ph));for(let i=0;i<QC_LOOT.pending;i++)ph.qcDrops.set(''+i,grant);assert.equal(canQueueQcLoot(ph),false,'per-death outbox bounded before drawing loot');
console.log('QC source equipment inherits victim series; fixed override, seeded materialization and bounded per-death records checked');
