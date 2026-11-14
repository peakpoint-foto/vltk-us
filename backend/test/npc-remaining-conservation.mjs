// Real handlers, declared schema, controlled reward RNG; no TEST_MODE.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {npcKimHoang,idTS} from '../src/api/npckimhoang.js';
import {satThu} from '../src/api/satthu.js';
import {coMon} from '../src/api/npchang.js';
import {dat,kichO} from '../src/luoi.js';
import V from '../src/do-vang.json';
import {issueNpcOperation} from '../src/npc-operation.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'npc-remaining','fixture','fixture')");
const env={DB,SESSION_KEY:'isolated-npc-operation-fixture'},TS=V.trangSuc,complete=()=>({nv:1,cap:20,luc:777,xong:1,lucXong:778});
const seed=(extra={})=>{const hero={name:'Original',lvl:25,exp:12,gold:100000,xu:50,bag:[],equip:{},skills:{},attr:{},viTri:{z:78,x:100,y:100},...extra};DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));return hero;};
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data);
const save=h=>DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').run(JSON.stringify(h));
const packet=async(handler,body)=>{
  const row=DB.raw.prepare('SELECT id,ver FROM characters WHERE user_id=1 AND slot=0').get();
  const op=await issueNpcOperation(row,handler===satThu?'sat-thu':'kim-hoang',env.SESSION_KEY,read());
  return {...body,cid:op.cid,npcToken:op.token};
};
const call=async(handler,body)=>{
  const requestBody=body.npcToken?body:await packet(handler,body);
  return chayCoThu({env,nd:{id:1,ten:'npc-remaining'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,...requestBody})})},handler);
};
let uid=1000000,passed=0,failed=0;
const add=(h,k,n=1,extra={})=>{const b={u:uid++,k,n,...extra};assert.ok(dat(h.bag,b));return b;};
const fill=h=>{while(dat(h.bag,{u:uid++,k:'ms:9106',n:1,m:1})){};};
const valid=h=>{const cells=new Set(),ids=new Set();for(const b of h.bag){assert.ok(Number.isSafeInteger(b.n)&&b.n>0&&b.n<=99,'stack');assert.ok(!ids.has(b.u),'UID');ids.add(b.u);const[w,height]=kichO(b.k);assert.ok(Number.isInteger(b.x)&&Number.isInteger(b.y)&&b.x>=0&&b.y>=0&&b.x+w<=6&&b.y+height<=10,'position');for(let y=b.y;y<b.y+height;y++)for(let x=b.x;x<b.x+w;x++){const c=y*6+x;assert.ok(!cells.has(c),'overlap');cells.add(c);}}};
const test=async(name,fn)=>{const random=Math.random;try{seed();Math.random=()=>.01;await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}finally{Math.random=random;}};
const noWrite=async(handler,body,status=409)=>{const before=read(),r=await call(handler,body);assert.equal(r.status,status,await r.text());assert.deepEqual(read(),before);};
const dismantle=()=>{const h=read(),b=add(h,'hk:5443',1,{d:[['hpMax',17]]});save(h);return {viec:'phantach',u:b.u,kieu:'manh'};};

