import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {damBaoBang} from '../src/schema.js';
import {chayCoThu} from '../src/nguyentu.js';
import {nhip} from '../src/api/nhip.js';
import {doVat} from '../src/api/do.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
const env={REALM_COMPAT:'1',DB,PHONG:{idFromName:n=>n,get:()=>({fetch:async()=>Response.json({})})}};await damBaoBang(env);
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'canonical','fixture','fixture')");
const stream='d4a67eae-098a-4302-a53a-0315f3ba0565';
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1').get().data);
const call=async(fn,body)=>{const response=await chayCoThu({env,nd:{id:1,ten:'canonical'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,...body})})},fn);return {status:response.status,...await response.json()};};
let cid;
const packet=seq=>[1,1,stream,seq,cid];
function reset(){
  DB.raw.exec('DELETE FROM characters');
  const hero={name:'CanonicalActor',lvl:30,gold:1000,bag:[{u:1,k:'potion:1',n:10}],equip:{},srv:{mau:{hp:1,mp:1,t:Date.now()}},viTri:{z:37,x:1,y:1}};
  DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));
  cid=DB.raw.prepare('SELECT id FROM characters').get().id;hero.srv.drinks={cid,streams:{[stream]:0}};
  DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(hero));
}
async function duringSnapshot(action,body){
  const prepare=DB.prepare;let once=true;
  DB.prepare=query=>{
    const statement=prepare(query);if(!query.startsWith('SELECT c.')||!query.includes('LEFT JOIN giao_dich'))return statement;
    return {bind:(...args)=>{const bound=statement.bind(...args);return {...bound,first:async()=>{if(once){once=false;await action();}return bound.first();}};}};
  };
  try{return await call(nhip,{s:{z:37,x:1,y:1},uong:[packet(1)],...body});}finally{DB.prepare=prepare;}
}
for(const trade of [false,true]){
  reset();const reply=await duringSnapshot(async()=>{assert.equal((await call(doVat,{act:'xep',kho:'tui',uong:[packet(2)]})).status,200);},trade?{tradeId:99}:{});
  assert.equal(reply.status,200);assert.equal(reply.tui.bag[0].n,8);assert.equal(reply.drinks.acks[stream],2);
  assert.equal(reply.nhipBo.hp.hp,read().srv.mau.hp);assert.equal(reply.nhipBo.hp.mp,read().srv.mau.mp);
}
reset();const replaced=await duringSnapshot(async()=>{
  DB.raw.exec('DELETE FROM characters');
  DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify({name:'Replacement',lvl:1,bag:[],viTri:{z:53,x:7548,y:3966}}));
},{});
assert.equal(replaced.status,409,'a committed old-character pulse cannot return replacement inventory or ACK');
assert.equal(replaced.tui,undefined);assert.equal(replaced.drinks,undefined);
console.log('PASS concurrent sort returns coherent inventory/health/ACK with or without trade and rejects CID replacement');
