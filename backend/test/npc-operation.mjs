import assert from 'node:assert/strict';
import {issueNpcOperation,checkNpcOperation,commitNpcOperation} from '../src/npc-operation.js';

const secret='isolated-npc-operation-fixture';
const row={id:12,ver:7};
const body={o:0,viec:'nang',u:1000000};
let passed=0;
async function test(name,fn){await fn();passed++;console.log('PASS '+name);}
const quote=()=>issueNpcOperation(row,'kim-hoang',secret);
await test('signed quote binds raw CID, selected state and NPC family',async()=>{
  const op=await quote(),packet={...body,cid:op.cid,npcToken:op.token};
  assert.equal((await checkNpcOperation({},row,'kim-hoang',packet,secret)).replay,false);
  for(const [other,kind,key] of [[{...row,id:13},'kim-hoang',secret],[row,'sat-thu',secret],[row,'kim-hoang','wrong-secret']])await assert.rejects(checkNpcOperation({},other,kind,packet,key));
  assert.equal((await checkNpcOperation({viTri:{z:78,x:222},srv:{hp:10}},{...row,ver:99},'kim-hoang',packet,secret)).replay,false);
  await assert.rejects(checkNpcOperation({bag:[{u:1,k:'hk:5443',n:1}]},row,'kim-hoang',packet,secret));
  await assert.rejects(checkNpcOperation({},row,'kim-hoang',{...packet,npcToken:packet.npcToken+'x'},secret));
});
await test('committed replay returns receipt and current canonical hero',async()=>{
  const op=await quote(),packet={...body,cid:op.cid,npcToken:op.token},hero={gold:99,bag:[]};
  const checked=await checkNpcOperation(hero,row,'kim-hoang',packet,secret);
  commitNpcOperation(hero,row,checked,{ok:true,msg:'done',nv:{bag:['obsolete']}});
  hero.gold=88;const replay=await checkNpcOperation(hero,{...row,ver:99},'kim-hoang',packet,secret);
  assert.equal(replay.replay,true);assert.equal(replay.response.nv.gold,88);assert.deepEqual(replay.response.nv.bag,[]);assert.equal(replay.response.npcAck.replayed,true);
  await assert.rejects(checkNpcOperation(hero,{...row,ver:99},'kim-hoang',{...packet,viec:'phantach'},secret));
});
await test('receipt retirement never reopens an old signed operation',async()=>{
  const hero={},first=await quote(),packet={...body,cid:first.cid,npcToken:first.token};
  for(let i=0;i<10;i++){
    if(i===0){const check=await checkNpcOperation(hero,row,'kim-hoang',packet,secret);commitNpcOperation(hero,row,check,{ok:true});}
    const current={id:row.id,ver:row.ver+i},op=await issueNpcOperation(current,'kim-hoang',secret,hero),request={...body,cid:op.cid,npcToken:op.token};
    const check=await checkNpcOperation(hero,current,'kim-hoang',request,secret);commitNpcOperation(hero,current,check,{ok:true});
  }
  assert.equal(hero.srv.npcOps.entries.length,8);
  await assert.rejects(checkNpcOperation(hero,{...row,ver:100},'kim-hoang',packet,secret));
});
await test('missing identity, malformed receipts and replacement CID fail closed',async()=>{
  await assert.rejects(checkNpcOperation({},row,'kim-hoang',body,secret));
  const op=await quote(),packet={...body,cid:op.cid,npcToken:op.token};
  for(const state of [{v:1,cid:13,entries:[]},{v:1,cid:12,entries:null},{v:9,cid:12,entries:[]}])await assert.rejects(checkNpcOperation({srv:{npcOps:state}},row,'kim-hoang',packet,secret));
});
await test('refinement quote binds counters and lock arrays while sharing existing receipts',async()=>{
  const hero={bag:[],tayLuyen:{tong:2,kv:3}},op=await issueNpcOperation(row,'tay-luyen',secret,hero),request={o:0,cid:row.id,npcToken:op.token,viec:'tay',u:1,khoa:[1,3],ht:10};
  await assert.rejects(checkNpcOperation({...hero,tayLuyen:{tong:3,kv:3}},row,'tay-luyen',request,secret));
  const checked=await checkNpcOperation(hero,row,'tay-luyen',request,secret);commitNpcOperation(hero,row,checked,{ok:true,moi:[['hp',7]],ht:10,phi:5});
  const replay=await checkNpcOperation(hero,row,'tay-luyen',request,secret);assert.equal(replay.replay,true);assert.deepEqual(replay.response.moi,[['hp',7]]);
  const next=await issueNpcOperation(row,'kim-hoang',secret,hero);assert.equal((await checkNpcOperation(hero,row,'kim-hoang',{...body,cid:row.id,npcToken:next.token},secret)).replay,false);
  await assert.rejects(checkNpcOperation(hero,row,'tay-luyen',{...request,khoa:[3,1]},secret));
});
await test('unknown operation families cannot be issued or committed into shared receipt state',async()=>{
  const hero={bag:[]};for(const kind of ['vang:__proto__','constructor','unknown']){await assert.rejects(issueNpcOperation(row,kind,secret,hero));assert.throws(()=>commitNpcOperation(hero,row,{id:crypto.randomUUID(),kind,intent:'{}'},{ok:true}));assert.deepEqual(hero,{bag:[]});}
});
await test('period scope blocks uncommitted old quotes but preserves committed replay',async()=>{const hero={bag:[]},q=await issueNpcOperation(row,'kim-hoang',secret,hero,'2026-11'),request={...body,cid:row.id,npcToken:q.token};await assert.rejects(checkNpcOperation(hero,row,'kim-hoang',request,secret,'2027-11'));const op=await checkNpcOperation(hero,row,'kim-hoang',request,secret,'2026-11');commitNpcOperation(hero,row,op,{ok:true});assert.equal((await checkNpcOperation(hero,row,'kim-hoang',request,secret,'2027-11')).replay,true);await assert.rejects(issueNpcOperation(row,'kim-hoang',secret,hero,123));});
console.log(`${passed} NPC operation checks passed`);
