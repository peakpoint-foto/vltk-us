import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {nhip} from '../src/api/nhip.js';
import {Phong} from '../src/phong/index.js';
import {chayCoThu} from '../src/nguyentu.js';
import {damBaoBang} from '../src/schema.js';
const db=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),rooms=new Map(),calls=[];
const env={DB:db,PHONG:{idFromName:n=>n,get:id=>({fetch:async(url,init)=>{
  const body=JSON.parse(init.body);calls.push({path:new URL(url).pathname,body});
  if(!rooms.has(id))rooms.set(id,new Phong({},env));
  return rooms.get(id).fetch(new Request(url,init));
}})}};
const realNow=Date.now,now=realNow();Date.now=()=>now;
await damBaoBang(env);
for(const id of [1,2])db.raw.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(?,?,?,?)').run(id,'presence'+id,'fixture','fixture');
const hero=id=>({name:id===1?'MoverHero':'ObserverHero',lvl:75,exp:0,gold:0,bag:[],equip:{},attr:{},skills:{},viTri:{z:319,x:100,y:100},srv:{vt:{z:319,x:100,y:100,t:now,credit:400}}});
const save=(id,h)=>db.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?) ON CONFLICT(user_id,slot) DO UPDATE SET data=excluded.data').run(id,JSON.stringify(h));
const read=id=>JSON.parse(db.raw.prepare('SELECT data FROM characters WHERE user_id=?').get(id).data);
const pulse=(id,s)=>chayCoThu({env,nd:{id,ten:'presence'+id},request:new Request('https://presence.test/api/nhip',{method:'POST',body:JSON.stringify({o:0,s})})},nhip);
const observed=async()=>{
  const response=await pulse(2,{z:319,x:100,y:100});assert.equal(response.status,200);
  return (await response.json()).ai.find(entry=>['MoverHero','presence1'].includes(entry.ten));
};
let failures=0;
async function test(name,fn){rooms.clear();calls.length=0;save(1,hero(1));save(2,hero(2));try{await fn();console.log('PASS '+name);}catch(error){failures++;console.error('FAIL '+name,error.message);}}
try{
  await test('observer sees the committed correction instead of forged coordinates or aliases',async()=>{
    assert.equal((await pulse(1,{z:319,zone:37,x:100000,y:100,dir:3,act:'run'})).status,200);
    assert.equal(read(1).viTri.x,100);
    const frame=await observed();assert.ok(frame);assert.equal(frame.s.x,100);assert.equal(frame.s.y,100);
    assert.equal(frame.s.z,319);assert.equal(frame.s.zone,undefined);assert.equal(frame.ten,'MoverHero');assert.equal(frame.s.dir,3);
  });
  await test('failed character commit cannot publish its proposed position',async()=>{
    await pulse(1,{z:319,x:100,y:100});const before=structuredClone(rooms.get('zone-319').nguoi);
    db.raw.exec("CREATE TRIGGER fail_presence_save BEFORE UPDATE OF data ON characters WHEN OLD.user_id=1 BEGIN SELECT RAISE(ABORT,'presence fixture save failed'); END");
    try{await assert.rejects(()=>pulse(1,{z:319,x:200,y:100}),/presence fixture save failed/);}
    finally{db.raw.exec('DROP TRIGGER fail_presence_save');}
    assert.deepEqual(rooms.get('zone-319').nguoi,before);assert.equal(read(1).viTri.x,100);
  });
  await test('CAS retry publishes only the final position without repeating the source phase',async()=>{
    const batch=db.batch;let injected=false;
    db.batch=async statements=>{
      if(!injected&&statements.some(statement=>statement._sql.startsWith('UPDATE characters SET data = ?'))){
        injected=true;save(1,{...hero(1),viTri:{z:319,x:0,y:100},srv:{vt:{z:319,x:0,y:100,t:now,credit:0}}});
      }
      return batch(statements);
    };
    try{assert.equal((await pulse(1,{z:319,x:500,y:100})).status,200);}
    finally{db.batch=batch;}
    assert.equal(injected,true);assert.equal(read(1).viTri.x,0);
    assert.equal(calls.filter(call=>call.path==='/nhip'&&call.body.uid===1).length,1);
    assert.equal((await observed()).s.x,0);
  });
  await test('missing saved coordinates cannot be invented from malformed client state',async()=>{
    save(1,{...hero(1),viTri:{z:319},srv:{}});
    assert.equal((await pulse(1,{z:319,x:'NaN',y:1e99,dir:2})).status,200);
    assert.equal(await observed(),undefined);
  });
  await test('internal committed frames cannot regress a known character incarnation or version',async()=>{
    const room=new Phong({},env),cid=db.raw.prepare('SELECT id FROM characters WHERE user_id=1').get().id;
    const frame=(characterId,ver,ten,x)=>({uid:1,o:0,characterId,ver,ten,zone:319,s:{z:319,x,y:100}});
    const send=body=>room.fetch(new Request('https://room/hien-dien',{method:'POST',body:JSON.stringify(body)}));
    assert.equal((await send(frame(cid,5,'MoverHero',100))).status,200);
    await send(frame(cid,4,'MoverHero',999));assert.equal(room.nguoi.get('MoverHero').s.x,100);
    await send(frame(cid+1,0,'NewHero',200));assert.equal(room.nguoi.has('MoverHero'),false);
    await send(frame(cid,99,'MoverHero',999));assert.equal(room.nguoi.has('MoverHero'),false);assert.equal(room.nguoi.get('NewHero').s.x,200);
  });
}finally{Date.now=realNow;db.raw.close();}
if(failures)throw Error(failures+' committed presence checks failed');
