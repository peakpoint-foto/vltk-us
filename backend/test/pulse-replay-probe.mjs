// Regression for E43: discard success, then submit the exact same intent again.
// Discard a successful response, then submit the same financial intent again.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {damBaoBang} from '../src/schema.js';
import {chayCoThu} from '../src/nguyentu.js';
import {nhip} from '../src/api/nhip.js';
import {doVat} from '../src/api/do.js';
import {issueDrinkStream} from '../src/drink-stream.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
const env={DB,PHONG:{idFromName:n=>n,get:()=>({fetch:async()=>Response.json({})})}};await damBaoBang(env);
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'replay','fixture','fixture')");
const original={name:'ReplayActor',lvl:30,gold:1000,bag:[{u:1,k:'potion:1',n:5}],equip:{},srv:{mau:{hp:1,mp:1,t:Date.now()}},viTri:{z:37,x:1,y:1}};
DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(original));
const remaining=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1').get().data).bag[0].n;
const submit=(fn,body)=>chayCoThu({env,nd:{id:1,ten:'replay'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,...body})})},fn);
for(const [label,fn,body]of [['pulse',nhip,{s:{z:37,x:1,y:1},uong:[[1,1]]}],['sort',doVat,{act:'xep',kho:'tui',uong:[[1,1]]}]]){
  DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(original));
  const cid=DB.raw.prepare('SELECT id FROM characters').get().id,hero=structuredClone(original),opened=issueDrinkStream(hero,cid);
  DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(hero));body.uong=[[1,1,opened.stream,1,cid]];
  assert.equal((await submit(fn,body)).status,200);assert.equal(remaining(),4);
  // Response discarded; replay retains its server-issued stream and sequence.
  assert.equal((await submit(fn,body)).status,200);assert.equal(remaining(),4);
  console.log(`FIXED E43 ${label}: replay preserves the committed quantity (5 -> 4 -> 4)`);
}
