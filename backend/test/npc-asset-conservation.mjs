// Real handlers + declared SQLite schema, no TEST_MODE or SQL auto-healing.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {npcSuKien} from '../src/api/npcsukien.js';
import {npcCongTrang} from '../src/api/npccongtrang.js';
import {npcHuyenTinh,htGhepCap,HT_KEY} from '../src/api/npchuyentinh.js';
import {npcVang} from '../src/api/npcvang.js';
import {thuongCap} from '../src/api/thuongcap.js';
import {dat,kichO} from '../src/luoi.js';
import {coMon} from '../src/api/npchang.js';
import {nhanMon} from '../src/tui.js';
import V from '../src/do-vang.json';
import {issueNpcOperation} from '../src/npc-operation.js';
import {thangHienTai} from '../src/sukien-nam.js';

const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'npc-fixture','fixture','fixture')");
const env={DB,SKN_THANG_TEST:'11',SESSION_KEY:'isolated-gold-assets'}; // Pin event calendar only; production handlers and reward tables remain unchanged.
const seed=(extra={})=>{
  const hero={name:'Original',lvl:200,exp:0,gold:3_000_000_000,xu:10000,tinSu:100000,vinhDu:100000,bag:[],equip:{},skills:{},attr:{},viTri:{z:78,x:100,y:100},...extra};
  DB.raw.exec('DELETE FROM characters');
  DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));
  return hero;
};
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data);
const save=hero=>DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').run(JSON.stringify(hero));
const call=async(handler,body)=>{if((handler===npcVang||handler===npcHuyenTinh||handler===npcSuKien||(handler===npcCongTrang&&body.npc==='tin-su'))&&!body.npcToken){const row=DB.raw.prepare('SELECT id,ver FROM characters WHERE user_id=1 AND slot=0').get(),scope=handler===npcSuKien?new Date(Date.now()+7*3600e3).getUTCFullYear()+'-'+String(thangHienTai(env)).padStart(2,'0'):undefined,op=await issueNpcOperation(row,handler===npcVang?'vang:'+body.npc:handler===npcHuyenTinh?'huyen-tinh':handler===npcCongTrang?'cong-trang:tin-su':'su-kien:thang11',env.SESSION_KEY,read(),scope);body={...body,cid:op.cid,npcToken:op.token};}return chayCoThu({env,nd:{id:1,ten:'npc-fixture'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,...body})})},handler);};
let nextUID=1_000_000;
const add=(hero,k,n=1,extra={})=>{const item={u:nextUID++,k,n,...extra};assert.ok(dat(hero.bag,item),'fixture must fit');return item;};
const addStacks=(hero,k,n)=>{while(n>0){const take=Math.min(99,n);add(hero,k,take);n-=take;}};
const fill=(hero,empty=0)=>{
  assert.deepEqual(kichO('ms:9106'),[1,1]);
  while(hero.bag.length<60-empty)add(hero,'ms:9106',1,{m:1});
};
const valid=hero=>{
  const uids=new Set(),occupied=new Set();
  for(const item of hero.bag){
    assert.ok(Number.isSafeInteger(item.n)&&item.n>0&&item.n<=99,`invalid stack ${item.k}:${item.n}`);
    assert.ok(!uids.has(item.u),'duplicate local UID');uids.add(item.u);
    const [w,h]=kichO(item.k);
    assert.ok(Number.isInteger(item.x)&&Number.isInteger(item.y)&&item.x>=0&&item.y>=0&&item.x+w<=6&&item.y+h<=10,'invalid item position');
    for(let y=item.y;y<item.y+h;y++)for(let x=item.x;x<item.x+w;x++){const cell=y*6+x;assert.ok(!occupied.has(cell),'overlap');occupied.add(cell);}
  }
};
let passed=0,failed=0;
const test=async(name,fn)=>{try{seed();await fn();passed++;console.log('PASS '+name);}catch(error){failed++;console.log('FAIL '+name+': '+error.message);}};
const noWrite=async(handler,body,status=409)=>{const before=read(),response=await call(handler,body);const message=(await response.clone().json()).msg;assert.equal(response.status,status,message);assert.deepEqual(read(),before);};