await test('Kim Hoang fragments split at99 and conserve all108 fragments',async()=>{
  const body=dismantle(),h=read();add(h,TS.phanTach.manh,98);save(h);assert.equal((await call(npcKimHoang,body)).status,200);const after=read();assert.equal(coMon(after,TS.phanTach.manh),108);assert.equal(coMon(after,'hk:5443'),0);valid(after);
});
await test('Kim Hoang fragments cannot inherit owned metadata',async()=>{
  const body=dismantle(),h=read(),owned=add(h,TS.phanTach.manh,1,{bound:true,origin:'old',d:[['hpMax',7]]});save(h);assert.equal((await call(npcKimHoang,body)).status,200);const after=read();assert.deepEqual(after.bag.find(b=>b.u===owned.u),owned);assert.equal(after.bag.filter(b=>b.k===TS.phanTach.manh).length,2);valid(after);
});
await test('unplaceable old item prevents dismantling from consuming gold equipment',async()=>{
  const body=dismantle(),h=read();fill(h);for(let i=0;i<10;i++)h.bag.push({u:uid++,k:'ms:9106',n:1});save(h);await noWrite(npcKimHoang,body);
});
await test('dismantling into coins preserves native10 output and consumes one item',async()=>{
  const body=dismantle();assert.equal((await call(npcKimHoang,{...body,kieu:'tiendong'})).status,200);assert.equal(read().xu,60);assert.equal(read().bag.length,0);
});
await test('jewelry upgrade preserves exact native ingredients and complete gold attributes',async()=>{
  const h=read(),b=add(h,'hk:5443');add(h,TS.nl.vd[0],2);save(h);assert.equal((await call(npcKimHoang,{viec:'nang',u:b.u})).status,200);const after=read(),out=after.bag.find(b=>b.k==='hk:5444');assert.ok(out.d.length>0);assert.equal(coMon(after,TS.nl.vd[0]),1);assert.equal(coMon(after,'hk:5443'),0);valid(after);
});
await test('Can Khon ring craft consumes two different native level10 jewelry pieces',async()=>{
  const h=read(),one=add(h,'hk:'+idTS('chihoan','vd',10)),two=add(h,'hk:'+idTS('gioichi','vd',10));save(h);const r=await call(npcKimHoang,{viec:'chetao',dich:'ck',loai:'gioichi',u1:one.u,u2:two.u});assert.equal(r.status,200,await r.text());assert.equal(coMon(read(),'hk:'+idTS('gioichi','ck',0)),1);valid(read());
});
await test('Vo Song craft consumes exact10/5/1 native materials and one Can Khon',async()=>{
  const h=read(),one=add(h,'hk:'+idTS('gioichi','ck',10));add(h,TS.nl.ck[0],11);add(h,TS.nl.ck[1],6);add(h,V.vat_k.banCo,2);save(h);assert.equal((await call(npcKimHoang,{viec:'chetao',dich:'vs',loai:'gioichi',u1:one.u})).status,200);const after=read();assert.equal(coMon(after,'hk:'+idTS('gioichi','vs',0)),1);for(const k of [...TS.nl.ck,V.vat_k.banCo])assert.equal(coMon(after,k),1);valid(after);
});
await test('Sat Thu full bag cannot consume completed task or increment activity',async()=>{
  const h=read();h.satThu=complete();fill(h);save(h);await noWrite(satThu,{viec:'nhan'});
});
await test('Sat Thu reward keeps complete rolled equipment and atomically consumes task',async()=>{
  const h=read();h.satThu=complete();save(h);const r=await call(satThu,{viec:'nhan'});assert.equal(r.status,200,await r.text());const after=read();assert.equal(after.satThu,undefined);assert.ok(after.bag.some(b=>b.d?.length&&b.m===25));valid(after);
});
await test('Sat Thu plain reward never inherits same-key owned metadata',async()=>{
  const h=read();h.satThu=complete();const owned=add(h,'ms:71',1,{bound:true,d:[['hpMax',7]],m:1});save(h);let draw=0;Math.random=()=>draw++===6?0:.99;assert.equal((await call(satThu,{viec:'nhan'})).status,200);const after=read();assert.deepEqual(after.bag.find(b=>b.u===owned.u),owned);assert.equal(coMon(after,'ms:71'),2);valid(after);
});

