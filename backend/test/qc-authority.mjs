import assert from 'node:assert/strict';
import { QUAI_CHUNG as QC } from '../src/phong/quai-chung.js';
import { mauQuai } from '../src/mobhp.js';
import { GH } from '../src/gioihan.js';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import PROFILES from '../src/quai-chung-config.json';
const spawn = [[588, 75, 0, 1, 100, 100, 0, 0]];
function setup() {
  const sock = { ten: 'owner', tk: 'account', uid: 1, zone: 319, lvl: 75, chiso: { dmg: [1e9,1e9] }, ws: { send() {} } };
  const ph = { qc: new Map(), socks: new Set([sock]), env: {} };
  QC.vao(ph, sock, 319);
  return { ph, sock, q: ph.qc.get(319) };
}
const originalRandom=Math.random;Math.random=()=>.999999;
let failed = 0;
async function check(name, run) { try { await run(); console.log('PASS', name); } catch(e) { failed++; console.error('FAIL', name, e.message); } }
await check('trusted spawn profiles match the checked-in map source', () => {
  const source=readFileSync(new URL('../../assets/web/map/map.json',import.meta.url));
  assert.equal(PROFILES.sha256,createHash('sha256').update(source).digest('hex'));
  const zone=JSON.parse(source).zones.find(z=>z.id===319);
  assert.deepEqual(PROFILES.zones[319].normal,zone.m);
  assert.equal(PROFILES.zones[319].level,Math.floor((zone.lo+zone.hi)/2));
});
await check('host cannot choose HP/level or use unsupported template', () => {
  const { ph, sock, q } = setup();
  QC.sinh(ph,319,[[588,1,0,1,100,100,0,0],[999999,200,0,1,100,100,0,0]],sock);
  assert.equal(q.mobs.size,1);
  const mob=[...q.mobs.values()][0];
  assert.equal(mob.lvl,75);
  assert.equal(mob.hpMax,Math.min(5e6,mauQuai(588,mob.se,75)*GH.qc.heSoMau));
});
await check('host cannot request unearned boss/elite reward multipliers', () => {
  const { ph,sock,q }=setup();
  QC.sinh(ph,319,[[589,75,0,1,1,1,1,0],[588,75,0,1,1,1,0,1]],sock);
  assert.equal(q.mobs.size,0);
});
await check('boss requires server-counted kills and can be spawned only once per credit', () => {
  const originalNow = Date.now; let now = originalNow(); Date.now = () => now;
  try {
  const {ph,sock,q}=setup();
  for (let i=0;i<250;i++) {
    QC.sinh(ph,319,spawn,sock);
    const id=[...q.mobs.keys()][0];
    QC.dam(ph,sock,319,{d:[[id,1]]});
    now += 1000;
  }
  assert.equal(q.bossCredit,250);
  const boss=[[589,1,0,1,1,1,1,0]];
  QC.sinh(ph,319,boss,sock);
  assert.equal(q.bossCredit,0);
  assert.equal([...q.mobs.values()].filter(m=>m.boss).length,1);
  QC.sinh(ph,319,boss,sock);
  assert.equal([...q.mobs.values()].filter(m=>m.boss).length,1);
  } finally { Date.now = originalNow; }
});
await check('duplicated hit IDs never duplicate a kill or reward', () => {
  const kill=duplicate=>{
    const {ph,sock,q}=setup(); QC.sinh(ph,319,spawn,sock);
    const id=[...q.mobs.keys()][0];
    QC.dam(ph,sock,319,{d:duplicate?[[id,1],[id,1]]:[[id,1]]});
    return ph.qcCho.get('account').kn;
  };
  assert.equal(kill(true),kill(false));
});
await check('malformed message lists and invalid coordinates cannot change state', () => {
  const {ph,sock,q}=setup();
  QC.sinh(ph,319,{},sock); QC.bo(ph,319,{},sock); QC.dam(ph,sock,319,{d:{}});
  QC.sinh(ph,319,[[588,75,0,1,1e999,0,0,0]],sock);
  assert.equal(q.mobs.size,0);
});
await check('spawn rejects coordinates outside the trusted image without spending IDs or boss credit', () => {
  for (const [x,y] of [[-1,100],[100,-1],[2688,100],[100,2688],[999999,100],['100',100],[null,100],[true,100],[100.5,100]]) {
    const {ph,sock,q}=setup(); q.bossCredit=250;
    QC.sinh(ph,319,[[588,75,0,1,x,y,0,0],[589,75,0,1,x,y,1,0]],sock);
    assert.equal(q.mobs.size,0,`accepted ${JSON.stringify([x,y])}`);
    assert.equal(q.seq,0); assert.equal(q.bossCredit,250);
  }
});
await check('integer coordinates inside the image are preserved exactly', () => {
  for (const [x,y] of [[0,0],[2687,2687],[100,100]]) {
    const {ph,sock,q}=setup(); QC.sinh(ph,319,[[588,75,0,1,x,y,0,0]],sock);
    assert.equal(q.mobs.size,1);
    const mob=[...q.mobs.values()][0]; assert.equal(mob.x,x); assert.equal(mob.y,y);
  }
});
await check('all spawn bounds match the client map overlay and both source hashes', () => {
  const source=readFileSync(new URL('../../assets/web/map/full/index.json',import.meta.url));
  assert.equal(PROFILES.fullSha256,createHash('sha256').update(source).digest('hex'));
  const base=JSON.parse(readFileSync(new URL('../../assets/web/map/map.json',import.meta.url)));
  const maps={...base.maps,...JSON.parse(source).maps};
  for(const z of base.zones.filter(z=>z.m?.length)) {
    assert.deepEqual(PROFILES.zones[z.id].bounds,{width:maps[z.map].w,height:maps[z.map].h},`zone ${z.id}`);
  }
});
process.exitCode=failed?1:0;

Math.random=originalRandom;
