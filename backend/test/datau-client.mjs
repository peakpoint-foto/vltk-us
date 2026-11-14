import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import {npcRequest} from '../../src/game/npc-request.js';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {daTau} from '../src/api/datau.js';
let passed=0;
async function test(name,fn){await fn();passed++;console.log('PASS '+name);}
const source=readFileSync(new URL('../../src/game/main.js',import.meta.url),'utf8');
const start=source.indexOf('function daTau('),end=source.indexOf('function doItem(',start),functions=source.slice(start,end);
function fixture(){
 const calls=[],applied=[],messages=[];let resolve,give,options,choices=0;
 const context=vm.createContext({hero:{name:'A',slot:0},world:{id:1},Net:{server:false,daTau:(slot,body)=>{calls.push({slot,body});return new Promise(r=>{resolve=r;});}},GW:{refresh:()=>{},giaoDo:()=>new Promise(r=>{give=r;}),chonThuong:()=>{choices++;return Promise.resolve(0);}},applyServer:j=>applied.push(j),P:{hud:{msg:s=>messages.push(s)}},NPCD:{choose:(...args)=>{options=args.at(-1);},talk:()=>{}},richText:s=>s});
 vm.runInContext(functions,context);
 return {context,calls,applied,messages,resolve:j=>resolve(j),give:u=>give(u),options:()=>options,choices:()=>choices};
}
for(const change of ['hero','world','slot'])await test('late Da Tau reply ignores changed '+change,async()=>{const f=fixture();f.context.daTau({viec:'mo'});if(change==='slot')f.context.hero.slot=1;else f.context[change]={name:'B',slot:1};f.resolve({nv:{name:'A'},tin:['old']});await new Promise(setImmediate);assert.equal(f.applied.length,0);assert.equal(f.messages.length,0);});
await test('live menu binds task key, canonical owner and issued quote',()=>{const f=fixture();f.context.xuLyDaTau({khoa:4294967297,npcOp:{cid:12,token:'menu'},say:{text:'task',opts:[['submit','tra']]}});f.options()[0][1]();assert.equal(f.calls[0].body.khoa,4294967297);assert.equal(f.calls[0].body.cid,12);assert.equal(f.calls[0].body.npcToken,'menu');});
await test('old menu cannot send for a replacement character',()=>{const f=fixture();f.context.xuLyDaTau({khoa:1,npcOp:{cid:12,token:'menu'},say:{text:'task',opts:[['submit','tra']]}});f.context.hero={slot:1};f.options()[0][1]();assert.equal(f.calls.length,0);});
await test('give dialog forwards exact task quote and full UID',async()=>{const f=fixture();f.context.xuLyDaTau({giao:{khoa:7},npcOp:{cid:12,token:'give'}});f.give([4294967297]);await new Promise(setImmediate);assert.equal(f.calls[0].body.khoa,7);assert.equal(f.calls[0].body.u[0],4294967297);assert.equal(f.calls[0].body.npcToken,'give');});
for(const change of ['hero','world','slot'])await test('delayed give callback ignores changed '+change,async()=>{const f=fixture();f.context.xuLyDaTau({giao:{khoa:7},npcOp:{cid:12,token:'give'}});if(change==='slot')f.context.hero.slot=1;else f.context[change]={name:'B',slot:1};f.give([44]);await new Promise(setImmediate);assert.equal(f.calls.length,0);});
await test('numeric reward metadata does not open a reward-choice dialog',()=>{const f=fixture();f.context.xuLyDaTau({thuong:{gold:1,exp:2,vat:{u:36,n:1}}});assert.equal(f.choices(),0);});
await test('native server path keeps the legacy give packet',async()=>{const f=fixture();f.context.Net.server=true;f.context.xuLyDaTau({giao:{khoa:7},npcOp:{cid:12,token:'ignored'}});f.give([44]);await new Promise(setImmediate);assert.equal(f.calls[0].body.npcToken,undefined);assert.equal(f.calls[0].body.khoa,undefined);});
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={DB,SESSION_KEY:'isolated-datau-client'};
const read=async()=>JSON.parse((await DB.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first()).data);
try{
 await DB.prepare("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'dtclient','fixture','fixture')").run();
 for(const action of ['nhan','xong','tra','huy','preview'])await test(action+' reconciles lost reply on reload through real handler without duplicate effects',async()=>{
  const storage=new Map(),calls=[];globalThis.sessionStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  await DB.exec('DELETE FROM characters');await DB.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify({name:'A',lvl:10,exp:0,gold:1000000,bag:[{u:44,k:'meleeweapon:3',s:0,n:1,x:0,y:0}],equip:{}})).run();
  let drop=false;
  const makeNet=()=>({me:{ten:'dtclient'},server:false,call:async(_method,kind,body)=>{
   assert.equal(kind,'da-tau');calls.push(structuredClone(body));
   const r=await chayCoThu({env,nd:{id:1},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify(body)})},daTau),j=await r.json();
   if(r.status!==200)throw Object.assign(Error(j.loi||'rejected'),{status:r.status});
   if(drop){drop=false;throw Object.assign(Error('lost reply'),{net:true});}return j;
  }});
  let net=makeNet(),m=await npcRequest(net,'da-tau',0,{viec:'mo'});
  await DB.exec('DELETE FROM da_tau_thuong;DELETE FROM da_tau');m=await npcRequest(net,'da-tau',0,{viec:'mo'});
  const packet=(b,op)=>({...b,cid:op.cid,npcToken:op.token});
  let body=packet({viec:'nhan',id:action==='tra'?6001:1001,loai:action==='tra'?6:1,link:1},m.npcOp);
  if(action!=='nhan'){
   await npcRequest(net,'da-tau',0,body);const q=await DB.prepare('SELECT * FROM da_tau WHERE trang_thai=1').first();
   if(action==='tra'){const h=await read();h.taskPc[1027]=2;await DB.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').bind(JSON.stringify(h)).run();}
   m=await npcRequest(net,'da-tau',0,{viec:'mo'});body=packet({viec:action==='huy'?'huy':'tra',khoa:q.id},m.npcOp);
   if(action==='xong'){const p=await npcRequest(net,'da-tau',0,body);assert.equal(p.npcAck.preview,true);body=packet({viec:'xong',khoa:q.id,u:[44]},p.npcOp);}
  }
  drop=true;await assert.rejects(npcRequest(net,'da-tau',0,body),/lost reply/);assert.equal(storage.size,1);
  const after=await read(),tasks=await DB.prepare('SELECT * FROM da_tau ORDER BY id').all(),history=await DB.prepare('SELECT * FROM da_tau_thuong ORDER BY id').all(),last=calls.at(-1);
  net=makeNet();await npcRequest(net,'da-tau',0,{viec:'mo'});assert.equal(storage.size,0);assert.deepEqual(calls.at(-2),last);assert.deepEqual(await read(),after);assert.deepEqual(await DB.prepare('SELECT * FROM da_tau ORDER BY id').all(),tasks);assert.deepEqual(await DB.prepare('SELECT * FROM da_tau_thuong ORDER BY id').all(),history);
  assert.equal(history.results.length,['xong','tra'].includes(action)?1:0);
 });
}finally{DB.raw.close();delete globalThis.sessionStorage;}
console.log(`${passed} Da Tau client and durable request checks passed`);
