import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {hopNhat} from '../src/api/nv.js';
import {npcCongTrang} from '../src/api/npccongtrang.js';
import {npcVang} from '../src/api/npcvang.js';
import {chayCoThu} from '../src/nguyentu.js';
import {makeStrictDB} from './strict-db.mjs';
import {ymdVN} from '../src/gio.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'npc-owner','fixture','fixture')");
const fields={tinSu:[0,6000],vinhDu:[0,100000],tayLuyen:[{tong:2,kv:3},{tong:999999,kv:100}],cotCo:[{ngay:ymdVN(),diem:100,tich:1,chao:1,ha:0,n50:1,n100:1},{ngay:ymdVN(),diem:10000,tich:999,chao:0,ha:0,n50:0,n100:0}]};
const base=()=>({name:'Owner',lvl:30,exp:0,gold:1000,xu:100,bag:[],equip:{},attr:{},skills:{},viTri:{z:78,x:100,y:100}});
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1').get().data);
function seed(hero){DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));}
let passed=0,failed=0;
async function test(name,fn){try{await fn();passed++;console.log('PASS '+name);}catch(error){failed++;console.log('FAIL '+name+': '+error.message);}}
for(const[field,[owned,forged]] of Object.entries(fields)){
  await test('PUT cannot change server '+field,()=>{
    const before={...base(),[field]:structuredClone(owned)},incoming={...structuredClone(before),[field]:structuredClone(forged)};
    assert.deepEqual(hopNhat({},'fixture',incoming,before)[field],owned);
  });
  await test('PUT cannot erase server '+field,()=>{
    const before={...base(),[field]:structuredClone(owned)},incoming=structuredClone(before);delete incoming[field];
    assert.deepEqual(hopNhat({},'fixture',incoming,before)[field],owned);
  });
  await test('PUT cannot introduce unearned '+field,()=>{
    const before=base(),incoming={...before,[field]:structuredClone(forged)};
    assert.equal(hopNhat({},'fixture',incoming,before)[field],undefined);
  });
}
const actions=[
  ['tinSu',npcCongTrang,{npc:'tin-su',viec:'mua',id:'nhatthach',n:1}],
  ['vinhDu',npcVang,{npc:'vo-danh',viec:'mua',id:'kt'}],
  ['cotCo',npcCongTrang,{npc:'cot-co',viec:'nhan-moc',moc:50}],
];
for(const[field,handler,body] of actions)await test('forged '+field+' cannot mint items, EXP or coins',async()=>{
  const before={...base(),[field]:structuredClone(fields[field][0])};
  const incoming={...structuredClone(before),[field]:structuredClone(fields[field][1])};seed(hopNhat({},'fixture',incoming,before));
  const snapshot=read();
  const result=await chayCoThu({env:{DB},nd:{id:1,ten:'npc-owner'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,...body})})},handler);
  assert.equal(result.status,409,await result.text());assert.deepEqual(read(),snapshot);
});
DB.raw.close();console.log(`${passed} NPC ownership checks passed; ${failed} failed`);process.exitCode=failed?1:0;
