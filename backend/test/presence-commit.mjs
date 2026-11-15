import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {nhip} from '../src/api/nhip.js';
import {Phong} from '../src/phong/index.js';
import {chayCoThu} from '../src/nguyentu.js';
import {damBaoBang} from '../src/schema.js';
import {tradeSnapshot} from '../src/trade-contract.js';
const db=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),rooms=new Map(),calls=[];
let failProjection=false;
const env={REALM_COMPAT:'1',DB:db,PHONG:{idFromName:n=>n,get:id=>({fetch:async(url,init)=>{
  const body=JSON.parse(init.body);calls.push({path:new URL(url).pathname,body});
  if(failProjection&&new URL(url).pathname==='/hien-dien')return new Response('',{status:503});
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
async function test(name,fn){rooms.clear();calls.length=0;failProjection=false;save(1,hero(1));save(2,hero(2));try{await fn();console.log('PASS '+name);}catch(error){failures++;console.error('FAIL '+name,error.message);}}
try{
  await test('observer sees the committed correction instead of forged coordinates or aliases',async()=>{
    assert.equal((await pulse(1,{z:319,zone:37,x:100000,y:100,dir:3,act:'run'})).status,200);
    assert.equal(read(1).viTri.x,100);
    const frame=await observed();assert.ok(frame);assert.equal(frame.s.x,100);assert.equal(frame.s.y,100);
    assert.equal(frame.s.z,319);assert.equal(frame.s.zone,undefined);assert.equal(frame.ten,'MoverHero');assert.equal(frame.s.dir,3);
    assert.ok(calls.filter(call=>call.path==='/nhip').every(call=>call.body.s===undefined),'uncommitted client coordinates never reach the source phase');
  });
  await test('failed character commit cannot publish its proposed position',async()=>{
    await pulse(1,{z:319,x:100,y:100});const before=structuredClone(rooms.get('zone-319').nguoi);
    db.raw.exec("CREATE TRIGGER fail_presence_save BEFORE UPDATE OF data ON characters WHEN OLD.user_id=1 BEGIN SELECT RAISE(ABORT,'presence fixture save failed'); END");
    try{await assert.rejects(()=>pulse(1,{z:319,x:120,y:100}),/presence fixture save failed/);}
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
    // Anchor now requires a finite x/y, so the pulse is refused instead of run
    // with an invented position; either way nothing may be observed.
    assert.equal((await pulse(1,{z:319,x:'NaN',y:1e99,dir:2})).status,409);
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
  await test('projection failure cannot turn a committed reward into a replayable failed pulse',async()=>{
    await pulse(1,{z:319,x:100,y:100});
    const cid=db.raw.prepare('SELECT id FROM characters WHERE user_id=1').get().id;
    db.raw.prepare('INSERT OR REPLACE INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,1,0,?,319,7,?,0)').run('presence-earned',cid,JSON.stringify({kind:'qcKq',tin:[]}));
    failProjection=true;const logger=console.error,logs=[];console.error=(...args)=>logs.push(args.join(' '));
    try{
      const response=await pulse(1,{z:319,x:120,y:100});assert.equal(response.status,200);
      assert.equal((await response.json()).dongBoViTri,0);assert.ok(logs.includes('presence-sync-failed'));
    }finally{console.error=logger;failProjection=false;}
    assert.equal(read(1).exp,7);assert.equal(db.raw.prepare('SELECT claimed FROM room_rewards WHERE id=?').get('presence-earned').claimed,1);
    assert.equal((await pulse(1,{z:319,x:120,y:100})).status,200);assert.equal(read(1).exp,7);
    assert.equal((await observed()).s.x,120);
  });
  await test('rejoining a socket cannot erase the committed version watermark',async()=>{
    const room=new Phong({},env),cid=db.raw.prepare('SELECT id FROM characters WHERE user_id=1').get().id;
    db.raw.prepare('UPDATE characters SET ver=5 WHERE user_id=1').run();
    const frame=ver=>({uid:1,o:0,characterId:cid,ver,ten:'MoverHero',zone:319,s:{z:319,x:ver===5?100:999,y:100}});
    const send=body=>room.fetch(new Request('https://room/hien-dien',{method:'POST',body:JSON.stringify(body)}));
    await send(frame(5));
    assert.equal(await room.vaoWS({uid:1,roomZone:319},{o:0,zone:319}),true);
    await send(frame(4));assert.equal(room.nguoi.get('MoverHero').s.x,100);
  });
  await test('an old delayed socket join cannot reintroduce a replaced character',async()=>{
    const room=new Phong({},env),prepare=db.prepare;let release,ready;
    const held=new Promise(resolve=>release=resolve),captured=new Promise(resolve=>ready=resolve);
    db.prepare=sql=>{const statement=prepare(sql);return {bind:(...values)=>{const bound=statement.bind(...values);return {first:async()=>{const row=await bound.first();ready();await held;return row;}};}};};
    const task=room.vaoWS({uid:1,roomZone:319},{o:0,zone:319});await captured;
    try{
      db.raw.prepare('DELETE FROM characters WHERE user_id=1').run();save(1,{...hero(1),name:'NewHero'});
      const cid=db.raw.prepare('SELECT id FROM characters WHERE user_id=1').get().id;
      await room.fetch(new Request('https://room/hien-dien',{method:'POST',body:JSON.stringify({uid:1,o:0,characterId:cid,ver:0,ten:'NewHero',zone:319,s:{z:319,x:100,y:100}})}));
      release();assert.equal(await task,false);assert.equal(room.nguoi.has('MoverHero'),false);
    }finally{release();await task;db.prepare=prepare;}
  });
  await test('client trail coordinates cannot bypass the committed position through a room consumer',async()=>{
    await pulse(1,{z:319,x:100000,y:100,tr:[[1,100000,100,3,'run',4,1,0,999999,100,1]]});
    assert.deepEqual(rooms.get('zone-319').viTriNguoiVD('MoverHero'),[100,100]);
  });
  await test('actual client interpolation consumes the canonical response instead of forged trail history',async()=>{
    const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');let World;
    try{Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>null}});({World}=await import('../../src/game/world.js'));}
    finally{if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor);else delete globalThis.localStorage;}
    await pulse(1,{z:319,x:100000,y:100,tr:[[1,100000,100,3,'run',4,1,0]],pt:[{tr:[[1,888888,100]]}]});
    const response=await pulse(2,{z:319,x:100,y:100});const packet=await response.json();
    const view={time:1,others:new Map(),ptKhac:new Map(),P:{jx:{look:()=>({})}},campPhai:()=>null,_moc:World.prototype._moc};
    World.prototype.setOthers.call(view,packet.ai);
    assert.ok(view.others.has('MoverHero'),'real client must recognize the projected actor');
    const actor=view.others.get('MoverHero');assert.equal(actor.x,100);assert.equal(actor.buf.at(-1).x,100);
    assert.equal(view.ptKhac.size,0,'raw clone arrays cannot relabel the main actor as a clone');
  });
  await test('committed interpolation history stays bounded and ignores the client clock and path',async()=>{
    for(let step=1;step<=8;step++)await pulse(1,{z:319,x:100+step*5,y:100,tr:[[1e15,999999,999999,3,'run',0,1,0,999999,999999,5]]});
    const trail=rooms.get('zone-319').nguoi.get('MoverHero').s.tr;
    assert.equal(trail.length,4);assert.deepEqual(trail.map(frame=>frame[1]),[125,130,135,140]);
    assert.ok(trail.every((frame,index)=>frame.length===8&&frame[0]<1e15&&(!index||frame[0]>trail[index-1][0])));
  });
  await test('trade metadata and character identity remain distinct in the shared snapshot',async()=>{
    const before=await tradeSnapshot(env,1,0),row=db.raw.prepare('SELECT id,ver FROM characters WHERE user_id=1').get();
    assert.equal(before.characterId,row.id);assert.equal(before.characterVersion,row.ver);assert.equal(before.gd.id,undefined);
    db.raw.prepare('INSERT INTO giao_dich(id,a_user,b_user,a_ten,b_ten,a_slot,b_slot) VALUES(123,1,2,?,?,0,0)').run('MoverHero','ObserverHero');
    try{
      const snapshot=await tradeSnapshot(env,1,0);assert.equal(snapshot.gd.id,123);assert.equal(snapshot.characterId,row.id);
      assert.equal(snapshot.hero.name,'MoverHero');assert.equal((await pulse(1,{z:319,x:150,y:100})).status,200);
      assert.equal((await observed()).s.x,150);
    }finally{db.raw.prepare('DELETE FROM giao_dich WHERE id=123').run();}
  });
  await test('malformed internal frames cannot create presence or ordering state',async()=>{
    const room=new Phong({},env),valid={uid:1,o:0,characterId:1,ver:0,ten:'MoverHero',zone:319,s:null};
    for(const frame of [null,[],{},...[
      {uid:0},{o:3},{characterId:0},{ver:-1},{ten:''},{zone:99999},{s:[]},
      {s:{z:319,x:'100',y:100}},{s:{z:37,x:100,y:100}}
    ].map(change=>({...valid,...change}))]){
      assert.equal((await room.fetch(new Request('https://room/hien-dien',{method:'POST',body:JSON.stringify(frame)}))).status,400);
      assert.equal(room.nguoi.size,0);
    }
  });
}finally{Date.now=realNow;db.raw.close();}
if(failures)throw Error(failures+' committed presence checks failed');