const actions=[
  ['Kim dismantle',npcKimHoang,()=>dismantle()],
  ['Kim upgrade',npcKimHoang,()=>{const h=read(),b=add(h,'hk:5443');add(h,TS.nl.vd[0],2);save(h);return {viec:'nang',u:b.u};}],
  ['Sat Thu claim',satThu,()=>{const h=read();h.satThu=complete();save(h);return {viec:'nhan'};}],
  ['Sat Thu cancel',satThu,()=>{const h=read();h.satThu=complete();save(h);return {viec:'huy'};}],
  ['Sat Thu accept',satThu,()=>({viec:'nhan'})],
];
for(const[name,handler,setup]of actions){
  for(const retry of [false,true])await test(name+' pins CID '+(retry?'across retry':'with matching version'),async()=>{
    const body=setup(),hero=read();DB.raw.exec('UPDATE characters SET ver=0');const prepare=DB.prepare;let swapped=false,replacement;
    DB.prepare=query=>{const st=prepare(query);return {...st,bind:(...args)=>{const bound=st.bind(...args);return {...bound,first:async(...columns)=>{const row=await bound.first(...columns);if(!swapped&&/^SELECT (?:id, )?data(?:, ver)? FROM characters WHERE user_id = \? AND slot = \?$/.test(query)){swapped=true;replacement=seed({...hero,name:'Replacement',gold:777});DB.raw.prepare('UPDATE characters SET ver=?').run(retry?1:0);}return row;}};}};};
    try{assert.equal((await call(handler,body)).status,409);assert.ok(swapped);assert.deepEqual(read(),replacement);}finally{DB.prepare=prepare;}
  });
  await test(name+' write failure preserves all assets and task flags',async()=>{
    const body=setup(),before=read(),prepare=DB.prepare,batch=DB.batch;
    DB.batch=async()=>{throw Error('fixture write failed');};DB.prepare=query=>{const st=prepare(query);if(!query.startsWith('UPDATE characters SET data'))return st;return {...st,bind:(...args)=>({...st.bind(...args),run:async()=>{throw Error('fixture write failed');}})};};
    try{await assert.rejects(call(handler,body),/fixture write failed/);assert.deepEqual(read(),before);}finally{DB.prepare=prepare;DB.batch=batch;}
  });
}
for(const viec of ['nhan','huy'])await test('Sat Thu '+viec+' cannot mutate a different task after CAS conflict',async()=>{
  const h=read();h.satThu=complete();save(h);const prepare=DB.prepare;let changed=false,concurrent;
  DB.prepare=query=>{const st=prepare(query);return {...st,bind:(...args)=>{const bound=st.bind(...args);return {...bound,first:async(...cols)=>{const row=await bound.first(...cols);if(!changed&&/^SELECT (?:id, )?data(?:, ver)? FROM characters WHERE user_id = \? AND slot = \?$/.test(query)){changed=true;concurrent=read();concurrent.satThu={...complete(),nv:2,luc:999};save(concurrent);}return row;}};}};};
  try{assert.equal((await call(satThu,{viec})).status,409);assert.ok(changed);assert.deepEqual(read(),concurrent);}finally{DB.prepare=prepare;}
});
await test('concurrent Sat Thu submissions complete the task only once',async()=>{
  const h=read();h.satThu=complete();save(h);const responses=await Promise.all([call(satThu,{viec:'nhan'}),call(satThu,{viec:'nhan'})]);assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);assert.equal(read().satThu,undefined);valid(read());
});
await test('concurrent dismantling consumes one input and grants exactly10 fragments',async()=>{
  const body=dismantle(),responses=await Promise.all([call(npcKimHoang,body),call(npcKimHoang,body)]);assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);assert.equal(coMon(read(),TS.phanTach.manh),10);valid(read());
});
await test('slots and item UIDs reject fractions and32bit aliases without writes',async()=>{
  const body=dismantle();for(const o of [.5,4294967296]){await noWrite(npcKimHoang,{...body,o},400);await noWrite(satThu,{viec:'nhan',o},400);}for(const u of [.5,-1,0])await noWrite(npcKimHoang,{...body,u},400);await noWrite(npcKimHoang,{...body,u:body.u+4294967296});
});
await test('safe item UID above32bits selects exact owned item without truncation',async()=>{
  const h=read(),b=add(h,'hk:5443');b.u=4294967296+123;save(h);assert.equal((await call(npcKimHoang,{viec:'phantach',u:b.u,kieu:'manh'})).status,200);assert.equal(coMon(read(),TS.phanTach.manh),10);
});
await test('competing upgrades cannot upgrade a reused output UID a second time during retry',async()=>{
  const h=read();assert.ok(dat(h.bag,{u:999998,k:TS.nl.vd[0],n:99}));assert.ok(dat(h.bag,{u:999999,k:TS.nl.vd[1],n:99}));assert.ok(dat(h.bag,{u:1000000,k:'hk:5443',n:1}));save(h);
  const result=await Promise.all([call(npcKimHoang,{viec:'nang',u:1000000}),call(npcKimHoang,{viec:'nang',u:1000000})]);assert.deepEqual(result.map(r=>r.status).sort(),[200,409]);const after=read();assert.equal(coMon(after,'hk:5444'),1);assert.equal(coMon(after,'hk:5445'),0);assert.equal(coMon(after,TS.nl.vd[0]),98);assert.equal(coMon(after,TS.nl.vd[1]),99);
});
for(const viec of ['nang','phantach'])await test('Kim '+viec+' cannot consume changed item metadata at same UID after CAS conflict',async()=>{
  const h=read(),b=add(h,'hk:5443',1,{d:[['hpMax',7]]});add(h,TS.nl.vd[0],2);save(h);const prepare=DB.prepare;let changed=false,concurrent;
  DB.prepare=query=>{const st=prepare(query);return {...st,bind:(...args)=>{const bound=st.bind(...args);return {...bound,first:async(...cols)=>{const row=await bound.first(...cols);if(!changed&&/^SELECT id, data, ver FROM characters WHERE user_id = \? AND slot = \?$/.test(query)){changed=true;concurrent=read();concurrent.bag.find(x=>x.u===b.u).d=[['hpMax',99]];save(concurrent);}return row;}};}};};
  try{assert.equal((await call(npcKimHoang,{viec,u:b.u,kieu:'manh'})).status,409);assert.deepEqual(read(),concurrent);}finally{DB.prepare=prepare;}
});
await test('craft UID fractions and aliases cannot consume selected inputs',async()=>{
  const h=read(),one=add(h,'hk:'+idTS('chihoan','vd',10)),two=add(h,'hk:'+idTS('gioichi','vd',10));save(h);const body={viec:'chetao',dich:'ck',loai:'gioichi',u1:one.u,u2:two.u};await noWrite(npcKimHoang,{...body,u1:one.u+.5},400);await noWrite(npcKimHoang,{...body,u2:two.u+4294967296});
});
  await test('lost upgrade response cannot upgrade the committed output again in a new request',async()=>{
    const h=read();dat(h.bag,{u:999998,k:TS.nl.vd[0],n:99});dat(h.bag,{u:999999,k:TS.nl.vd[1],n:99});dat(h.bag,{u:1000000,k:'hk:5443',n:1});save(h);
    const body=await packet(npcKimHoang,{viec:'nang',u:1000000});assert.equal((await call(npcKimHoang,body)).status,200);const committed=read();
    const replay=await(await call(npcKimHoang,body)).json();assert.equal(replay.npcAck.replayed,true);assert.deepEqual(read(),committed,'replayed upgrade changed the committed item or consumed more materials');
  });
  await test('lost task completion response cannot accept a new task on replay',async()=>{
    const h=read();h.satThu=complete();save(h);const body=await packet(satThu,{viec:'nhan'});assert.equal((await call(satThu,body)).status,200);const committed=read();
    const replay=await(await call(satThu,body)).json();assert.equal(replay.npcAck.replayed,true);assert.deepEqual(read(),committed,'replayed completion accepted a new task');
  });
  await test('delayed cancel cannot cancel a subsequently accepted task',async()=>{
    const h=read();h.satThu=complete();save(h);const body=await packet(satThu,{viec:'huy'});assert.equal((await call(satThu,body)).status,200);assert.equal((await call(satThu,{viec:'nhan'})).status,200);const committed=read();
    const replay=await(await call(satThu,body)).json();assert.equal(replay.npcAck.replayed,true);assert.deepEqual(read(),committed,'delayed cancellation removed the new task');
  });
DB.raw.close();console.log(`${passed} remaining NPC checks passed; ${failed} failed`);process.exitCode=failed?1:0;
