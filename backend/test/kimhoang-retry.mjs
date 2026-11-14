import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {npcKimHoang,idTS} from '../src/api/npckimhoang.js';
import {issueNpcOperation} from '../src/npc-operation.js';
import {itemData} from '../src/item-data.js';
import {coMon} from '../src/api/npchang.js';
import {dat} from '../src/luoi.js';
import V from '../src/do-vang.json';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),TS=V.trangSuc;
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'kim-retry','fixture','fixture')");
const env={DB,SESSION_KEY:'isolated-kim-retry-key'};
let uid=1000000,passed=0,failed=0;
const seed=()=>{const hero={name:'KimRetry',lvl:150,gold:1000000,xu:50,bag:[],equip:{},skills:{},attr:{},viTri:{z:78,x:100,y:100}};DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));uid=1000000;return hero;};
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data);
const write=hero=>DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').run(JSON.stringify(hero));
const add=(hero,k,n=1)=>{const item={u:uid++,k,n};assert.ok(dat(hero.bag,item));return item;};
const setup=kind=>{const hero=read();let body,target,input;
 if(kind==='nang'){input=add(hero,'hk:'+idTS('gioichi','ck',0));add(hero,TS.nl.ck[0],2);add(hero,TS.nl.ck[1],6);body={viec:'nang',u:input.u};target='hk:'+idTS('gioichi','ck',1);}
 else if(kind==='ck'){input=add(hero,'hk:'+idTS('chihoan','vd',10));const other=add(hero,'hk:'+idTS('gioichi','vd',10));body={viec:'chetao',dich:'ck',loai:'gioichi',u1:input.u,u2:other.u};target='hk:'+idTS('gioichi','ck',0);}
 else if(kind==='vs'){input=add(hero,'hk:'+idTS('gioichi','ck',10));add(hero,TS.nl.ck[0],11);add(hero,TS.nl.ck[1],6);add(hero,V.vat_k.banCo,2);body={viec:'chetao',dich:'vs',loai:'gioichi',u1:input.u};target='hk:'+idTS('gioichi','vs',0);}
 else{input=add(hero,'hk:5443');body={viec:'phantach',u:input.u,kieu:'manh'};target=TS.phanTach.manh;}
 write(hero);return {body,target,input};};
const packet=async body=>{const row=DB.raw.prepare('SELECT id,ver FROM characters WHERE user_id=1 AND slot=0').get(),op=await issueNpcOperation(row,'kim-hoang',env.SESSION_KEY,read());return {o:0,...body,cid:op.cid,npcToken:op.token};};
const call=body=>chayCoThu({env,nd:{id:1,ten:'kim-retry'},request:new Request('https://fixture/api/npc-kim-hoang',{method:'POST',body:JSON.stringify(body)})},npcKimHoang);
const test=async(name,fn)=>{const random=Math.random,batch=DB.batch;try{seed();Math.random=()=>.01;await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}finally{Math.random=random;DB.batch=batch;}};
try{
for(const kind of ['nang','ck','vs'])await test(kind+' retains exact first rolled attributes through CAS retry',async()=>{
 const {body,target}=setup(kind),selected=await packet(body),batch=DB.batch,candidates=[];DB.batch=async commands=>{candidates.push(JSON.parse(commands[0]._args[0]));if(candidates.length===1){const concurrent=read();concurrent.gold=777;write(concurrent);Math.random=()=>.99;}return batch(commands);};const response=await call(selected);assert.equal(response.status,200,await response.clone().text());assert.equal(candidates.length,2);const first=candidates[0].bag.find(item=>item.k===target),second=candidates[1].bag.find(item=>item.k===target);assert.ok(first.d.length);assert.deepEqual(itemData(second),itemData(first));assert.deepEqual(itemData(read().bag.find(item=>item.k===target)),itemData(first));assert.equal(read().gold,777);assert.equal(read().srv.npcOps.entries.length,1);
});
for(const kind of ['nang','ck','vs','phantach'])await test(kind+' rejects non-unit legacy gold stack without deleting units or materials',async()=>{
 const {body,input}=setup(kind),hero=read();hero.bag.find(item=>item.u===input.u).n=2;write(hero);const before=read(),response=await call(await packet(body));assert.equal(response.status,409);assert.deepEqual(read(),before);
});
await test('craft also rejects a non-unit second ingredient without consuming the first',async()=>{
 const {body}=setup('ck'),hero=read();hero.bag.find(item=>item.u===body.u2).n=2;write(hero);const before=read();assert.equal((await call(await packet(body))).status,409);assert.deepEqual(read(),before);
});
await test('retry preserves concurrent equipped items and allocates a fresh UID for cached rolls',async()=>{
 const {body,target}=setup('vs'),selected=await packet(body),batch=DB.batch,candidates=[];DB.batch=async commands=>{candidates.push(JSON.parse(commands[0]._args[0]));if(candidates.length===1){const concurrent=read();concurrent.equip.weapon={u:9000000,k:'meleeweapon:1',n:1,d:[['strength_v',77]]};concurrent.gold=778;write(concurrent);Math.random=()=>.99;}return batch(commands);};assert.equal((await call(selected)).status,200);const output=read().bag.find(item=>item.k===target);assert.ok(output.u>9000000);assert.deepEqual(itemData(output),itemData(candidates[0].bag.find(item=>item.k===target)));assert.equal(read().equip.weapon.d[0][1],77);assert.equal(read().gold,778);
});
await test('committed upgrade replay never rolls again or consumes another set of materials',async()=>{
 const {body}=setup('nang'),selected=await packet(body);assert.equal((await call(selected)).status,200);const before=read();Math.random=()=>{throw Error('committed replay rerolled');};const response=await call(selected),reply=await response.json();assert.equal(response.status,200);assert.equal(reply.npcAck.replayed,true);assert.deepEqual(read(),before);
});
await test('normal upgrade and crafts retain exact native quantities and one target item',async()=>{
 for(const kind of ['nang','ck','vs']){seed();const {body,target,input}=setup(kind);assert.equal((await call(await packet(body))).status,200);const hero=read();assert.equal(coMon(hero,target),1);assert.equal(coMon(hero,input.k),0);assert.equal(hero.xu,50);if(kind==='nang'){assert.equal(coMon(hero,TS.nl.ck[0]),1);assert.equal(coMon(hero,TS.nl.ck[1]),6);}if(kind==='vs')for(const k of [...TS.nl.ck,V.vat_k.banCo])assert.equal(coMon(hero,k),1);}
});
await test('save failure leaves input materials and currency intact for retry of the same operation',async()=>{
 const {body}=setup('vs'),selected=await packet(body),before=read(),batch=DB.batch;DB.batch=async()=>{throw Error('injected Kim storage failure');};await assert.rejects(call(selected),/storage failure/);assert.deepEqual(read(),before);DB.batch=batch;assert.equal((await call(selected)).status,200);
});
}finally{DB.raw.close();}
console.log(`${passed} KimHoang retry/count checks passed; ${failed} failed`);process.exitCode=failed?1:0;
