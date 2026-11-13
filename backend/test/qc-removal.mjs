import assert from 'node:assert/strict';
import {QUAI_CHUNG as QC} from '../src/phong/quai-chung.js';

function setup(){
  const sock={ten:'owner',tk:'account',uid:1,o:0,characterId:1,lvl:75,zone:319,chiso:{dmg:[100,100]}};
  const ph={qc:new Map(),socks:new Set([sock]),env:{}};
  QC.vao(ph,sock,319);QC.sinh(ph,319,[[588,75,0,1,100,100,0,0]],sock);
  return {ph,sock,q:ph.qc.get(319)};
}
let failed=0;
async function check(name,fn){try{await fn();console.log('PASS',name);}catch(e){failed++;console.error('FAIL',name,e.message);}}

await check('owner cleanup preserves a damaged mob and its contribution until the real kill',()=>{
  const {ph,sock,q}=setup(),mob=[...q.mobs.values()][0];
  const contributor={...sock,uid:2,characterId:2,ten:'visitor',tk:'contributor'};
  ph.socks.add(contributor);QC.dam(ph,contributor,319,{d:[[mob.u,100]]});
  assert.ok(mob.hp<mob.hpMax&&mob.hp>0);const damage=mob.dmg.get('contributor');assert.ok(damage>0);
  QC.bo(ph,319,[mob.u],sock);
  assert.equal(q.mobs.get(mob.u),mob);assert.equal(mob.dmg.get('contributor'),damage);
  assert.equal(ph.qcCho?.size||0,0,'cleanup must not fabricate a kill reward');
  sock.chiso.dmg=[1e9,1e9];QC.dam(ph,sock,319,{d:[[mob.u,1]]});
  assert.equal(q.mobs.size,0);assert.ok(ph.qcCho.get('account').kn>0);assert.ok(ph.qcCho.get('contributor').kn>0);assert.equal(q.bossCredit,1);
});
await check('owner cannot discard an earned boss and lose its spent credit',()=>{
  const {ph,sock,q}=setup();q.bossCredit=250;
  QC.sinh(ph,319,[[589,75,0,1,100,100,1,0]],sock);
  const boss=[...q.mobs.values()].find(m=>m.boss);assert.ok(boss);assert.equal(q.bossCredit,0);
  QC.bo(ph,319,[boss.u],sock);assert.equal(q.mobs.get(boss.u),boss);assert.equal(q.bossCredit,0);
});
await check('cleanup only removes untouched normal mobs from a mixed request',()=>{
  const {ph,sock,q}=setup(),fresh=[...q.mobs.values()][0];
  const protectedMobs=[
    {...fresh,u:2,hp:fresh.hpMax-1},
    {...fresh,u:3,dmg:new Map([['prior',1]])},
    {...fresh,u:4,rewardOwners:new Map([['prior',{uid:2,o:0}]])},
    {...fresh,u:5,ta:1},
    {...fresh,u:6,hpMax:undefined},
    {...fresh,u:7,hp:0},
    {...fresh,u:8,sat:1},
    {...fresh,u:9,dmg:undefined},
    {...fresh,u:10,rewardOwners:{}},
  ];
  for(const mob of protectedMobs)q.mobs.set(mob.u,mob);
  QC.bo(ph,319,[fresh.u,...protectedMobs.map(m=>m.u)],sock);
  assert.equal(q.mobs.has(fresh.u),false);
  assert.deepEqual([...q.mobs.keys()],protectedMobs.map(m=>m.u));
});
await check('cleanup does not coerce malformed IDs or partially match other mobs',()=>{
  const {ph,sock,q}=setup(),id=[...q.mobs.keys()][0];
  QC.bo(ph,319,[String(id),id+0.5,id+2**32,null,true,{},[]],sock);
  assert.ok(q.mobs.has(id));
  QC.bo(ph,319,[id,id],sock);assert.equal(q.mobs.size,0);
});
await check('client cleanup only requests idle mobs with confirmed full HP and no pending hits',async()=>{
  // Only lifecycle/empty browser preferences are stubbed; no rendering or network is used.
  globalThis.addEventListener=()=>{};
  globalThis.document={addEventListener(){}};
  globalThis.localStorage={getItem(){return null;},setItem(){}};
  const {QuaiChung}=await import('../../src/game/quaichung.js');
  const {Net}=await import('../../src/game/net.js');
  const sent=[],send=Net.wsGui;Net.wsGui=message=>sent.push(message);
  try{
    const mob=id=>({vaDoi:id,alive:true,x:10000,y:10000,hp:100,hpMax:100});
    const client={...QuaiChung,w:{player:{x:0,y:0},others:new Map()},
      mob:new Map([1,2,3,4,5].map(id=>[id,mob(id)])),hpSv:new Map([[1,100],[2,99],[3,100],[5,100]]),
      cho:new Map([[3,1]]),choPt:new Map(),gui:[]};
    client.mob.get(5).hp=99;
    client.boXa();assert.deepEqual(sent,[{t:'qcBo',u:[1]}]);
  }finally{Net.wsGui=send;}
});
process.exitCode=failed?1:0;
