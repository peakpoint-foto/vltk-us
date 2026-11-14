import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {choTroi} from '../src/api/cho.js';
import {chayCoThu} from '../src/nguyentu.js';
import {marketSchema} from '../src/cho-schema.js';
globalThis.addEventListener=()=>{};
const {Net}=await import('../../src/game/net.js');
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={DB,SESSION_KEY:'isolated-market-outbox'};await marketSchema(DB);
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'seller','fixture','fixture')");
const values=new Map();const storage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};globalThis.sessionStorage=storage;
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters').get().data);
const count=()=>DB.raw.prepare('SELECT COUNT(*) n FROM cho').get().n;
let phase='normal',lost=false,sent=[];
function client(){return{...Net,server:false,me:{ten:'seller'},call:async(method,path,body)=>{
  assert.equal(path,'cho');sent.push(structuredClone(body));
  const mutation=body.viec==='dinhGia';
  if(mutation&&phase==='before'&&!lost){lost=true;throw Object.assign(Error('before commit'),{net:true});}
  const response=await chayCoThu({env,nd:{id:1,ten:'seller'},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify(body)})},choTroi),payload=await response.json();
  if(response.status!==200)throw Object.assign(Error(payload.loi),{status:response.status});
  if(mutation&&phase==='after'&&!lost){lost=true;throw Object.assign(Error('lost committed ACK'),{net:true});}
  if(mutation&&phase==='wrong-ack')payload.npcAck={...payload.npcAck,id:'wrong-id'};
  return payload;
}};}
const action=()=>({viec:'dinhGia',u:1000000,n:1,gia:100,selection:JSON.stringify(read().bag[0])});
let passed=0,failed=0;
async function test(name,fn){DB.raw.exec('DELETE FROM cho;DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify({name:'Seller',gold:10000,bag:[{u:1000000,k:'potion:1',n:5}],equip:{}}));values.clear();sent=[];phase='normal';lost=false;storage.setItem=(k,v)=>values.set(k,v);try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.error('FAIL '+name,e.stack);}}
await test('lost committed listing ACK retains exact intent; a new client read recovers once',async()=>{let net=client();phase='after';await assert.rejects(()=>net.cho(0,action()),e=>e.net===true);assert.equal(count(),1);assert.equal(values.size,1);const original=sent.find(p=>p.viec==='dinhGia'),before=read();net=client();const response=await net.cho(0,{viec:'toi'});assert.equal(response.nv.bag[0].n,4);assert.deepEqual(read(),before);assert.equal(count(),1);assert.equal(values.size,0);assert.deepEqual(sent.filter(p=>p.viec==='dinhGia')[1],original);});
await test('network failure before commit recovers selected unit after client recreation',async()=>{let net=client();phase='before';await assert.rejects(()=>net.cho(0,action()),e=>e.net===true);assert.equal(count(),0);assert.equal(read().bag[0].n,5);assert.equal(values.size,1);net=client();await net.cho(0,{viec:'ds'});assert.equal(count(),1);assert.equal(read().bag[0].n,4);assert.equal(values.size,0);});
await test('repeated same logical action while pending returns receipt rather than listing again',async()=>{const net=client(),body=action();phase='after';await assert.rejects(()=>net.cho(0,body),e=>e.net===true);const replay=await net.cho(0,body);assert.equal(replay.npcAck.replayed,true);assert.equal(count(),1);assert.equal(read().bag[0].n,4);assert.equal(values.size,0);});
await test('a fresh explicit selection after ACK can intentionally list another unit',async()=>{const net=client();await net.cho(0,action());await net.cho(0,action());assert.equal(count(),2);assert.equal(read().bag[0].n,3);assert.equal(values.size,0);});
await test('unwritable pending storage cannot consume assets',async()=>{const net=client();storage.setItem=()=>{throw Error('quota exceeded');};await assert.rejects(()=>net.cho(0,action()));assert.equal(count(),0);assert.equal(read().bag[0].n,5);assert.equal(sent.filter(p=>p.viec==='dinhGia').length,0);});
await test('refreshing quote does not silently select a reused bag UID',async()=>{const net=client(),body=action(),h=read();h.bag=[{u:1000000,k:'armor:1',n:1,d:[['life',5000]],m:150}];DB.raw.prepare('UPDATE characters SET data=?').run(JSON.stringify(h));await assert.rejects(()=>net.cho(0,body),e=>e.status===409);assert.deepEqual(read(),h);assert.equal(count(),0);assert.equal(values.size,0);});
await test('incorrect acknowledgement keeps intent for later reconciliation',async()=>{const net=client();phase='wrong-ack';await assert.rejects(()=>net.cho(0,action()));assert.equal(count(),1);assert.equal(values.size,1);phase='normal';await client().cho(0,{viec:'toi'});assert.equal(count(),1);assert.equal(values.size,0);});
await test('native mode retains direct UID contract without web selection or quotes',async()=>{let packet;const net={...Net,server:true,call:async(method,path,body)=>{packet=body;return{};}};await net.cho(0,{viec:'dinhGia',u:123,gia:100,selection:'web-only'});assert.deepEqual(packet,{o:0,viec:'dinhGia',u:123,gia:100});});
console.log(`${passed} market outbox checks passed; ${failed} failed`);DB.raw.close();process.exitCode=failed?1:0;