await test('receiver cannot add to a matching stack while another owned item has no cell',()=>{
  const hero=read();add(hero,'ms:9201',1);fill(hero);hero.bag.push({u:nextUID++,k:'ms:9202',n:1});const before=structuredClone(hero);
  assert.equal(nhanMon(hero,{k:'ms:9201',n:1}),false);assert.deepEqual(hero,before);
});
await test('event bulk purchase splits 999 items and charges exact gold',async()=>{
  const r=await call(npcSuKien,{npc:'thang11',viec:'mua',id:'hlc',n:999});assert.equal(r.status,200,await r.text());
  const hero=read();assert.equal(coMon(hero,'ms:9201'),999);assert.equal(hero.gold,3_000_000_000-999*30000);valid(hero);
});
await test('event bulk purchase cannot buy 100 items into one remaining cell',async()=>{
  const hero=read();fill(hero,1);save(hero);await noWrite(npcSuKien,{npc:'thang11',viec:'mua',id:'hlc',n:100});
});
await test('event existing stack at 98 cannot hide overflow in a full bag',async()=>{
  const hero=read();add(hero,'ms:9201',98);fill(hero);save(hero);await noWrite(npcSuKien,{npc:'thang11',viec:'mua',id:'hlc',n:2});
});
await test('event grant never inherits metadata from same-key owned item',async()=>{
  const hero=read();const owned=add(hero,'ms:9201',1,{d:[['hpMax',7]],bound:true,origin:'fixture'});save(hero);
  const r=await call(npcSuKien,{npc:'thang11',viec:'mua',id:'hlc',n:1});assert.equal(r.status,200,await r.text());
  const after=read();assert.deepEqual(after.bag.find(b=>b.u===owned.u),owned);assert.equal(after.bag.filter(b=>b.k==='ms:9201').length,2);valid(after);
});
await test('event cooking produces 100 drinks without overstack or ingredient loss',async()=>{
  const hero=read();for(const k of ['ms:9201','ms:9203','ms:9204','ms:9205'])addStacks(hero,k,100);save(hero);
  const r=await call(npcSuKien,{npc:'thang11',viec:'nau',loai:'utlt',n:100});assert.equal(r.status,200,await r.text());
  const after=read();assert.equal(coMon(after,'ms:9206'),100);for(const k of ['ms:9201','ms:9203','ms:9204','ms:9205'])assert.equal(coMon(after,k),0);valid(after);
});
await test('event cooking full bag rejects without consuming ingredients',async()=>{
  const hero=read();for(const k of ['ms:9201','ms:9203','ms:9204','ms:9205'])add(hero,k,2);fill(hero);save(hero);await noWrite(npcSuKien,{npc:'thang11',viec:'nau',loai:'utlt',n:1});
});
await test('Tin Su purchase cannot overstack or spend points with full bag',async()=>{
  const hero=read();add(hero,'ms:9104',98);fill(hero);save(hero);await noWrite(npcCongTrang,{npc:'tin-su',viec:'mua',id:'nhatthach',n:2});
});
await test('Ban Co crafting cannot append an item outside grid',async()=>{
  const hero=read();add(hero,'ms:9104',21);add(hero,'ms:9103',11);fill(hero);save(hero);await noWrite(npcCongTrang,{npc:'tin-su',viec:'ban-co'});
});
await test('Ban Co crafting uses freed material cells and exact quantities',async()=>{
  const hero=read();add(hero,'ms:9104',20);add(hero,'ms:9103',10);fill(hero);save(hero);
  const r=await call(npcCongTrang,{npc:'tin-su',viec:'ban-co'});assert.equal(r.status,200,await r.text());const after=read();assert.equal(coMon(after,'ms:9105'),1);assert.equal(coMon(after,'ms:9104'),0);assert.equal(coMon(after,'ms:9103'),0);valid(after);
});
await test('Huyen Tinh output reserves all stacks before consuming input',async()=>{
  const hero=read();add(hero,HT_KEY(1),6);add(hero,HT_KEY(2),98);fill(hero);const before=structuredClone(hero);
  assert.deepEqual(htGhepCap(hero,1,2,()=>0),{het:true});assert.deepEqual(hero,before);
});
await test('Huyen Tinh 500 successes split output and conserve 1000 inputs',async()=>{
  const hero=read();addStacks(hero,HT_KEY(1),1000);assert.deepEqual(htGhepCap(hero,1,500,()=>0),{ok:500,xit:0});assert.equal(coMon(hero,HT_KEY(1)),0);assert.equal(coMon(hero,HT_KEY(2)),500);valid(hero);
});
await test('Huyen Tinh level10 success consumes two and failure consumes one',async()=>{
  const hero=read();add(hero,HT_KEY(9),6);const rolls=[0.34,0.35,0.99];assert.deepEqual(htGhepCap(hero,9,3,()=>rolls.shift()),{ok:1,xit:2});assert.equal(coMon(hero,HT_KEY(9)),2);assert.equal(coMon(hero,HT_KEY(10)),1);valid(hero);
});
await test('level80 reward reserves all distinct rewards before setting claim bit',async()=>{
  const hero=read();fill(hero,1);save(hero);await noWrite(thuongCap,{viec:'nhan',cap:80});
});
await test('level reward splits existing 98-stack and never claims twice',async()=>{
  const hero=read();add(hero,'ms:5118',98);save(hero);assert.equal((await call(thuongCap,{viec:'nhan',cap:50})).status,200);const after=read();assert.equal(coMon(after,'ms:5118'),108);valid(after);await noWrite(thuongCap,{viec:'nhan',cap:50});
});
await test('gold NPC exchanges 120 speakers for two correctly placed stacks',async()=>{
  const hero=read();addStacks(hero,V.vat_k.loa,120);save(hero);const r=await call(npcVang,{npc:'vo-danh',viec:'loa'});assert.equal(r.status,200,await r.text());const after=read();assert.equal(coMon(after,V.vat_k.loa),0);assert.equal(coMon(after,V.vat_k.ktThach),120);valid(after);
});
await test('gold NPC failed point exchange preserves points and stacks',async()=>{
  const hero=read();add(hero,V.vat_k.ktThach,99);fill(hero,1);save(hero); // 50 need one extra stack: this fits.
  const r=await call(npcVang,{npc:'vo-danh',viec:'mua',id:'kt'});assert.equal(r.status,200,await r.text());const after=read();assert.equal(after.vinhDu,hero.vinhDu-V.vinhDu.ktThach.diem);assert.equal(coMon(after,V.vat_k.ktThach),149);valid(after);
  await noWrite(npcVang,{npc:'vo-danh',viec:'mua',id:'kt'});
});

