import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {npcTayLuyen,capDo} from '../src/api/npctayluyen.js';
import {dat} from '../src/luoi.js';
import GOC from '../src/do-goc-base.json';
import V from '../src/do-vang.json';
import {issueNpcOperation} from '../src/npc-operation.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'refine-fixture','fixture','fixture')");
const itemKey=Object.keys(GOC.items).find(key=>key.startsWith('meleeweapon:')&&capDo(key)===1);
assert.ok(itemKey);
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1').get().data);
function seed(hero){DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));return hero;}
function initial(){
  const hero={name:'Original',lvl:100,exp:0,gold:1000,xu:100000,bag:[],equip:{},skills:{},attr:{},viTri:{z:78,x:100,y:100}};
  const items=[{u:1000000,k:itemKey,n:1,d:[['lifemax_v',7],['manamax_v',9]]},{u:1000001,k:'ms:9119',n:4},...V.tayLuyen.da.map((stone,index)=>({u:1000010+index,k:stone.k[0],n:4}))];
  for(const item of items)assert.ok(dat(hero.bag,item));
  return seed(hero);
}
const env={DB,SESSION_KEY:'isolated-refine-operation-fixture'};
const packet=async body=>{
  const row=DB.raw.prepare('SELECT id,ver FROM characters WHERE user_id=1 AND slot=0').get();
  const operation=await issueNpcOperation(row,'tay-luyen',env.SESSION_KEY,read());
  return {o:0,viec:'tay',u:1000000,ht:10,...body,cid:operation.cid,npcToken:operation.token};
};
const call=async body=>{
  const outgoing=body.npcToken?{o:0,viec:'tay',u:1000000,ht:10,...body}:await packet(body);
  return chayCoThu({env,nd:{id:1,ten:'refine-fixture'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify(outgoing)})},npcTayLuyen);
};
let passed=0,failed=0;
async function test(name,fn){try{initial();await fn();passed++;console.log('PASS '+name);}catch(error){failed++;console.log('FAIL '+name+': '+error.message);}}
await test('normal refinement consumes one crystal and exact native coin cost',async()=>{
  const before=read(),response=await call({});assert.equal(response.status,200,await response.text());const after=read();assert.equal(after.bag.find(b=>b.k==='ms:9119').n,3);assert.equal(after.xu,before.xu-V.tayLuyen.chiPhi['0']);assert.equal(after.tayLuyen.tong,1);
});
for(const retry of [false,true])await test('refinement cannot overwrite replacement CID '+(retry?'through retry':'at matching version'),async()=>{
  const before=read();DB.raw.exec('UPDATE characters SET ver=0');const prepare=DB.prepare;let replaced=false,replacement;
  DB.prepare=query=>{const st=prepare(query);return {...st,bind:(...args)=>{const bound=st.bind(...args);return {...bound,first:async(...columns)=>{const row=await bound.first(...columns);if(!replaced&&/^SELECT (?:id, )?data(?:, ver)? FROM characters WHERE user_id = \? AND slot = \?$/.test(query)){replaced=true;replacement=seed({...before,name:'Replacement',gold:777});DB.raw.prepare('UPDATE characters SET ver=?').run(retry?1:0);}return row;}};}};};
  try{assert.equal((await call({})).status,409);assert.ok(replaced);assert.deepEqual(read(),replacement);}finally{DB.prepare=prepare;}
});
for(const body of [{o:.5},{o:4294967296},{u:1000000.5},{u:4295967296},{ht:10.5},{ht:4294967306},{khoa:[1.5]},{khoa:[4294967297]}])await test('invalid numeric input preserves assets '+JSON.stringify(body),async()=>{
  const before=read(),response=await call(body);assert.ok([400,409].includes(response.status),await response.text());assert.deepEqual(read(),before);
});
await test('changed selected item at the same UID is preserved after CAS retry',async()=>{
  const prepare=DB.prepare;let changed=false,current;
  DB.prepare=query=>{const st=prepare(query);return {...st,bind:(...args)=>{const bound=st.bind(...args);return {...bound,first:async(...columns)=>{const row=await bound.first(...columns);if(!changed&&query==='SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?'){changed=true;current=read();current.bag[0].d=[['lifemax_v',123],['manamax_v',456]];DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(current));}return row;}};}};};
  try{assert.equal((await call({})).status,409);assert.ok(changed);assert.deepEqual(read(),current);}finally{DB.prepare=prepare;}
});
await test('unrelated coin update during retry preserves the concurrent update',async()=>{
  const prepare=DB.prepare;let changed=false;
  DB.prepare=query=>{const st=prepare(query);return {...st,bind:(...args)=>{const bound=st.bind(...args);return {...bound,first:async(...columns)=>{const row=await bound.first(...columns);if(!changed&&query==='SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?'){changed=true;const current=read();current.gold=777;DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(current));}return row;}};}};};
  try{assert.equal((await call({})).status,200);assert.ok(changed);assert.equal(read().gold,777);assert.equal(read().bag.find(b=>b.k==='ms:9119').n,3);}finally{DB.prepare=prepare;}
});
await test('changed refine pricing or fortune state cannot be silently used by a retry',async()=>{
  const prepare=DB.prepare;let changed=false,current;
  DB.prepare=query=>{const st=prepare(query);return {...st,bind:(...args)=>{const bound=st.bind(...args);return {...bound,first:async(...columns)=>{const row=await bound.first(...columns);if(!changed&&query==='SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?'){changed=true;current=read();current.tayLuyen={tong:100,kv:100};DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(current));}return row;}};}};};
  try{assert.equal((await call({})).status,409);assert.ok(changed);assert.deepEqual(read(),current);}finally{DB.prepare=prepare;}
});
await test('safe UID above32bits selects the exact owned item',async()=>{
  const current=read();current.bag[0].u=4294967296+123;DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(current));assert.equal((await call({u:current.bag[0].u})).status,200);assert.equal(read().bag[0].u,current.bag[0].u);
});
await test('automatic crystal selection cannot consume a higher level after CAS conflict',async()=>{
  const start=read();assert.ok(dat(start.bag,{u:2000000,k:'ms:9110',n:1}));DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(start));
  const prepare=DB.prepare;let changed=false,current;
  DB.prepare=query=>{const st=prepare(query);return {...st,bind:(...args)=>{const bound=st.bind(...args);return {...bound,first:async(...columns)=>{const row=await bound.first(...columns);if(!changed&&query==='SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?'){changed=true;current=read();current.bag=current.bag.filter(item=>item.k!=='ms:9110');DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(current));}return row;}};}};};
  try{assert.equal((await call({ht:undefined})).status,409);assert.ok(changed);assert.deepEqual(read(),current);}finally{DB.prepare=prepare;}
});
await test('save failure preserves item rolls, crystals, coins and counters',async()=>{
  const before=read(),prepare=DB.prepare,batch=DB.batch;
  DB.batch=async()=>{throw Error('fixture save failed');};DB.prepare=query=>{const st=prepare(query);if(!query.startsWith('UPDATE characters SET data'))return st;return {...st,bind:(...args)=>({...st.bind(...args),run:async()=>{throw Error('fixture save failed');}})};};
  try{await assert.rejects(call({}),/fixture save failed/);assert.deepEqual(read(),before);}finally{DB.prepare=prepare;DB.batch=batch;}
});
await test('lost refinement ACK cannot consume crystals or coins a second time',async()=>{
  const selected=await packet({khoa:[]}),first=await call(selected);assert.equal(first.status,200);const committed=read();
  const replay=await call(selected);assert.equal(replay.status,200);const reply=await replay.json();assert.equal(reply.npcAck?.replayed,true);assert.deepEqual(read(),committed);assert.deepEqual(reply.nv,committed);
});
await test('one issued menu cannot authorize different lock or crystal choices after commit',async()=>{
  const selected=await packet({khoa:[]});assert.equal((await call(selected)).status,200);const committed=read();assert.equal((await call({...selected,khoa:[1]})).status,409);assert.deepEqual(read(),committed);
});
await test('forged CID or token cannot change item attributes or materials',async()=>{
  const selected=await packet({khoa:[]}),before=read();for(const forged of [{...selected,cid:selected.cid+1},{...selected,npcToken:selected.npcToken+'x'}]){assert.equal((await call(forged)).status,409);assert.deepEqual(read(),before);}
});
await test('failed save keeps the same issued operation retryable',async()=>{
  const selected=await packet({khoa:[]}),before=read(),batch=DB.batch;
  DB.batch=async()=>{throw Error('fixture operation save failed');};
  try{await assert.rejects(call(selected),/fixture operation save failed/);assert.deepEqual(read(),before);}finally{DB.batch=batch;}
  assert.equal((await call(selected)).status,200);assert.equal(read().bag.find(b=>b.k==='ms:9119').n,3);
});
await test('CAS retry keeps the first random refinement outcome after an unrelated update',async()=>{
  const batch=DB.batch,random=Math.random,candidates=[];Math.random=()=>.01;
  DB.batch=async commands=>{
    const candidate=JSON.parse(commands[0]._args[0]);candidates.push(candidate.srv.npcOps.entries.at(-1).response);
    if(candidates.length===1){const current=read();current.gold=777;DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(current));Math.random=()=>.99;}
    return batch(commands);
  };
  try{const response=await call({khoa:[]});assert.equal(response.status,200,await response.clone().text());assert.equal(candidates.length,2);assert.deepEqual(candidates[1].moi,candidates[0].moi);assert.deepEqual(candidates[1].tier,candidates[0].tier);assert.equal(read().gold,777);assert.equal(read().bag.find(item=>item.k==='ms:9119').n,3);}finally{DB.batch=batch;Math.random=random;}
});
DB.raw.close();console.log(`${passed} refinement conservation checks passed; ${failed} failed`);process.exitCode=failed?1:0;
