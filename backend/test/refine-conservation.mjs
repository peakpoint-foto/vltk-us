import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {npcTayLuyen,capDo} from '../src/api/npctayluyen.js';
import {dat} from '../src/luoi.js';
import GOC from '../src/do-goc-base.json';
import V from '../src/do-vang.json';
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
const call=body=>chayCoThu({env:{DB},nd:{id:1,ten:'refine-fixture'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,viec:'tay',u:1000000,ht:10,...body})})},npcTayLuyen);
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
await test('save failure preserves item rolls, crystals, coins and counters',async()=>{
  const before=read(),prepare=DB.prepare,batch=DB.batch;
  DB.batch=async()=>{throw Error('fixture save failed');};DB.prepare=query=>{const st=prepare(query);if(!query.startsWith('UPDATE characters SET data'))return st;return {...st,bind:(...args)=>({...st.bind(...args),run:async()=>{throw Error('fixture save failed');}})};};
  try{await assert.rejects(call({}),/fixture save failed/);assert.deepEqual(read(),before);}finally{DB.prepare=prepare;DB.batch=batch;}
});
DB.raw.close();console.log(`${passed} refinement conservation checks passed; ${failed} failed`);process.exitCode=failed?1:0;