const handlers=[
  ['event',npcSuKien,{npc:'thang11',viec:'mua',id:'hlc',n:1}],
  ['Tin Su',npcCongTrang,{npc:'tin-su',viec:'mua',id:'nhatthach',n:1}],
  ['Huyen Tinh',npcHuyenTinh,{viec:'antoan'}],
  ['gold',npcVang,{npc:'vo-danh',viec:'mua',id:'kt'}],
  ['level reward',thuongCap,{viec:'nhan',cap:50}],
];
for(const [name,handler,body]of handlers){
  for(const forceRetry of [false,true])await test(`${name} cannot overwrite replacement character ${forceRetry?'after CAS retry':'with matching version'}`,async()=>{
    const hero=read();add(hero,HT_KEY(1),2);save(hero);DB.raw.exec('UPDATE characters SET ver=0');
    const original=DB.prepare;let replaced=false,replacement;
    DB.prepare=query=>{const statement=original(query);return {...statement,bind:(...args)=>{const bound=statement.bind(...args);return {...bound,first:async(...values)=>{
      const row=await bound.first(...values);
      if(!replaced&&/^SELECT (?:id, )?data(?:, ver)? FROM characters WHERE user_id = \? AND slot = \?$/.test(query)){
        replaced=true;replacement=seed({name:'Replacement',gold:forceRetry?3_000_000_000:777,bag:structuredClone(hero.bag)});DB.raw.prepare('UPDATE characters SET ver=?').run(forceRetry?1:0);
      }
      return row;
    }};}};};
    try{const r=await call(handler,body);assert.ok(replaced,'replacement hook executed');assert.equal(r.status,409,(await r.json()).msg);assert.deepEqual(read(),replacement);}finally{DB.prepare=original;}
  });
  await test(`${name} storage failure cannot persist payment, materials or claim flag`,async()=>{
    const hero=read();add(hero,HT_KEY(1),2);save(hero);const before=read(),batch=DB.batch,prepare=DB.prepare;
    DB.prepare=query=>{const st=prepare(query);if(!/^UPDATE characters SET data/.test(query))return st;return {...st,bind:(...args)=>{const bound=st.bind(...args);return {...bound,run:async()=>{throw new Error('fixture-write-failed');}};}};};
    DB.batch=async()=>{throw new Error('fixture-write-failed');};
    try{await assert.rejects(call(handler,body),/fixture-write-failed/);assert.deepEqual(read(),before);}finally{DB.batch=batch;DB.prepare=prepare;}
  });
}
await test('simultaneous event replay pays once and fresh quote permits another purchase',async()=>{
  const row=DB.raw.prepare('SELECT id,ver FROM characters WHERE user_id=1 AND slot=0').get(),scope=new Date(Date.now()+7*3600e3).getUTCFullYear()+'-11',op=await issueNpcOperation(row,'su-kien:thang11',env.SESSION_KEY,read(),scope),packet={npc:'thang11',viec:'mua',id:'hc',n:75,cid:op.cid,npcToken:op.token};
  const responses=await Promise.all([call(npcSuKien,packet),call(npcSuKien,packet)]);assert.ok(responses.every(r=>r.status===200));assert.equal(read().xu,10000-75);assert.equal(coMon(read(),'ms:9202'),75);assert.equal((await call(npcSuKien,{npc:'thang11',viec:'mua',id:'hc',n:75})).status,200);const after=read();assert.equal(after.xu,10000-150);assert.equal(coMon(after,'ms:9202'),150);valid(after);
});
await test('simultaneous level rewards grant exactly once with the claim bit',async()=>{
  const responses=await Promise.all([call(thuongCap,{viec:'nhan',cap:80}),call(thuongCap,{viec:'nhan',cap:80})]);assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);const after=read();assert.equal(coMon(after,'ms:5118'),40);assert.equal(coMon(after,'ms:5119'),20);assert.equal(coMon(after,'ms:5120'),10);assert.equal(after.srv.tc,8);valid(after);
});
await test('numeric requests reject fractions, overflow and invalid slot without writes',async()=>{
  for(const n of [1.5,4294967297,-1,0])await noWrite(npcSuKien,{npc:'thang11',viec:'mua',id:'hlc',n},400);
  for(const n of [1.5,4294967297])await noWrite(npcCongTrang,{npc:'tin-su',viec:'mua',id:'nhatthach',n},400);
  for(const [,handler,body]of handlers)for(const o of [0.5,4294967296])await noWrite(handler,{...body,o},400);
});

DB.raw.close();console.log(`${passed} NPC asset checks passed; ${failed} failed`);process.exitCode=failed?1:0;
