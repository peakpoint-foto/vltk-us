import assert from 'node:assert/strict';
import {issueDrinkStream} from '../src/drink-stream.js';
import {tinhChiso} from '../src/chiso.js';
import {satThuongPvp,satThuongSauHapThu} from '../src/pvp.js';
import {nhip} from '../src/api/nhip.js';
import {tongKim} from '../src/api/tongkim.js';
import {chayCoThu} from '../src/nguyentu.js';
import {makeTkPvpFixture as fixture,requestTkFixture as request,closeTkPvpFixtures} from './tk-pvp-fixture.mjs';
let passed=0;
async function test(name,run){const f=fixture();try{await run(f);passed++;console.log('PASS '+name);}finally{await f.finish();}}
await test('accepted PvP hit commits real character HP and cursor before publishing canonical health',async f=>{
  const before=f.hero(2),expected=satThuongSauHapThu(satThuongPvp(f.socks[0],'',0),tinhChiso(before));
  await f.room.satThuongTK(f.socks[0],f.packet);
  assert.equal(f.hero(2).srv.mau.hp,before.srv.mau.hp-expected);
  assert.equal(f.messages.length,1);assert.equal(f.messages[0].health.hp,f.hero(2).srv.mau.hp);
  assert.equal(f.messages[0].character.cid,f.read(2).id);assert.equal(f.messages[0].character.ver,f.read(2).ver);
  assert.equal(f.messages[0].canonical,1);assert.equal(f.hero(1).srv.tkAttack.streams[f.packet.attack.stream].seq,1);
});
await test('learned and revoked skills use fresh D1 permission instead of cached socket rights',async f=>{
  const h=f.hero(1);h.skills={1055:1};f.write(1,h);const hp=f.hero(2).srv.mau.hp,expected=satThuongPvp({chiso:tinhChiso(h)},'1055',0);
  await f.room.satThuongTK(f.socks[0],{...f.packet,ref:'1055'});assert.equal(f.hero(2).srv.mau.hp,hp-expected);
  const changed=f.hero(1);changed.skills={};f.write(1,changed);f.socks[0].skills={1055:40};const before=[f.read(1),f.read(2)];
  await f.room.satThuongTK(f.socks[0],{...f.packet,ref:'1055',attack:{...f.packet.attack,seq:2}});assert.deepEqual([f.read(1),f.read(2)],before);
});
await test('exact replay and concurrent duplicates have one health effect, one lethal score and one death identity',async f=>{
  const h=f.hero(2);h.srv.mau.hp=1;f.write(2,h);
  const results=await Promise.all([f.room.satThuongTK(f.socks[0],f.packet),f.room.satThuongTK(f.socks[0],f.packet)]);
  const saved=f.read(2),source=f.read(1),dead=f.hero(2);assert.equal(dead.srv.mau.hp,0);assert.ok(dead.srv.chet.id);assert.ok(dead.npcStates[441]);
  assert.equal(f.DB.raw.prepare('SELECT diem_tong FROM tk_tran WHERE id=1').get().diem_tong,10);
  assert.equal(f.DB.raw.prepare('SELECT ha FROM tk_nguoi WHERE ten=? AND tran_id=1').get(f.socks[0].ten).ha,1);
  assert.equal(f.DB.raw.prepare('SELECT chet FROM tk_nguoi WHERE ten=? AND tran_id=1').get(f.socks[1].ten).chet,1);
  assert.equal(f.ph.diem[0],10);assert.equal(f.messages.filter(m=>m.v>0).length,1);
  await f.room.satThuongTK(f.socks[0],f.packet);assert.deepEqual(f.read(2),saved);assert.deepEqual(f.read(1),source);
});
await test('failed ranking write rolls back both rows score death cursor and all publication',async f=>{
  const h=f.hero(2);h.srv.mau.hp=1;f.write(2,h);const before=[f.read(1),f.read(2)];
  f.DB.raw.exec("CREATE TRIGGER tk_rank_fail BEFORE INSERT ON tk_nguoi BEGIN SELECT RAISE(ABORT,'tk ranking rollback'); END");
  await assert.rejects(()=>f.room.satThuongTK(f.socks[0],f.packet),/tk ranking rollback/);
  assert.deepEqual([f.read(1),f.read(2)],before);assert.equal(f.messages.length,0);assert.deepEqual(f.ph.diem,[0,0]);
  assert.equal(f.DB.raw.prepare('SELECT diem_tong FROM tk_tran').get().diem_tong,0);
  f.DB.raw.exec('DROP TRIGGER tk_rank_fail');await f.room.satThuongTK(f.socks[0],f.packet);assert.equal(f.hero(2).srv.mau.hp,0);
});
await test('actual signed target revive wins a paused hit CAS and old hit cannot damage the new life',async f=>{
  const batch=f.DB.batch;let intercepted=false,winner;
  f.DB.batch=async commands=>{
    if(!intercepted){
      intercepted=true;const h=f.hero(2);h.srv.mau.hp=0;h.srv.chet={id:crypto.randomUUID(),luc:Date.now()-9000};f.write(2,h);
      const result=await request(f,2,{kind:'revive',death:h.srv.chet.id,intent:{cid:f.read(2).id,stream:f.streams[2],seq:1,from:380,epoch:h.srv.travelEpoch??0}});
      assert.equal(result.status,200,result.loi);winner=f.read(2);
    }
    return batch(commands);
  };
  const source=f.read(1);await f.room.satThuongTK(f.socks[0],f.packet);
  assert.equal(intercepted,true);assert.deepEqual(f.read(2),winner);assert.deepEqual(f.read(1),source);assert.equal(f.messages.length,0);
});
await test('source dying before the batch cannot retain attack authority',async f=>{
  const batch=f.DB.batch;let intercepted=false;const before=f.read(2);
  f.DB.batch=async commands=>{if(!intercepted){intercepted=true;const h=f.hero(1);h.srv.mau.hp=0;h.srv.chet={id:crypto.randomUUID(),luc:Date.now()};f.write(1,h);}return batch(commands);};
  await f.room.satThuongTK(f.socks[0],f.packet);assert.equal(intercepted,true);assert.deepEqual(f.read(2),before);assert.equal(f.messages.length,0);assert.equal(f.hero(1).srv.tkAttack,undefined);
});
await test('faction changing outside the character version is still guarded by the same batch',async f=>{
  const batch=f.DB.batch;let intercepted=false;const before=[f.read(1),f.read(2)];
  f.DB.batch=async commands=>{if(!intercepted){intercepted=true;f.DB.raw.exec('UPDATE tong_kim SET phe=1 WHERE user_id=1');}return batch(commands);};
  await f.room.satThuongTK(f.socks[0],f.packet);assert.equal(intercepted,true);assert.deepEqual([f.read(1),f.read(2)],before);assert.equal(f.messages.length,0);
});
await test('malformed cursor or server state cannot reset a highwater or drop committed health JSON',async f=>{
  const original=f.hero(1),target=f.hero(2);
  for(const state of [[],false,'bad',{cid:f.read(1).id,epoch:original.srv.travelEpoch??0,streams:[]}]){
    const h=structuredClone(original);h.srv.tkAttack=state;f.write(1,h);const before=[f.read(1),f.read(2)];
    await f.room.satThuongTK(f.socks[0],f.packet);assert.deepEqual([f.read(1),f.read(2)],before);
  }
  f.write(1,original);const malformed=structuredClone(target);malformed.srv=[];f.write(2,malformed);const before=[f.read(1),f.read(2)];
  await f.room.satThuongTK(f.socks[0],f.packet);assert.deepEqual([f.read(1),f.read(2)],before);assert.equal(f.messages.length,0);
});
await test('active match closing during the hit transaction cannot grant damage or kill credit',async f=>{
  const batch=f.DB.batch;let intercepted=false;const before=[f.read(1),f.read(2)];
  f.DB.batch=async commands=>{if(!intercepted){intercepted=true;f.DB.raw.exec('UPDATE tk_tran SET trang_thai=2');}return batch(commands);};
  await f.room.satThuongTK(f.socks[0],f.packet);assert.equal(intercepted,true);assert.deepEqual([f.read(1),f.read(2)],before);assert.equal(f.messages.length,0);
});
await test('old sequence and same-sequence altered payload cannot become another hit',async f=>{
  await f.room.satThuongTK(f.socks[0],f.packet);let before=[f.read(1),f.read(2)];
  await f.room.satThuongTK(f.socks[0],{...f.packet,v:2});assert.deepEqual([f.read(1),f.read(2)],before);
  await f.room.satThuongTK(f.socks[0],{...f.packet,attack:{...f.packet.attack,seq:3}});before=[f.read(1),f.read(2)];
  await f.room.satThuongTK(f.socks[0],f.packet);assert.deepEqual([f.read(1),f.read(2)],before);
});
await test('retired registration cannot replay after bounded cursor pruning',async f=>{
  await f.room.satThuongTK(f.socks[0],f.packet);const h=f.hero(1);let stream;
  for(let i=0;i<8;i++)stream=issueDrinkStream(h,f.read(1).id).stream;f.write(1,h);
  await f.room.satThuongTK(f.socks[0],{...f.packet,attack:{stream,seq:1}});const before=[f.read(1),f.read(2)];
  assert.equal(f.hero(1).srv.tkAttack.streams[f.packet.attack.stream],undefined);
  await f.room.satThuongTK(f.socks[0],f.packet);assert.deepEqual([f.read(1),f.read(2)],before);
});
await test('missing unregistered malformed attack or target fence denies with no mutation',async f=>{
  const before=[f.read(1),f.read(2)];
  for(const patch of [{attack:undefined},{target:undefined},{attack:{stream:crypto.randomUUID(),seq:1}},{attack:{...f.packet.attack,seq:0}},{target:{...f.packet.target,epoch:999}},{target:{...f.packet.target,cid:999}},{ref:'2222'},{v:999999999}]){
    await f.room.satThuongTK(f.socks[0],{...f.packet,...patch});assert.deepEqual([f.read(1),f.read(2)],before);
  }
  assert.equal(f.messages.length,0);
});
await test('stale pulse health cannot undo a committed hit; matching stamp retains legacy report rules',async f=>{
  await f.room.satThuongTK(f.socks[0],f.packet);const h=f.hero(2),health=structuredClone(h.srv.mau),point=h.viTri;
  const body={s:{z:380,x:point.x,y:point.y,hp:100,mp:100},frame:{cid:f.read(2).id,epoch:h.srv.travelEpoch??0}};
  const stale=await request(f,2,body,nhip);assert.equal(stale.status,200);assert.deepEqual(f.hero(2).srv.mau,health);assert.equal(stale.nhipBo.hp.stamp,h.srv.tkHealth.stamp);
  const valid=await request(f,2,{...body,healthStamp:h.srv.tkHealth.stamp},nhip);assert.equal(valid.status,200);assert.ok(f.hero(2).srv.mau.hp>=health.hp);
});
await test('already-started old heartbeat loses CAS to hit then replays with stale health stamp',async f=>{
  const batch=f.DB.batch;let intercepted=false,winner;const h=f.hero(2);
  f.DB.batch=async commands=>{if(!intercepted&&commands.some(command=>/^UPDATE characters SET data/.test(command._sql))){
    intercepted=true;await f.room.satThuongTK(f.socks[0],f.packet);winner=structuredClone(f.hero(2).srv.mau);
  }return batch(commands);};
  const result=await request(f,2,{s:{z:380,x:h.viTri.x,y:h.viTri.y,hp:100,mp:100},frame:{cid:f.read(2).id,epoch:h.srv.travelEpoch??0}},nhip);
  assert.equal(intercepted,true);assert.equal(result.status,200);assert.deepEqual(f.hero(2).srv.mau,winner);assert.ok(result.nhipBo.hp.stamp);
});
await test('score save deltas do not overwrite or double-count a concurrently committed lethal hit',async f=>{
  f.ph.diem[0]=5;const batch=f.DB.batch;let release,captured,held=false;
  const gate=new Promise(resolve=>release=resolve),seen=new Promise(resolve=>captured=resolve);
  f.DB.batch=async commands=>{if(!held&&commands.some(command=>command._sql.startsWith('INSERT INTO tk_score_writes'))){held=true;captured();await gate;}return batch(commands);};
  const saving=f.room.luuDiemTK(f.ph);try{await seen;const h=f.hero(2);h.srv.mau.hp=1;f.write(2,h);await f.room.satThuongTK(f.socks[0],f.packet);}finally{release();}
  await saving;await f.room.luuDiemTK(f.ph);
  assert.equal(f.DB.raw.prepare('SELECT diem_tong FROM tk_tran').get().diem_tong,15);assert.equal(f.ph.diem[0],15);assert.equal(f.ph.persistedDiem[0],15);
});
await test('score commit then lost ACK reconciles its durable receipt without adding the delta twice',async f=>{
  f.ph.diem[0]=5;const batch=f.DB.batch;let lost=false;
  f.DB.batch=async commands=>{const result=await batch(commands);if(!lost&&commands.some(command=>command._sql.startsWith('INSERT INTO tk_score_writes'))){lost=true;throw Error('score ACK lost after commit');}return result;};
  assert.equal(await f.room.luuDiemTK(f.ph),false);assert.equal(lost,true);assert.equal(f.ph.persistedDiem[0],0);
  assert.equal(f.DB.raw.prepare('SELECT diem_tong FROM tk_tran').get().diem_tong,5);assert.equal(f.DB.raw.prepare('SELECT COUNT(*) n FROM tk_score_writes').get().n,1);
  assert.equal(await f.room.luuDiemTK(f.ph),true);assert.equal(f.ph.persistedDiem[0],5);assert.equal(f.DB.raw.prepare('SELECT diem_tong FROM tk_tran').get().diem_tong,5);
  f.ph.diem[0]+=3;assert.equal(await f.room.luuDiemTK(f.ph),true);assert.equal(f.DB.raw.prepare('SELECT diem_tong FROM tk_tran').get().diem_tong,8);
});
await test('match close cannot overwrite a lethal hit committed before its JavaScript acknowledgement',async f=>{
  const h=f.hero(2);h.srv.mau.hp=1;f.write(2,h);const batch=f.DB.batch;let held=false,release,captured;
  const gate=new Promise(resolve=>release=resolve),seen=new Promise(resolve=>captured=resolve);
  f.DB.batch=async commands=>{const result=await batch(commands);if(!held&&commands.some(command=>/^UPDATE characters SET data/.test(command._sql))){held=true;captured();await gate;}return result;};
  const hit=f.room.satThuongTK(f.socks[0],f.packet);
  try{await seen;assert.equal(f.ph.diem[0],0);assert.equal(await f.room.ketThucTK(f.ph,0),true);assert.equal(f.ph.diem[0],10);}finally{release();}
  await hit;assert.equal(f.DB.raw.prepare('SELECT diem_tong FROM tk_tran').get().diem_tong,10);assert.equal(f.ph.diem[0],10);
  assert.equal(f.DB.raw.prepare('SELECT ha FROM tk_nguoi WHERE ten=?').get(f.socks[0].ten).ha,1);
});
await test('closing drains newer RAM deltas after reconciling an older lost score acknowledgement',async f=>{
  f.ph.diem[0]=5;const batch=f.DB.batch;let lost=false;
  f.DB.batch=async commands=>{const result=await batch(commands);if(!lost&&commands.some(command=>command._sql.startsWith('INSERT INTO tk_score_writes'))){lost=true;throw Error('score ACK lost');}return result;};
  assert.equal(await f.room.luuDiemTK(f.ph),false);f.ph.diem[0]+=3;
  assert.equal(await f.room.ketThucTK(f.ph,0),true);const row=f.DB.raw.prepare('SELECT trang_thai,diem_tong FROM tk_tran').get();
  assert.equal(row.trang_thai,2);assert.equal(row.diem_tong,8);assert.equal(f.ph.diem[0],8);
});
for(const when of ['before','after'])await test('old finisher paused '+when+' score commit cannot close a replacement match',async f=>{
  f.ph.diem[0]=5;const batch=f.DB.batch;let held=false,release,captured;
  const gate=new Promise(resolve=>release=resolve),seen=new Promise(resolve=>captured=resolve);
  f.DB.batch=async commands=>{
    if(!held&&commands.some(command=>command._sql.startsWith('INSERT INTO tk_score_writes'))){held=true;if(when==='after'){const result=await batch(commands);captured();await gate;return result;}captured();await gate;}
    return batch(commands);
  };
  const finish=f.room.ketThucTK(f.ph,0);let snapshot;
  try{
    await seen;f.DB.raw.exec("UPDATE tk_tran SET trang_thai=2 WHERE id=1; INSERT INTO tk_tran(id,bai,bd,han,trang_thai) VALUES(2,380,datetime('now'),1800,1)");
    await f.room.vaoPhongTK(f.socks[0]);snapshot={id:f.ph.tranId,ket:f.ph.ket,pha:f.ph.pha,diem:[...f.ph.diem],finishing:f.ph.finishing,finishJob:f.ph.finishJob};
  }finally{release();}
  assert.equal(await finish,false);assert.equal(f.DB.raw.prepare('SELECT trang_thai FROM tk_tran WHERE id=2').get().trang_thai,1);
  assert.deepEqual({id:f.ph.tranId,ket:f.ph.ket,pha:f.ph.pha,diem:[...f.ph.diem],finishing:f.ph.finishing,finishJob:f.ph.finishJob},snapshot);
});
await test('HTTP close retries a score race and cannot overwrite a committed lethal credit',async f=>{
  const h=f.hero(2);h.srv.mau.hp=1;f.write(2,h);const prepare=f.DB.prepare;let injected=false;
  f.DB.prepare=sql=>{
    const statement=prepare(sql);if(!sql.startsWith('UPDATE tk_tran SET trang_thai = 2,'))return statement;
    return {bind:(...args)=>{const bound=statement.bind(...args);return {run:async()=>{if(!injected){injected=true;await f.room.satThuongTK(f.socks[0],f.packet);}return bound.run();}};}};
  };
  const response=await chayCoThu({ctx:f.ctx,env:{DB:f.DB},nd:{id:1,ten:'tkpvpA',admin:1},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,viec:'ketTran'})})},tongKim);
  assert.equal(injected,true);assert.equal(response.status,200,await response.clone().text());assert.equal(f.DB.raw.prepare('SELECT diem_tong FROM tk_tran').get().diem_tong,10);
  assert.equal(f.DB.raw.prepare('SELECT ha FROM tk_nguoi WHERE ten=?').get(f.socks[0].ten).ha,1);
});
await test('nonadmin close aliases cannot overwrite server points',async f=>{
  const before=[f.read(1),f.read(2)];
  for(const viec of ['ketTran','huyTran','ket']){
    const response=await chayCoThu({env:{DB:f.DB},nd:{id:1,ten:'tkpvpA'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,viec,diemTong:999999,test:1})})},tongKim);
    assert.equal(response.status,403);assert.deepEqual([f.read(1),f.read(2)],before);
  }
  assert.equal(f.DB.raw.prepare('SELECT trang_thai FROM tk_tran').get().trang_thai,1);
});
closeTkPvpFixtures();
console.log(`All ${passed} durable TK PvP groups passed`);
