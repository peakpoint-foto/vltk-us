// Regression diagnostic: original empty-bag bypass plus a valid submitted-item control.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {daTau} from '../src/api/datau.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),random=Math.random;
try{
 Math.random=()=>0;
 await DB.prepare("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'dtcompletion','fixture','fixture')").run();
 const initial={name:'CompletionProbe',lvl:60,exp:0,gold:1000,bag:[],equip:{}};
 await DB.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(initial)).run();
 const call=async(body,op)=>{const r=await chayCoThu({env:{DB,SESSION_KEY:'isolated-datau-probe'},nd:{id:1,ten:'dtcompletion'},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify({o:0,...body,...(op?{cid:op.cid,npcToken:op.token}:{})})})},daTau);return {status:r.status,...await r.json()};};
 const read=async()=>JSON.parse((await DB.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first()).data);
 let m=await call({viec:'mo'});const accept=await call({viec:'nhan',id:1001,loai:1,link:6},m.npcOp);assert.equal(accept.status,200);
 const task=await DB.prepare('SELECT id FROM da_tau WHERE user_id=1 AND slot=0').first();m=await call({viec:'mo'});
 const prompt=await call({viec:'tra',khoa:task.id},m.npcOp),empty=await call({viec:'xong',khoa:task.id,u:[]},prompt.npcOp),h=await read();
 assert.equal(empty.status,409);assert.equal(h.gold,initial.gold);assert.equal(h.exp,initial.exp);assert.equal(h.bag.length,0);
 h.bag=[{u:44,k:'meleeweapon:3',s:0,n:1,x:0,y:0}];await DB.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').bind(JSON.stringify(h)).run();
 m=await call({viec:'mo'});const validPrompt=await call({viec:'tra',khoa:task.id},m.npcOp),packet={viec:'xong',khoa:task.id,u:[44]},valid=await call(packet,validPrompt.npcOp),after=await read();assert.equal(valid.status,200);assert.ok(!after.bag.some(b=>b.u===44));assert.ok(after.gold>initial.gold);
 assert.equal((await call(packet,validPrompt.npcOp)).npcAck.replayed,true);assert.deepEqual(await read(),after);
 console.log(JSON.stringify({issue:'DT-EMPTY-RETURN',status:'NOT_REPRODUCED',task:1001,emptySubmitStatus:empty.status,emptyGoldGranted:0,emptyExpGranted:0,positiveControl:{status:valid.status,consumedUid:44,goldGranted:after.gold-initial.gold,expGranted:after.exp,replayUnchanged:true},remainingGate:'native producers/team/map/reward-chain parity OPEN'}));
}finally{Math.random=random;DB.raw.close();}
