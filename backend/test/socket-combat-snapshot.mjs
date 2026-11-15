import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {Phong} from '../src/phong/index.js';
import {tinhChiso} from '../src/chiso.js';
import {QUAI_CHUNG} from '../src/phong/quai-chung.js';
import {chieuChuaHoc,satThuongPvp} from '../src/pvp.js';

const db=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
db.raw.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(1,?,?,?)').run('snapshot','fixture','fixture');
const original={name:'SnapshotHero',lvl:75,fac:1,bag:[],equip:{},skills:{11:3},attr:{str:500},viTri:{z:319,x:1,y:1}};
db.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(original));
const save=hero=>db.raw.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').run(JSON.stringify(hero));
const room=new Phong({}, {DB:db,REALM_COMPAT:'1'}),sock={uid:1,tk:'snapshot',roomZone:319,ws:{send(){}}};
let failed=0;
async function test(name,fn){
  save(original);delete sock.closed;delete sock.characterId;delete sock.ten;
  await room.vaoWS(sock,{o:0,zone:319});
  try{await fn();console.log('PASS '+name);}catch(error){failed++;console.error('FAIL '+name,error.message);}
}
try{
  await test('same socket uses current server attributes and skill permissions',async()=>{
    const updated={...original,lvl:76,fac:2,attr:{str:0},skills:{12:1}};
    save(updated);assert.equal(await room.dungBaiWS(sock),true);
    assert.deepEqual(sock.chiso,tinhChiso(updated));assert.deepEqual(sock.skills,updated.skills);
    assert.equal(sock.lvl,76);assert.equal(sock.fac,2);
    assert.equal(chieuChuaHoc(sock,11),true);assert.equal(chieuChuaHoc(sock,12),false);
    assert.equal(satThuongPvp(sock,'',0),2,'removed attributes cannot retain old damage');
  });
  await test('QC damage uses the refreshed row instead of the join snapshot',async()=>{
    save({...original,attr:{str:0}});assert.equal(await room.dungBaiWS(sock),true);
    const q=QUAI_CHUNG.lay(room,319);q.mobs.set(1,{u:1,tpl:588,lvl:75,se:0,hpMax:10000,hp:10000,x:1,y:1,ta:0,eliteSlot:0,dmg:new Map()});q.eliteSlots[0]=0;
    QUAI_CHUNG.dam(room,sock,319,{d:[[1,1]]});
    assert.equal(q.mobs.get(1).hp,9998);
  });
  await test('removed optional combat fields clear previous permissions',async()=>{
    const cleared={...original};
    for(const field of ['skills','fac','lvl','attr'])delete cleared[field];
    save(cleared);assert.equal(await room.dungBaiWS(sock),true);
    assert.deepEqual(sock.skills,{});assert.equal(sock.fac,null);assert.equal(sock.lvl,1);
    assert.equal(chieuChuaHoc(sock,11),true);assert.equal(satThuongPvp(sock,'',0),2);
  });
  await test('invalid identity and malformed data never replace socket combat rights',async()=>{
    const before={chiso:structuredClone(sock.chiso),skills:structuredClone(sock.skills),fac:sock.fac,lvl:sock.lvl};
    for(const updated of [{...original,name:'OtherHero'},{...original,name:null},{...original,viTri:{z:37}},{...original,skills:{99:99},lvl:999}]){
      save(updated);
      if(updated.lvl===999)sock.characterId++;
      assert.equal(await room.dungBaiWS(sock),false);
      assert.deepEqual({chiso:sock.chiso,skills:sock.skills,fac:sock.fac,lvl:sock.lvl},before);
    }
    db.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run('{broken');
    assert.equal(await room.dungBaiWS(sock),false);
    assert.deepEqual(sock.chiso,before.chiso);
    save(original);sock.characterId=db.raw.prepare('SELECT id FROM characters WHERE user_id=1').get().id;
    sock.roomZone=37;assert.equal(await room.dungBaiWS(sock),false);sock.roomZone=319;
    sock.uid=999;assert.equal(await room.dungBaiWS(sock),false);sock.uid=1;
    sock.o=2;assert.equal(await room.dungBaiWS(sock),false);sock.o=0;
    assert.deepEqual(sock.chiso,before.chiso);
  });
  await test('valid refresh uses one existing read and DB failure cannot authorize',async()=>{
    const prepare=db.prepare;let reads=0;
    db.prepare=sql=>{reads++;return prepare(sql);};
    try{assert.equal(await room.dungBaiWS(sock),true);assert.equal(reads,1);}
    finally{db.prepare=prepare;}
    const before=structuredClone(sock.chiso);
    db.prepare=()=>{throw Error('character unavailable');};
    try{assert.equal(await room.dungBaiWS(sock),false);assert.deepEqual(sock.chiso,before);}
    finally{db.prepare=prepare;}
  });
  await test('socket closing while the row loads cannot refresh combat rights',async()=>{
    save({...original,attr:{str:0}});
    const before=structuredClone(sock.chiso),prepare=db.prepare;
    db.prepare=sql=>{const statement=prepare(sql);return {bind:(...values)=>{const bound=statement.bind(...values);return {first:async()=>{const result=await bound.first();sock.closed=true;return result;}};}};};
    try{assert.equal(await room.dungBaiWS(sock),false);assert.deepEqual(sock.chiso,before);}
    finally{db.prepare=prepare;}
  });
  await test('delayed idle validation cannot overwrite a newer message snapshot',async()=>{
    const prepare=db.prepare;let first=true,release,markCaptured;
    const blocked=new Promise(resolve=>release=resolve);
    const captured=new Promise(resolve=>markCaptured=resolve);
    db.prepare=sql=>{const statement=prepare(sql);return {bind:(...values)=>{const bound=statement.bind(...values);return {first:async()=>{
      const result=await bound.first();
      if(first){first=false;markCaptured();await blocked;}
      return result;
    }};}};};
    let idle;
    try{
      idle=room.dungBaiWS(sock,false);
      await captured;
      save({...original,attr:{str:0}});
      assert.equal(await room.dungBaiWS(sock),true);assert.equal(satThuongPvp(sock,'',0),2);
      release();assert.equal(await idle,true);
      assert.equal(satThuongPvp(sock,'',0),2,'idle validation must not restore older combat fields');
    }finally{release();if(idle)await idle;db.prepare=prepare;}
  });
}finally{db.raw.close();}
if(failed)throw Error(failed+' socket combat snapshot checks failed');
