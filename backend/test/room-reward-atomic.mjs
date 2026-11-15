import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {damBaoBang} from '../src/schema.js';
import {nhip} from '../src/api/nhip.js';
import {Phong} from '../src/phong/index.js';
import {QUAI_CHUNG} from '../src/phong/quai-chung.js';
import {chayCoThu} from '../src/nguyentu.js';
import {roomRewardSchema} from '../src/room-rewards.js';
import {nhanVat} from '../src/api/nv.js';
import {SAN_NHIM} from '../src/phong/san-nhim.js';
import {readSnQuota} from '../src/phong/sn-quota.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
let room,failDelivery=false;
const env={REALM_COMPAT:'1',DB,PHONG:{idFromName:n=>n,get:()=>({fetch:async(url,init)=>{const r=await room.fetch(new Request(url,init));if(failDelivery){failDelivery=false;DB.raw.exec("CREATE TRIGGER fail_credit BEFORE UPDATE OF data ON characters BEGIN SELECT RAISE(ABORT,'credit aborted'); END;");}return r;}})}};
await damBaoBang(env);await roomRewardSchema(DB);DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'rewardowner','fixture','fixture')");
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data);
const call=async(o=0)=>{const r=await chayCoThu({env,nd:{id:1,ten:'rewardowner'},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify({o,s:{z:319,x:100,y:100}})})},nhip);return {status:r.status,...await r.json()};};
function queue(){const sock={uid:1,o:0,tk:'rewardowner',ten:'Actor',zone:319,lvl:30,ws:{send(){}}};room.socks.add(sock);QUAI_CHUNG.thuong(room,sock,319,{dmg:new Map([['rewardowner',100]]),boss:0,ta:0});return room.qcCho.get('rewardowner').kn;}
let passed=0,failed=0;
async function test(name,fn){DB.raw.exec('DROP TRIGGER IF EXISTS fail_credit; DELETE FROM characters');if(DB.raw.prepare("SELECT name FROM sqlite_master WHERE name='room_rewards'").get())DB.raw.exec('DELETE FROM room_rewards');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify({name:'Actor',lvl:30,exp:0,gold:0,bag:[],equip:{},viTri:{z:319,x:100,y:100}}));room=new Phong({},env);failDelivery=false;try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.error('FAIL '+name,e.message);}}
await test('failed character credit does not consume room reward',async()=>{const expected=queue();failDelivery=true;await assert.rejects(call,/credit aborted/);DB.raw.exec('DROP TRIGGER fail_credit');assert.equal(read().exp,0);await call();assert.equal(read().exp,expected);});
await test('published reward survives a fresh room after credit failure',async()=>{const expected=queue();failDelivery=true;await assert.rejects(call,/credit aborted/);DB.raw.exec('DROP TRIGGER fail_credit');room=new Phong({},env);await call();assert.equal(read().exp,expected);});
await test('replayed source receipt never awards twice',async()=>{const expected=queue(),saved=structuredClone(room.qcCho.get('rewardowner'));await call();assert.equal(read().exp,expected);room.qcCho.set('rewardowner',saved);await call();assert.equal(read().exp,expected);});
await test('failed publication retains source queue for retry',async()=>{
  const expected=queue();DB.raw.exec("CREATE TRIGGER fail_publish BEFORE INSERT ON room_rewards BEGIN SELECT RAISE(ABORT,'publish aborted'); END;");
  try{await assert.rejects(call,/publish aborted/);assert.equal(read().exp,0);assert.ok(room.qcCho.get('rewardowner'));}
  finally{DB.raw.exec('DROP TRIGGER fail_publish');}
  await call();assert.equal(read().exp,expected);
});
await test('claim marker failure rolls back character credit',async()=>{
  const expected=queue();DB.raw.exec("CREATE TRIGGER fail_claim BEFORE UPDATE OF claimed ON room_rewards BEGIN SELECT RAISE(ABORT,'claim aborted'); END;");
  try{await assert.rejects(call,/claim aborted/);assert.equal(read().exp,0);assert.equal(DB.raw.prepare('SELECT claimed FROM room_rewards').get().claimed,0);}
  finally{DB.raw.exec('DROP TRIGGER fail_claim');}
  await call();assert.equal(read().exp,expected);
});
await test('a different character slot cannot take the reward',async()=>{
  const expected=queue();DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,1,?)').run(JSON.stringify({name:'Alt',lvl:30,exp:0,gold:0,bag:[],equip:{},viTri:{z:319,x:100,y:100}}));
  await call(1);assert.equal(read().exp,0);assert.equal(JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE slot=1').get().data).exp,0);
  await call();assert.equal(read().exp,expected);
});
await test('concurrent polls claim one reward exactly once',async()=>{
  const expected=queue();await Promise.all([call(),call()]);assert.equal(read().exp,expected);assert.equal(DB.raw.prepare('SELECT count(*) n FROM room_rewards WHERE claimed=1').get().n,1);
});
await test('transient room numbers without durable receipt cannot grant EXP',async()=>{
  const original=env.PHONG;
  env.PHONG={idFromName:n=>n,get:()=>({fetch:async()=>new Response(JSON.stringify({qcKq:{kn:999999,tin:[]}}))})};
  try{const r=await call();assert.equal(read().exp,0);assert.equal(r.qcKq,undefined);}
  finally{env.PHONG=original;}
});
await test('replacement character cannot inherit published old receipts',async()=>{
  queue();failDelivery=true;await assert.rejects(call,/credit aborted/);DB.raw.exec('DROP TRIGGER fail_credit; DELETE FROM characters');
  DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify({name:'Replacement',lvl:30,exp:0,gold:0,bag:[],equip:{},viTri:{z:319,x:100,y:100}}));
  room=new Phong({},env);await call();assert.equal(read().exp,0);assert.equal(DB.raw.prepare('SELECT claimed FROM room_rewards').get().claimed,0);
});
await test('normal character deletion is blocked while a receipt is pending',async()=>{
  queue();failDelivery=true;await assert.rejects(call,/credit aborted/);DB.raw.exec('DROP TRIGGER fail_credit');
  const r=await chayCoThu({env,nd:{id:1,ten:'rewardowner'},goc:'nv/0',phuong:'DELETE',request:new Request('https://local.invalid/api/nv/0',{method:'DELETE'})},nhanVat);
  assert.equal(r.status,409);assert.equal(read().exp,0);
});
await test('second slot cannot take over same-account combat contribution',async()=>{
  const characterId=DB.raw.prepare('SELECT id FROM characters WHERE slot=0').get().id;
  const a={uid:1,o:0,characterId,tk:'rewardowner',ten:'Actor',zone:319,lvl:30,chiso:{dmg:[100,100]},ws:{send(){}}},b={...a,o:1,lvl:1,ten:'Alt',characterId:characterId+1};
  room.socks.add(a);room.socks.add(b);
  const q=QUAI_CHUNG.lay(room,319),it={u:1,hp:200,hpMax:200,dmg:new Map(),boss:0,ta:0,eliteSlot:0};q.eliteSlots[0]=0;q.mobs.set(1,it);
  QUAI_CHUNG.dam(room,a,319,{d:[[1,100]]});assert.equal(it.hp,100);
  QUAI_CHUNG.dam(room,b,319,{d:[[1,100]]});assert.equal(it.hp,100);
  const budget=room.qcDon.get('1:0');budget.tok=1;budget.targets.get(1).tok=1;
  QUAI_CHUNG.dam(room,a,319,{d:[[1,100]]});assert.equal(it.hp,0);
  const grants=room.qcCho.get('rewardowner')._grants;assert.ok(grants.length);assert.ok(grants.every(g=>g.slot===0&&g.characterId===characterId));
});
await test('hedgehog receipt preserves counters needed by client',async()=>{
  const sock={uid:1,o:0,characterId:DB.raw.prepare('SELECT id FROM characters WHERE user_id=1 AND slot=0').get().id,tk:'rewardowner',ten:'Actor',zone:37,lvl:30,chiso:{dmg:[100,100]}};
  const state=SAN_NHIM.mo(room),target=[...state.ds.values()][0];target.mau=1;
  SAN_NHIM.dam(room,sock,{u:target.u,d:100},await readSnQuota(room,sock));const result=await call();
  assert.equal(result.snThuong.length,1);assert.equal(result.snThuong[0].dem,1);assert.equal(result.snThuong[0].toiDa,state.toiDa);
});
await test('unpublished stale incarnation is quarantined without blocking new character',async()=>{
  const originalId=DB.raw.prepare('SELECT id FROM characters WHERE slot=0').get().id;
  const expected=queue();room.qcCho.get('rewardowner')._grants[0].characterId=originalId;
  const deletion=await chayCoThu({env,nd:{id:1,ten:'rewardowner'},goc:'nv/0',phuong:'DELETE',request:new Request('https://local.invalid/api/nv/0',{method:'DELETE'})},nhanVat);assert.equal(deletion.status,200);
  DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify({name:'Replacement',lvl:30,exp:0,gold:0,bag:[],equip:{},viTri:{z:319,x:100,y:100}}));
  assert.equal((await call()).status,200);assert.equal((await call()).status,200);assert.equal(read().exp,0);
  const evidence=DB.raw.prepare("SELECT payload FROM room_reward_quarantine WHERE reason='character-changed' ORDER BY rowid DESC LIMIT 1").get();assert.ok(evidence);assert.equal(JSON.parse(evidence.payload).kn,expected);assert.equal(JSON.parse(evidence.payload).characterId,originalId);
});
await test('legacy aggregate is retained for reconciliation when a new grant arrives',async()=>{
  room.qcCho=new Map([['rewardowner',{kn:75,tin:['legacy']}]]);
  const aggregate=queue();await call();assert.equal(read().exp,aggregate-75);
  const evidence=DB.raw.prepare("SELECT payload FROM room_reward_quarantine WHERE reason='legacy-owner-unknown' ORDER BY rowid DESC LIMIT 1").get();assert.equal(JSON.parse(evidence.payload).kn,75);
});
console.log(`${passed} room reward checks passed; ${failed} failed`);process.exit(failed?1:0);
