import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {damBaoBang} from '../src/schema.js';
import {chayCoThu} from '../src/nguyentu.js';
import {nhip} from '../src/api/nhip.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
const env={REALM_COMPAT:'1',DB,PHONG:{idFromName:n=>n,get:()=>({fetch:async()=>Response.json({online:1})})}};
await damBaoBang(env);DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'geometry','fixture','fixture')");
const oldNow=Date.now,now=oldNow();Date.now=()=>now;
const save=(credit)=>DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?) ON CONFLICT(user_id,slot) DO UPDATE SET data=excluded.data').run(JSON.stringify({name:'GeometryHero',lvl:75,exp:0,gold:0,bag:[],equip:{},skills:{},attr:{},viTri:{z:2,x:2148,y:1746},srv:{vt:{z:2,x:2148,y:1746,t:now,credit}}}));
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters').get().data);
const call=(x,y)=>chayCoThu({env,nd:{id:1,ten:'geometry'},request:new Request('https://local.test/api/nhip',{method:'POST',body:JSON.stringify({o:0,s:{z:2,x,y}})})},nhip);
let failures=0;
async function check(name,fn){try{await fn();console.log('PASS',name);}catch(error){failures++;console.error('FAIL',name,error.message);}}
try{
  await check('real pulse cannot land in a blocked cell even when it has speed credit',async()=>{
    save(400);assert.equal((await call(2172,1746)).status,200);assert.deepEqual(read().viTri,{z:2,x:2148,y:1746});
  });
  await check('real pulse charges a feasible detour rather than the straight line through a wall',async()=>{
    save(96);assert.equal((await call(2196,1746)).status,200);assert.deepEqual(read().viTri,{z:2,x:2196,y:1746});
    assert.equal(read().srv.vt.credit,0);assert.equal((await call(2148,1746)).status,200);assert.deepEqual(read().viTri,{z:2,x:2196,y:1746});
  });
  await check('unproven detour budget retains the old position without adding a cheat strike',async()=>{
    save(48);assert.equal((await call(2196,1746)).status,200);const h=read();assert.deepEqual(h.viTri,{z:2,x:2148,y:1746});assert.equal(h.srv.vtVi??0,0);assert.equal(h.srv.vt.credit,48);
  });
  await check('real pulse uses the client logical y scale when spending movement credit',async()=>{
    save(20);assert.equal((await call(2148,1734)).status,200);assert.deepEqual(read().viTri,{z:2,x:2148,y:1746});
  });
  await check('invalid saved legacy anchors cannot be repaired by client coordinates or add cheat strikes',async()=>{
    for(const [x,y] of [[2172,1746],[-100,1746],[100000,1746]]){
      save(400);const h=read();h.viTri={z:2,x,y};Object.assign(h.srv.vt,{x,y});
      DB.raw.prepare('UPDATE characters SET data=?').run(JSON.stringify(h));
      const response=await call(2196,1746);
      assert.equal(response.status,x<0?409:200);
      if(x<0)assert.equal((await response.json()).ma,'can-khoi-tao-vi-tri');
      const held=read();
      assert.deepEqual(held.viTri,{z:2,x,y});assert.equal(held.srv.vtVi??0,0);
    }
  });
}finally{Date.now=oldNow;DB.raw.close();}
process.exitCode=failures?1:0;
