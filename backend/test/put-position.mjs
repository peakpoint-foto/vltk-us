import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {hopNhat,nhanVat} from '../src/api/nv.js';
import {nhip} from '../src/api/nhip.js';
import {chayCoThu} from '../src/nguyentu.js';
import {makeStrictDB} from './strict-db.mjs';
import {damBaoBang} from '../src/schema.js';

const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
const env={REALM_COMPAT:'1',DB,PHONG:{idFromName:n=>n,get:()=>({fetch:async()=>Response.json({online:1})})}};
await damBaoBang(env);DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'positionuser','fixture','fixture')");
const hero=()=>({name:'PositionHero',lvl:75,exp:0,gold:0,bag:[],equip:{},skills:{},attr:{},viTri:{z:319,x:100,y:100},srv:{vt:{z:319,x:100,y:100,t:Date.now()}}});
const save=h=>DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?) ON CONFLICT(user_id,slot) DO UPDATE SET data=excluded.data').run(JSON.stringify(h));
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data);
const call=(fn,body,method='PUT')=>chayCoThu({env,nd:{id:1,ten:'positionuser'},goc:'nv/0',phuong:method,
  request:new Request('https://local.test/api/nv/0',{method,body:JSON.stringify(body)})},fn);
let failed=0;
async function check(name,fn){try{save(hero());await fn();console.log('PASS',name);}catch(e){failed++;console.error('FAIL',name,e.message);}}

await check('PUT merge cannot move public/private zones or coordinates, or remove the stored position',()=>{
  const h=hero();
  for(const viTri of [{z:319,x:999999,y:-999999},{z:11,x:20,y:20},{z:380,x:1,y:1},null,[],{},undefined]){
    const merged=hopNhat(env,'positionuser',{...h,viTri},h);
    assert.deepEqual(merged.viTri,h.viTri);assert.deepEqual(merged.srv,h.srv);
  }
});
await check('PUT cannot invent a missing position or repair legacy data from client coordinates',()=>{
  for(const old of [undefined,null]){
    const h={...hero(),viTri:old};const merged=hopNhat(env,'positionuser',{...h,viTri:{z:319,x:1,y:1}},h);
    assert.equal(merged.viTri,old);
  }
});
await check('client cannot set or clear the shared-instance flag or move coordinates through PUT',()=>{
  const h=hero(),original=structuredClone(h);
  const shared=hopNhat(env,'positionuser',{...h,viTri:{z:319,x:500,y:500,c:1}},h);
  assert.deepEqual(shared.viTri,h.viTri);assert.deepEqual(h,original);
  const stored={...h,viTri:{...h.viTri,c:1}};
  const normal=hopNhat(env,'positionuser',{...stored,viTri:{z:319,x:500,y:500}},stored);
  assert.deepEqual(normal.viTri,stored.viTri);
  for(const c of ['1',true,{},2])assert.deepEqual(hopNhat(env,'positionuser',{...h,viTri:{...h.viTri,c}},h).viTri,h.viTri);
  assert.deepEqual(hopNhat(env,'positionuser',{...h,viTri:{z:11,x:0,y:0,c:1}},h).viTri,h.viTri);
});
await check('actual PUT preserves the latest server position while saving ordinary UI preferences',async()=>{
  const stale=hero();save({...hero(),viTri:{z:37,x:5000,y:5000}});
  const result=await call(nhanVat,{hero:{...stale,auto:{volume:0.5},viTri:{z:11,x:1,y:1,c:1}}});
  assert.equal(result.status,200);assert.deepEqual(read().viTri,{z:37,x:5000,y:5000});assert.deepEqual(read().auto,{volume:0.5});
});
await check('accepted movement pulse can still establish the next position and PUT cannot overwrite it',async()=>{
  assert.equal((await call(nhip,{o:0,s:{z:11,x:20,y:20}},'POST')).status,200);
  const accepted=read().viTri;assert.deepEqual(accepted,{z:11,x:20,y:20});
  assert.equal((await call(nhanVat,{hero:{...hero(),viTri:{z:319,x:999,y:999}}})).status,200);
  assert.deepEqual(read().viTri,accepted);
});
await check('many pulses at one server time cannot regenerate movement tolerance',async()=>{
  const originalNow=Date.now,now=originalNow();Date.now=()=>now;
  try{
    // This full 800px corridor is clear in the source map, so terrain cannot
    // accidentally make a broken movement-credit implementation look safe.
    save({...hero(),viTri:{z:319,x:1075,y:50},srv:{vt:{z:319,x:1075,y:50,t:now}}});
    for(let i=1;i<=20;i++){const r=await call(nhip,{o:0,s:{z:319,x:1075+i*40,y:50}},'POST'); if(i===1)console.error('DBG p1',r.status,JSON.stringify(await r.json())); assert.equal(r.status,200);}

    assert.equal(read().viTri.x,1475);assert.equal(read().srv.vt.credit,0);
  }finally{Date.now=originalNow;}
});
await check('first pulse with a saved position cannot establish an arbitrary distant movement anchor',async()=>{
  save({...hero(),srv:{}});
  assert.equal((await call(nhip,{o:0,s:{z:319,x:100000,y:100}},'POST')).status,200);
  assert.deepEqual(read().viTri,{z:319,x:100,y:100});
  assert.equal(read().srv.vt.x,100);
  assert.equal((await call(nhip,{o:0,s:{z:319,x:120,y:100}},'POST')).status,200);
  assert.equal(read().viTri.x,120);
});
await check('concurrent pulses retry against the spent movement credit',async()=>{
  const originalNow=Date.now,now=originalNow(),prepare=DB.prepare;
  Date.now=()=>now;
  let snapshots=0,release;
  const gate=new Promise(resolve=>release=resolve);
  const gateTimeout=setTimeout(()=>release(),5000);
  const firstVersions=[];
  DB.prepare=query=>{
    const statement=prepare(query);
    if(query!=='SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?')return statement;
    return {...statement,bind(...values){
      const bound=statement.bind(...values);
      return {...bound,async first(){
        const row=await bound.first();snapshots++;
        if(snapshots<=2){firstVersions.push(row.ver);if(snapshots===2)release();await gate;}
        return row;
      }};
    }};
  };
  try{
    // Both 300px alternatives are clear; neither is rejected by terrain.
    save({...hero(),viTri:{z:319,x:600,y:500},srv:{vt:{z:319,x:600,y:500,t:now,credit:400}}});
    const responses=await Promise.all([900,300].map(x=>call(nhip,{o:0,s:{z:319,x,y:500}},'POST')));
    assert.ok(responses.every(response=>response.status===200));
    const position=read().srv.vt;
    assert.ok(snapshots>=3,'one request must retry after the shared snapshot');
    assert.equal(firstVersions.length,2);assert.equal(firstVersions[0],firstVersions[1]);
    assert.equal(Math.abs(position.x-600),300);
    assert.equal(position.credit,100,'only one of two 300 pixel moves can spend the initial 400');
  }finally{clearTimeout(gateTimeout);DB.prepare=prepare;Date.now=originalNow;}
});
DB.raw.close();process.exitCode=failed?1:0;
