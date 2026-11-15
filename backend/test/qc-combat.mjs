import assert from 'node:assert/strict';
import { QUAI_CHUNG as QC } from '../src/phong/quai-chung.js';
import { GH } from '../src/gioihan.js';
const realNow = Date.now;
let now = 1000000;
Date.now = () => now;
function setup() {
  const sock = { uid: 1, o: 0, ten: 'hero', tk: 'account', zone: 319, lvl: 75, chiso: { dmg: [100,100] }, ws: { send() {} } };
  const ph = { env: {}, socks: new Set([sock]) };
  QC.vao(ph, sock, 319);
  const q = QC.lay(ph, 319);
  const mob = (u, hp = 1000000) => ({ u, tpl: 588, lvl: 75, se: 0, hpMax: hp, hp, ta:0, x: 0, y: 0, dmg: new Map() });
  for (let u=1;u<=8;u++) q.mobs.set(u,mob(u));
  delete q.eliteSlots; // Explicit legacy fixture: assigned on first access without a draw.
  const hit = (s = sock, u = 1, extra = {}) => QC.dam(ph,s,319,{ d: [[u,1]], ...extra });
  return { ph, q, sock, hit };
}
let failed = 0;
async function check(name, fn) { now=1000000; try { await fn(); console.log('PASS',name); } catch(e) { failed++; console.error('FAIL',name,e.message); } }
try {
  await check('packet spam and another socket share the same two-hit burst', () => {
    const {ph,q,sock,hit}=setup();
    const second={...sock}; ph.socks.add(second);
    for(let i=0;i<100;i++) hit(i%2?sock:second);
    assert.equal(1000000-q.mobs.get(1).hp,200);
    // Reconnecting and asking for state cannot replenish the combat budget.
    const reconnected={...sock}; QC.roi(ph,sock,319); QC.vao(ph,reconnected,319); hit(reconnected);
    assert.equal(1000000-q.mobs.get(1).hp,200);
  });
  await check('server elapsed time refills hit budget; client clock cannot do it', () => {
    const {q,hit}=setup();
    hit(); hit(); hit(undefined,1,{ts:1e15,s:1e15});
    assert.equal(1000000-q.mobs.get(1).hp,200);
    now+=125; hit();
    assert.equal(1000000-q.mobs.get(1).hp,300);
    now-=10000; hit();
    assert.equal(1000000-q.mobs.get(1).hp,300);
  });
  await check('changing target IDs cannot exceed the character total budget', () => {
    const {q,hit}=setup();
    let damage=0;
    // Simulate repeated owner replacement of monsters: target IDs are not authority.
    const template=q.mobs.get(1);template.eliteSlot=0;q.eliteSlots=Array(8).fill(null);q.eliteSlots[0]=0;
    for(let u=1;u<=100;u++) {
      q.mobs.clear();
      q.mobs.set(u,{...template,u,hp:1000000,dmg:new Map()});
      hit(undefined,u);
      damage+=1000000-q.mobs.get(u).hp;
      if (u !== 1) q.mobs.delete(u);
    }
    assert.ok(damage<=1600, String(damage));
  });
  await check('a second character has its own legitimate combat budget', () => {
    const {ph,q,sock,hit}=setup();
    hit(); hit();
    const other={...sock,uid:2,ten:'other',tk:'otheraccount'}; ph.socks.add(other);
    hit(other); hit(other);
    assert.equal(1000000-q.mobs.get(1).hp,400);
  });
  await check('switching character cannot reassign pinned victim contribution', () => {
    const {ph,q,sock,hit}=setup(); sock.characterId=10; sock.lootLuck=7; sock.lootVersion=1;
    hit(); const victim=q.mobs.get(1),before=victim.hp;
    for(const changed of [{o:1,characterId:11},{characterId:12},{uid:2}]) {
      hit({...sock,...changed,lootLuck:255,lootVersion:99});
      assert.equal(victim.hp,before); assert.equal(victim.rewardOwners.get('account').characterId,10);
    }
    hit({...sock,lootLuck:20,lootVersion:2});
    assert.equal(victim.rewardOwners.get('account').luck,20);
    assert.equal(victim.rewardOwners.get('account').characterId,10);
    assert.equal(victim.dmg.get('account'),200);
  });
  await check('ordinary paced combat continues without losing hits', () => {
    const {q,hit}=setup();
    for(let i=0;i<80;i++) {hit(); now+=200;}
    assert.equal(1000000-q.mobs.get(1).hp,8000);
  });
  await check('overkill contributes only the HP actually removed', () => {
    const {q,hit}=setup();
    q.mobs.get(1).hp=1;
    const target=q.mobs.get(1); hit();
    assert.equal([...target.dmg.values()].reduce((a,b)=>a+b,0),1);
    assert.equal(q.mobs.has(1),false);
  });
  await check('actor budget capacity fails closed and expired actors free capacity', () => {
    const {ph,q,sock,hit}=setup();
    // Different authenticated UIDs cannot share one account name.
    const actor=uid=>({...sock,uid,tk:'account'+uid,ten:'hero'+uid});
    for(let uid=1;uid<=GH.qc.nguoiToiDa;uid++) hit(actor(uid));
    assert.equal(ph.qcDon.size,GH.qc.nguoiToiDa);
    const before=q.mobs.get(1).hp;
    hit(actor(GH.qc.nguoiToiDa+1));
    assert.equal(q.mobs.get(1).hp,before);
    assert.equal(ph.qcDon.size,GH.qc.nguoiToiDa);
    now+=GH.qc.nganSachMs;
    // A fresh target isolates actor expiry from the contributor cap on mob1.
    hit(actor(GH.qc.nguoiToiDa+1),2);
    assert.equal(q.mobs.get(1).hp,before);
    assert.equal(q.mobs.get(2).hp,1000000-100);
    assert.equal(ph.qcDon.size,1);
  });
  await check('dead targets are pruned without resetting the total budget', () => {
    const {ph,q,hit}=setup();
    const base=q.mobs.get(1);base.eliteSlot=0;q.eliteSlots=Array(8).fill(null);q.eliteSlots[0]=0;
    for(let u=1;u<=500;u++) {
      q.mobs.clear(); q.mobs.set(u,{...base,u,hp:1000000,dmg:new Map()});
      hit(undefined,u); now+=200;
      assert.ok(ph.qcDon.get('1:0').targets.size<=GH.qc.toiDa);
    }
    assert.ok(ph.qcDon.get('1:0').targets.size<=2);
  });
  await check('missing identity or server combat stats cannot deal damage', () => {
    const {ph,q,sock,hit}=setup();
    for(const bad of [{...sock,uid:0},{...sock,o:3},{...sock,chiso:null},{...sock,chiso:{dmg:[Infinity,Infinity]}}]) hit(bad);
    assert.equal(q.mobs.get(1).hp,1000000);
    assert.equal(ph.qcDon?.size || 0,0);
  });
} finally { Date.now=realNow; }
process.exitCode=failed?1:0;
