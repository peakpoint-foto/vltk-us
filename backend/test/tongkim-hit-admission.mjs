import assert from 'node:assert/strict';
import {makeTkPvpFixture,closeTkPvpFixtures} from './tk-pvp-fixture.mjs';
import {tinhChiso} from '../src/chiso.js';
import {satThuongPvp,satThuongSauHapThu} from '../src/pvp.js';
let passed=0;
async function test(name,run){const f=makeTkPvpFixture();try{await run(f);passed++;console.log('PASS '+name);}finally{await f.finish();}}
const markDead=(f,uid)=>{const h=f.hero(uid);h.srv.mau.hp=0;h.srv.chet={id:crypto.randomUUID(),luc:Date.now()};f.write(uid,h);};
for(const [name,setup,patch] of [
  ['unlearned skill',()=>{},{ref:'2222'}],
  ['exaggerated damage',()=>{},{v:99999999}],
  ['missing target socket',f=>f.room.socks.delete(f.socks[1]),{}],
  ['dead target D1',f=>markDead(f,2),{}],
  ['missing attacker D1',f=>f.DB.raw.exec('DELETE FROM characters WHERE user_id=1'),{}],
  ['dead attacker D1',f=>markDead(f,1),{}],
  ['same faction D1',f=>f.DB.raw.exec('UPDATE tong_kim SET phe=0 WHERE user_id=2'),{}],
  ['changed character identity',f=>{const h=f.hero(1);h.name='Replacement';f.write(1,h);},{}],
  ['exhausted damage budget',f=>{f.socks[0].gh={t:Date.now()+10000,tok:0};},{}],
  ['ended match',f=>{f.ph.ket=1;},{}],
])await test('rejected '+name+' sends no damage or status effect',async f=>{
  setup(f);const before=[f.read(1),f.read(2)];
  await f.room.satThuongTK(f.socks[0],{...f.packet,st:{cg:999,doc:[999999,27,1]},...patch});
  assert.deepEqual(f.messages,[]);assert.deepEqual([f.read(1),f.read(2)],before);assert.deepEqual(f.ph.diem,[0,0]);
});
await test('accepted packet forwards committed canonical damage, not the client claim or a second guard input',async f=>{
  const before=f.hero(2),expected=satThuongSauHapThu(satThuongPvp({chiso:tinhChiso(f.hero(1))},'',0),tinhChiso(before));
  await f.room.satThuongTK(f.socks[0],f.packet);
  assert.equal(f.hero(2).srv.mau.hp,before.srv.mau.hp-expected);assert.equal(f.messages.length,1);
  assert.equal(f.messages[0].v,expected);assert.equal(f.messages[0].canonical,1);assert.equal(f.messages[0].health.hp,f.hero(2).srv.mau.hp);
});
await test('fresh D1 stats replace missing or forged socket damage and absorption caches',async f=>{
  const before=f.hero(2),expected=satThuongPvp({chiso:tinhChiso(f.hero(1))},'',0);
  f.socks[0].chiso=null;f.socks[1].chiso={sorb:999999,sorbPct:100};await f.room.satThuongTK(f.socks[0],f.packet);
  assert.equal(f.hero(2).srv.mau.hp,before.srv.mau.hp-expected);assert.equal(f.messages[0].v,expected);
});
await test('lethal hit scores once; replay is readonly and a fresh corpse hit does not relay',async f=>{
  const h=f.hero(2);h.srv.mau.hp=1;f.write(2,h);await f.room.satThuongTK(f.socks[0],f.packet);const corpse=f.read(2);
  await f.room.satThuongTK(f.socks[0],f.packet);await f.room.satThuongTK(f.socks[0],{...f.packet,attack:{...f.packet.attack,seq:2}});
  assert.equal(f.messages.filter(m=>m.v>0).length,1);assert.equal(f.messages.length,2);assert.deepEqual(f.read(2),corpse);
  assert.equal(f.ph.diem[0],10);assert.equal(f.ph.nguoi.get(f.socks[0].ten).ha,1);
});
closeTkPvpFixtures();console.log(`All ${passed} TK admission groups passed`);
