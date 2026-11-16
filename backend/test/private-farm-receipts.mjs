import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import worker from '../src/index.js';
import {PrivateFarmStore} from '../src/private-farm-store.js';
import {roomRewardSchema,claimRoomRewards} from '../src/room-rewards.js';
import {envNT} from '../src/nguyentu.js';
import {makeQcLoot,readQcLoot} from '../src/qc-loot.js';
import {preparePrivateDeathClaim} from '../src/private-farm-claim.js';
import {ownsQcGround} from '../src/qc-loot-claim.js';
const disk=()=>({rows:new Map(),mode:'',async list({prefix}){return structuredClone(new Map([...this.rows].filter(([k])=>k.startsWith(prefix))));},async transaction(fn){const next=structuredClone(this.rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});if(this.mode==='reject')throw Error('storage-rejected');this.rows=next;if(this.mode==='commit')throw Error('storage-response-lost');}});
async function harness(){
 const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})},PHONG:{idFromName:n=>n,get:()=>({fetch:async()=>new Response(JSON.stringify({ai:[],tin:[],tinId:0,online:1,pveKq:{kn:99999999,tin:['untrusted']}}))})}};let cookie='';
 async function call(path,body){const r=await worker.fetch(new Request('https://test/api/'+path,{method:'POST',headers:{'content-type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return{status:r.status,j:await r.json()};}
 await call('dang-ky',{ten:'private_receipt_test',mk:'secret123'});await call('nv/0',{hero:{name:'KiemThu',series:0,sex:'m'}});
 const uid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('private_receipt_test').first()).id,row=await db.prepare('SELECT id,data FROM characters WHERE user_id=? AND slot=0').bind(uid).first(),owner={uid,slot:0,characterId:row.id,zone:145};
 const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data),save=h=>db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run();
 const hero={...JSON.parse(row.data),lvl:40,gold:100,bag:[],equip:{},skills:{},srv:{vt:{z:145,x:100,y:200,c:0,t:Date.now()},mau:{hp:100}},viTri:{z:145,x:100,y:200}};await save(hero);await roomRewardSchema(db);
 const storage=disk();let seed=0;const farm=new PrivateFarmStore(storage,owner,{random:()=>.5,lootSeed:()=>seed}),entry=await farm.enter(),spawned=await farm.command({stream:entry.stream,seq:1,spawn:[{i:0,x:100,y:200}]});
 const actor=spawned.actors[0];for(let i=0;i<20000;i++){seed=Math.imul(i,2654435761)>>>0;const loot=makeQcLoot({...actor.spawn,x:100,y:200},145,0,seed);if(readQcLoot(loot).items.some(it=>it.pcNative))break;}
 storage.rows.get('pve:v2:zone:145:actor:0').hp=1;await farm.command({stream:entry.stream,seq:2,hits:[{id:actor.spawn.id,skill:0}]},{owner,hero,now:Date.now()});
 const grant=[...storage.rows].find(([key])=>key.startsWith('pve:v2:death:'))[1];assert.ok(readQcLoot(grant.loot).items.some(it=>it.pcNative));
 return{db,env,uid,owner,hero,read,save,call,storage,farm,grant,claim:()=>claimRoomRewards(envNT(env),uid,0)};
}
const h=await harness();assert.equal(typeof h.farm.publish,'function','private death publication is missing');
// Publish using another zone while the actual hero is offline, dead and in town.
await h.save({...h.hero,srv:{chet:{luc:1},mau:{hp:0},vt:{z:53,x:0,y:0,c:0,t:1}}});
const other=new PrivateFarmStore(h.storage,{...h.owner,zone:140});await other.publish(h.db);
assert.equal(h.storage.rows.has('pve:v2:death:'+h.grant.id),false);assert.deepEqual(h.storage.rows.get('pve:v2:budget').pending,[]);assert.equal(h.storage.rows.get('pve:v2:zone:145:actor:0').death.settled,'published');
assert.equal((await h.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,1);await other.publish(h.db);assert.equal((await h.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,1);
await h.farm.enter();const before=await h.read();
await h.db.prepare("CREATE TRIGGER private_claim_abort BEFORE UPDATE OF claimed ON room_rewards BEGIN SELECT RAISE(ABORT,'private-claim-failed'); END").run();await assert.rejects(h.claim(),/private-claim-failed/);assert.deepEqual(await h.read(),before);assert.equal((await h.db.prepare('SELECT COUNT(*) n FROM ground_items').first()).n,0);await h.db.prepare('DROP TRIGGER private_claim_abort').run();
const result=await h.claim();assert.equal(result.output.pveDeath.kn,h.grant.kn);assert.ok(result.hero.exp!==before.exp||result.hero.lvl!==before.lvl);assert.equal(result.hero.gold,before.gold+readQcLoot(h.grant.loot).money);assert.equal(result.hero.nvDaily.dem,1);assert.equal(result.hero.bag.length,0);assert.ok(result.ground[0].g.startsWith('pve:'+h.grant.id+':'));assert.equal(result.ground[0].s,h.grant.victim.se);assert.equal(await h.claim(),null);
await h.save({...result.hero,srv:{vt:{z:145,x:100,y:200,c:0,t:Date.now()},mau:{hp:100}},viTri:{z:145,x:100,y:200}});
await h.call('nv/1',{hero:{name:'OtherSlot',series:0,sex:'m'}});const gid=result.ground[0].g,pulse=o=>({o,s:{z:145,x:100,y:200,c:0},hp:100,mp:100,nhat:[gid],bai:145});
await h.call('nhip',pulse(1));assert.ok(await h.db.prepare('SELECT id FROM ground_items WHERE id=?').bind(gid).first());
const packed=await h.read();packed.bag=Array.from({length:60},(_,i)=>({u:1000+i,k:'potion:1',n:99,x:i%6,y:Math.floor(i/6)}));await h.save(packed);
const noSpace=await h.call('nhip',pulse(0));assert.ok(noSpace.j.nhat.day.includes(gid));assert.ok(await h.db.prepare('SELECT id FROM ground_items WHERE id=?').bind(gid).first());await h.save({...await h.read(),bag:[]});
const picked=await h.call('nhip',pulse(0));assert.equal(picked.status,200);assert.ok(picked.j.nhat.mat.includes(gid));assert.equal(picked.j.pveKq,undefined,'transient room notice cannot forge private reward');assert.equal((await h.read()).bag.length,1);await h.call('nhip',pulse(0));assert.equal((await h.read()).bag.length,1);
// Full ground defers EXP, money, daily kill and all items as one receipt.
const full=await harness();await full.farm.publish(full.db);const crowded={...full.hero,dat:Array.from({length:200},(_,i)=>({g:'old'+i,k:'ms:1',n:1,z:37,x:0,y:0,t:Date.now()}))};await full.save(crowded);const blocked=await full.claim();assert.equal(blocked.output.pveDeath,undefined);const unchanged=await full.read();assert.equal(unchanged.exp,crowded.exp);assert.equal(unchanged.gold,crowded.gold);assert.equal(unchanged.nvDaily,undefined);assert.equal((await full.db.prepare('SELECT claimed FROM room_rewards').first()).claimed,0);
await full.save({...unchanged,dat:[]});assert.equal((await full.claim()).output.pveDeath.kn,full.grant.kn);
// Every owning zone must be restored before ANY receipt is published.
const broken=await harness();broken.storage.rows.get('pve:v2:zone:145:actor:0').death.id=crypto.randomUUID();await assert.rejects(new PrivateFarmStore(broken.storage,{...broken.owner,zone:140}).publish(broken.db));assert.equal((await broken.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,0);
// Lost D1 response and lost durable acknowledgement replay the original payload.
const ambiguous=await harness(),batch=ambiguous.db.batch;let written=false;ambiguous.db.batch=async statements=>{const r=await batch(statements);if(!written&&(await ambiguous.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n){written=true;throw Error('db-response-lost');}return r;};await assert.rejects(ambiguous.farm.publish(ambiguous.db),/db-response-lost/);assert.ok(ambiguous.storage.rows.has('pve:v2:death:'+ambiguous.grant.id));ambiguous.db.batch=batch;
ambiguous.storage.mode='commit';await assert.rejects(ambiguous.farm.publish(ambiguous.db),/storage-response-lost/);ambiguous.storage.mode='';await new PrivateFarmStore(ambiguous.storage,ambiguous.owner).publish(ambiguous.db);assert.equal((await ambiguous.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,1);assert.equal(ambiguous.storage.rows.has('pve:v2:death:'+ambiguous.grant.id),false);
// Stale character quarantine is exact-payload verified and grants never pay its replacement.
const stale=await harness();await stale.db.prepare('UPDATE characters SET id=id+100 WHERE id=?').bind(stale.owner.characterId).run();await stale.farm.publish(stale.db);assert.equal((await stale.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,0);assert.equal((await stale.db.prepare('SELECT reason FROM room_reward_quarantine').first()).reason,'character-changed');assert.equal(stale.storage.rows.get('pve:v2:zone:145:actor:0').death.settled,'quarantined');assert.equal(await stale.claim(),null);
const mismatch=await harness();await mismatch.db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,?,?,?,?,?,?)').bind(mismatch.grant.id,mismatch.uid,0,mismatch.owner.characterId,145,mismatch.grant.kn,'{}').run();await assert.rejects(mismatch.farm.publish(mismatch.db),/receipt-mismatch/);assert.ok(mismatch.storage.rows.has('pve:v2:death:'+mismatch.grant.id));
console.log('Private death receipts: owning-zone proof restore, exact publication/quarantine, cross-map/offline flush, atomic EXP+loot+ground claim, fullground deferral, replay/lost responses and protected pickup checked; alarm/gateway/client not activated');

// A rejected multi-zone DO acknowledgement keeps BOTH proofs and grants pending.
const multi=await harness(),secondOwner={...multi.owner,zone:140},second=new PrivateFarmStore(multi.storage,secondOwner,{random:()=>.5,lootSeed:()=>123}),se=await second.enter(),sm=await second.command({stream:se.stream,seq:1,spawn:[{i:0,x:1,y:1}]});multi.storage.rows.get('pve:v2:zone:140:actor:0').hp=1;
await second.command({stream:se.stream,seq:2,hits:[{id:sm.actors[0].spawn.id,skill:0}]},{owner:secondOwner,hero:multi.hero,now:Date.now()});assert.equal(multi.storage.rows.get('pve:v2:budget').pending.length,2);
multi.storage.mode='reject';await assert.rejects(second.publish(multi.db),/storage-rejected/);assert.equal((await multi.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,2);assert.equal(multi.storage.rows.get('pve:v2:budget').pending.length,2);
for(const z of [140,145])assert.equal(multi.storage.rows.get(`pve:v2:zone:${z}:actor:0`).death.settled,null);
multi.storage.mode='';await new PrivateFarmStore(multi.storage,multi.owner).publish(multi.db);for(const z of [140,145])assert.equal(multi.storage.rows.get(`pve:v2:zone:${z}:actor:0`).death.settled,'published');assert.equal(multi.storage.rows.get('pve:v2:budget').pending.length,0);
// A CID race after pre-read makes conditional INSERT a no-op, never a false ack.
const race=await harness(),rb=race.db.batch;let calls=0;race.db.batch=async statements=>{const r=await rb(statements);if(++calls===1)await race.db.prepare('UPDATE characters SET id=id+100 WHERE id=?').bind(race.owner.characterId).run();return r;};await assert.rejects(race.farm.publish(race.db),/publication-not-confirmed/);assert.ok(race.storage.rows.has('pve:v2:death:'+race.grant.id));assert.equal((await race.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,0);race.db.batch=rb;await race.farm.publish(race.db);assert.equal((await race.db.prepare('SELECT reason FROM room_reward_quarantine').first()).reason,'character-changed');
const badQuarantine=await harness();await badQuarantine.db.prepare('INSERT INTO room_reward_quarantine(id,reason,payload) VALUES(?,?,?)').bind(badQuarantine.grant.id,'character-changed','{}').run();await assert.rejects(badQuarantine.farm.publish(badQuarantine.db),/quarantine-mismatch/);assert.ok(badQuarantine.storage.rows.has('pve:v2:death:'+badQuarantine.grant.id));
// Claim rejects contradictory envelope/embedded owner before any credit.
const payload={kind:'pveDeath',tin:[],death:h.grant},receipt={id:h.grant.id,exp:h.grant.kn,zone:145};
for(const patch of [{id:crypto.randomUUID()},{exp:h.grant.kn+1},{zone:140}]){const copy=structuredClone(h.hero);await assert.throws(()=>preparePrivateDeathClaim(copy,{...receipt,...patch},payload,Date.now(),h.owner),/invalid-private-death-receipt/);assert.deepEqual(copy,h.hero);}
const copy=structuredClone(h.hero);assert.throws(()=>preparePrivateDeathClaim(copy,receipt,payload,Date.now(),{...h.owner,characterId:9999}),/invalid-private-death-receipt/);assert.deepEqual(copy,h.hero);assert.equal(ownsQcGround({k:'ms:1'},'pve:known:0',h.uid,0,h.owner.characterId),false,'private prefix requires an explicit owner even if marker was stripped');
// Real nhip presents only the persisted claim and never phantom room notices.
const api=await harness();await api.farm.publish(api.db);const response=await api.call('nhip',{o:0,s:{z:145,x:100,y:200,c:0},hp:100,mp:100});assert.equal(response.status,200);assert.equal(response.j.pveKq.kn,api.grant.kn);assert.ok(response.j.dat.some(d=>d.g.startsWith('pve:'+api.grant.id+':')));assert.equal((await api.call('nhip',{o:0,s:{z:145,x:100,y:200,c:0},hp:100,mp:100})).j.pveKq,undefined);
console.log('Private publication: multi-zone atomic ack rollback, CID conditional-insert race, quarantine mismatch, claim envelope ownership, fullbag pickup and persisted-only pulse notices checked');

// Delayed loot still pays, but a yesterday kill cannot fill today's daily task.
const oldGrant=structuredClone(h.grant);oldGrant.at=Date.now()-86400000;const oldHero=structuredClone(h.hero);preparePrivateDeathClaim(oldHero,{id:oldGrant.id,exp:oldGrant.kn,zone:oldGrant.owner.zone},{kind:'pveDeath',tin:[],death:oldGrant},Date.now(),h.owner);assert.equal(oldHero.nvDaily,undefined);assert.ok(oldHero.exp!==h.hero.exp||oldHero.lvl!==h.hero.lvl);
