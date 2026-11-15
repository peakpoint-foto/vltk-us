import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import worker from '../src/index.js';
import {Phong} from '../src/phong/index.js';
import {PrivateFarmStore} from '../src/private-farm-store.js';
import {payPrivateCastPacket} from '../src/private-cast-payment.js';
import CATALOG from '../src/private-skill-policy.json';
async function harness(){
 const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),rooms=new Map(),env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',PRIVATE_FARM_V2:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};let cookie='';
 env.PHONG={idFromName:n=>n,get:id=>({fetch:async req=>{if(!id.startsWith('private-farm-v2:'))return new Response(JSON.stringify({ai:[],tin:[],tinId:0,online:1}));if(!rooms.has(id)){const storage={rows:new Map(),mode:'',async list({prefix}){return structuredClone(new Map([...this.rows].filter(([k])=>k.startsWith(prefix))));},async transaction(fn){const next=structuredClone(this.rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});if(this.mode==='reject')throw Error('storage-rejected');this.rows=next;if(this.mode==='commit')throw Error('response-lost');}};rooms.set(id,{storage,ph:new Phong({id,storage},env)});}return rooms.get(id).ph.fetch(req);}})};
 async function call(path,body){const r=await worker.fetch(new Request('https://test/api/'+path,{method:'POST',headers:{'content-type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return{status:r.status,j:await r.json()};}
 await call('dang-ky',{ten:'cast_gateway_test',mk:'secret123'});await call('nv/0',{hero:{name:'KiemThu',series:0,sex:'m'}});
 const uid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('cast_gateway_test').first()).id,row=await db.prepare('SELECT id,data FROM characters WHERE user_id=? AND slot=0').bind(uid).first(),owner={uid,slot:0,characterId:row.id,zone:145};
 const hero={...JSON.parse(row.data),lvl:100,start:{eng:1000},equip:{},skills:{10:1,14:1,20:1,75:1},srv:{vt:{z:145,x:100,y:100,c:0,t:Date.now()},mau:{hp:100,mp:1000,t:Date.now()}},viTri:{z:145,x:100,y:100}},save=h=>db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run(),read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data);await save(hero);
 const entered=await call('private-farm',{o:0,viec:'vao'}),stream=entered.j.pve.stream;
 const spawned=await call('private-farm',{o:0,viec:'lenh',packet:{stream,seq:1,spawn:[{i:0,x:110,y:100},{i:1,x:112,y:100}]}});assert.equal(spawned.status,200);
 const storage=rooms.get(`private-farm-v2:${uid}:0:${row.id}`).storage,farm=new PrivateFarmStore(storage,owner),command=packet=>call('private-farm',{o:0,viec:'lenh',packet});
 return{db,env,owner,stream,call,command,storage,farm,save,read,actors:spawned.j.pve.actors};
}
const h=await harness(),packet={stream:h.stream,seq:2,casts:[14],hits:h.actors.map(a=>({id:a.spawn.id,cast:0}))};
const hit=await h.command(packet);assert.equal(hit.status,200,'the authenticated gateway must register a paid cast and bind same-packet hits');
const binding=hit.j.pve.casts[0];assert.ok(binding.id);assert.equal(binding.skill,14);assert.equal(binding.seq,2);assert.equal(binding.index,0);
assert.equal((await h.read()).srv.mau.mp,998);for(let i=0;i<2;i++)assert.equal(hit.j.pve.actors[i].hp,h.actors[i].hp-binding.damage);
const stable=structuredClone(h.storage.rows),paidBefore=await h.read();assert.equal((await h.command(packet)).status,200);assert.deepEqual(h.storage.rows,stable);assert.deepEqual(await h.read(),paidBefore);
assert.equal((await h.command({...packet,hits:[{id:h.actors[0].spawn.id,cast:0}]})).status,409);assert.deepEqual(await h.read(),paidBefore);
const delayed=await h.command({stream:h.stream,seq:3,hits:[{id:h.actors[0].spawn.id,cast:binding.id}]});assert.equal(delayed.status,200);assert.equal((await h.read()).srv.mau.mp,998,'delayed hits consume their existing cast without another payment');
assert.deepEqual((await new PrivateFarmStore(h.storage,h.owner).peek()).casts,delayed.j.pve.casts,'cold reads retain exact paid IDs and damage');
for(const bad of [{id:h.actors[0].spawn.id,cast:crypto.randomUUID()},{id:h.actors[0].spawn.id,cast:0},{id:h.actors[0].spawn.id,cast:binding.id,skill:10}])assert.ok([400,409].includes((await h.command({stream:h.stream,seq:4,hits:[bad]})).status));
assert.equal((await h.command({stream:h.stream,seq:4,hits:[{id:h.actors[0].spawn.id,skill:10}]})).status,409,'a learned numeric skill alone is no longer damage authority');
const finished=await h.command({stream:h.stream,seq:4,finish:[binding.id]});assert.equal(finished.status,200);assert.equal(finished.j.pve.casts.length,0);
assert.equal((await h.command({stream:h.stream,seq:5,hits:[{id:h.actors[0].spawn.id,cast:binding.id}]})).status,409);
const newStream=await h.call('private-farm',{o:0,viec:'vao'});assert.equal(newStream.status,200);assert.equal(newStream.j.pve.casts.length,0);
// Lost/rejected DO storage after successful D1 payment must reuse the original receipt.
for(const mode of ['reject','commit']){
 const q=await harness(),p={stream:q.stream,seq:2,casts:[10],hits:[{id:q.actors[0].spawn.id,cast:0}]};q.storage.mode=mode;
 assert.equal((await q.command(p)).status,503);const paid=await q.read();assert.equal(paid.srv.mau.mp,998);const originalId=paid.srv.privateCastPayments.packets[0].casts[0].id;
 q.storage.mode='';const retried=await q.command(p);assert.equal(retried.status,200);assert.equal(retried.j.pve.casts[0].id,originalId);assert.equal((await q.read()).srv.mau.mp,998);assert.equal(retried.j.pve.actors[0].hp,q.actors[0].hp-retried.j.pve.casts[0].damage);assert.equal(retried.j.pve.casts[0].used,1);assert.deepEqual(retried.j.pve.casts[0].envelope,paid.srv.privateCastPayments.packets[0].casts[0].envelope);
}
// Wrong streams/sequences and invalid hit indexes fail BEFORE D1 payment.
for(const alter of [p=>p.stream=crypto.randomUUID(),p=>p.seq=4,p=>p.hits[0].cast=1,p=>p.casts=[99999]]){
 const q=await harness(),p={stream:q.stream,seq:2,casts:[10],hits:[{id:q.actors[0].spawn.id,cast:0}]};alter(p);assert.notEqual((await q.command(p)).status,200);assert.equal((await q.read()).srv.mau.mp,1000);assert.equal((await q.read()).srv.privateCastPayments,undefined);
}
const passive=await harness();assert.equal((await passive.command({stream:passive.stream,seq:2,casts:[75],hits:[{id:passive.actors[0].spawn.id,cast:0}]})).status,409);assert.equal((await passive.read()).srv.mau.mp,1000);
const cooldown=await harness(),coolPacket={stream:cooldown.stream,seq:2,casts:[20]};assert.equal((await cooldown.command(coolPacket)).status,200);const cdMp=(await cooldown.read()).srv.mau.mp;
const cdEnter=await cooldown.call('private-farm',{o:0,viec:'vao'});assert.equal((await cooldown.command({stream:cdEnter.j.pve.stream,seq:1,casts:[20]})).status,409);assert.equal((await cooldown.read()).srv.mau.mp,cdMp);
const unearned=await harness(),unearnedHero=await unearned.read(),unearnedRows=structuredClone(unearned.storage.rows);
assert.equal((await unearned.command({stream:unearned.stream,seq:2,casts:[10],boss:{x:100,y:100}})).status,409);
assert.deepEqual(await unearned.read(),unearnedHero,'known unearned boss eligibility must fail before charging a cast');assert.deepEqual(unearned.storage.rows,unearnedRows);
const capacity=await harness();for(let seq=2;seq<=5;seq++)assert.equal((await capacity.command({stream:capacity.stream,seq,casts:Array(16).fill(10)})).status,200);
const full=await capacity.farm.peek(),fullHero=await capacity.read();assert.equal(full.casts.length,64);
assert.equal((await capacity.command({stream:capacity.stream,seq:6,casts:[10]})).status,409);assert.deepEqual(await capacity.read(),fullHero);
assert.equal((await capacity.command({stream:capacity.stream,seq:6,finish:[full.casts[0].id],casts:[10],hits:[{id:capacity.actors[0].spawn.id,cast:full.casts[0].id}]})).status,409);assert.deepEqual(await capacity.read(),fullHero);
const replaced=await capacity.command({stream:capacity.stream,seq:6,finish:[full.casts[0].id],casts:[10]});assert.equal(replaced.status,200);assert.equal(replaced.j.pve.casts.length,64);assert.equal((await capacity.read()).srv.mau.mp,fullHero.srv.mau.mp-2);
// A paid cast keeps its original damage after gear/stat changes, never a new client claim.
const frozen=await harness(),born=await frozen.command({stream:frozen.stream,seq:2,casts:[10]}),fh=await frozen.read();fh.start={...fh.start,str:1000};await frozen.save(fh);
const frozenHit=await frozen.command({stream:frozen.stream,seq:3,hits:[{id:frozen.actors[0].spawn.id,cast:born.j.pve.casts[0].id}]});assert.equal(frozenHit.status,200);assert.equal(frozenHit.j.pve.actors[0].hp,frozen.actors[0].hp-born.j.pve.casts[0].damage);
// Payment CAS races are retried within the queued DO, using the updated saved hero.
const race=await harness(),rp=race.db.prepare.bind(race.db);let raceOnce=true;
race.db.prepare=sql=>{const st=rp(sql);if(!sql.includes('AND id = ? AND ver = ?'))return st;return{bind(...args){const b=st.bind(...args);return{async run(){if(raceOnce){raceOnce=false;const hero=await race.read();hero.gold=123;await race.save(hero);}return b.run();}};}};};
assert.equal((await race.command({stream:race.stream,seq:2,casts:[10]})).status,200);assert.equal((await race.read()).gold,123);assert.equal((await race.read()).srv.mau.mp,998);
// Ambiguous D1 commit and a mode change AFTER payment never apply unpaid/denied HP.
for(const mode of ['response-lost','mode-changed']){
 const q=await harness(),prepare=q.db.prepare.bind(q.db),p={stream:q.stream,seq:2,casts:[10],hits:[{id:q.actors[0].spawn.id,cast:0}]},before=structuredClone(q.storage.rows);let once=true;
 q.db.prepare=sql=>{const st=prepare(sql);if(!sql.includes('AND id = ? AND ver = ?'))return st;return{bind(...args){const b=st.bind(...args);return{async run(){const result=await b.run();if(once){once=false;if(mode==='response-lost')throw Error(mode);const hero=await q.read();hero.srv.vt.c=1;await q.save(hero);}return result;}};}};};
 assert.equal((await q.command(p)).status,mode==='response-lost'?503:409);assert.deepEqual(q.storage.rows,before);assert.equal((await q.read()).srv.mau.mp,998);
 const hero=await q.read();hero.srv.vt.c=0;await q.save(hero);assert.equal((await q.command(p)).status,200);assert.equal((await q.read()).srv.mau.mp,998);
}
// Corrupt cast rows cannot be silently discarded or reconstructed on cold load.
for(const mutate of [s=>delete s.casts,s=>s.casts.push(structuredClone(s.casts[0])),s=>s.casts[0].damage=NaN,s=>s.casts[0].seq=999]){
 const q=await harness();assert.equal((await q.command({stream:q.stream,seq:2,casts:[10]})).status,200);mutate(q.storage.rows.get('pve:v2:zone:145:meta').stream);await assert.rejects(new PrivateFarmStore(q.storage,q.owner).peek());
}
// The DO checks the prepaid callback result instead of binding a mismatched proof.
for(const mutate of [r=>r.zone=140,r=>r.hash='b'.repeat(64),r=>r.casts[0].skill=20,r=>r.after.mp='998']){
 const q=await harness(),p={stream:q.stream,seq:2,casts:[10]},before=structuredClone(q.storage.rows),authority={owner:q.owner,hero:await q.read(),now:Date.now()};
 await assert.rejects(q.farm.command(p,authority,{pay:async intent=>{const receipt=await payPrivateCastPacket(q.env,q.owner,intent);mutate(receipt);return receipt;}}),/private-cast-payment-mismatch/);
 assert.deepEqual(q.storage.rows,before);assert.equal((await q.read()).srv.mau.mp,998);assert.equal((await q.command(p)).status,200);assert.equal((await q.read()).srv.mau.mp,998);
}
// Paid lethal hits still produce the exact source-bound immutable death/loot grant.
const kill=await harness();for(let i=0;i<2;i++)kill.storage.rows.get(`pve:v2:zone:145:actor:${i}`).hp=1;
assert.equal((await kill.command({stream:kill.stream,seq:2,casts:[14],hits:kill.actors.map(a=>({id:a.spawn.id,cast:0}))})).status,200);
const deaths=(await kill.farm.read()).deaths;assert.equal(deaths.length,2);for(const grant of deaths){const born=kill.actors.find(a=>a.spawn.id===grant.victim.id);assert.ok(born);assert.equal(grant.victim.tpl,born.spawn.tpl);assert.equal(grant.victim.lvl,born.spawn.lvl);assert.equal(grant.loot.se,born.spawn.se);assert.equal(grant.victim.dropFile,born.spawn.dropFile);}
await kill.farm.publish(kill.db);const claim=await kill.call('nhip',{o:0,s:{z:145,x:100,y:100,c:0},hp:100,mp:100});assert.equal(claim.status,200);assert.equal(claim.j.pveKq.kn,deaths.reduce((sum,g)=>sum+g.kn,0));
const single=await harness(),one=await single.command({stream:single.stream,seq:2,casts:[10],hits:[{id:single.actors[0].spawn.id,cast:0}]});assert.equal(one.status,200);
const singleBefore=structuredClone(single.storage.rows);assert.equal((await single.command({stream:single.stream,seq:3,hits:[{id:single.actors[0].spawn.id,cast:one.j.pve.casts[0].id}]})).status,409,'a one-projectile paid cast cannot hit its victim again');assert.deepEqual(single.storage.rows,singleBefore);
const singleMp=(await single.read()).srv.mau.mp;assert.equal((await single.command({stream:single.stream,seq:3,casts:[14],hits:[{id:single.actors[0].spawn.id,cast:one.j.pve.casts[0].id}]})).status,409);assert.equal((await single.read()).srv.mau.mp,singleMp,'source quota denial precedes any new prepayment');
const realNow=Date.now;let wall=realNow();Date.now=()=>wall;
try{
 const timed=await harness(),start=await timed.command({stream:timed.stream,seq:2,casts:[10]}),c=start.j.pve.casts[0],before=structuredClone(timed.storage.rows),hero=await timed.read();
 assert.equal(c.expires,c.at+c.envelope.windowMs+2000);wall=c.expires;
 assert.equal((await timed.command({stream:timed.stream,seq:3,casts:[14],hits:[{id:timed.actors[0].spawn.id,cast:c.id}]})).status,409);assert.deepEqual(timed.storage.rows,before);assert.deepEqual(await timed.read(),hero);
 assert.equal((await timed.command({stream:timed.stream,seq:3})).status,200);assert.equal((await timed.farm.peek()).casts.length,0,'successful next command prunes expired identities without new charges');
 wall=realNow();const throttle=await harness(),tb=await throttle.command({stream:throttle.stream,seq:2,casts:[10]}),tc=tb.j.pve.casts[0],budget=throttle.storage.rows.get('pve:v2:budget');budget.tokens=0;budget.last=wall;
 assert.equal((await throttle.command({stream:throttle.stream,seq:3,hits:[{id:throttle.actors[0].spawn.id,cast:tc.id}]})).status,200);assert.equal((await throttle.farm.peek()).casts[0].used,0,'global budget rejection must not consume native quota');assert.equal((await throttle.farm.peek()).actors[0].hp,throttle.actors[0].hp);
 wall+=200;assert.equal((await throttle.command({stream:throttle.stream,seq:4,hits:[{id:throttle.actors[0].spawn.id,cast:tc.id}]})).status,200);assert.equal((await throttle.farm.peek()).casts[0].used,1);
 wall=realNow();const pulses=await harness(),bp=await pulses.command({stream:pulses.stream,seq:2,casts:[14]}),bound=bp.j.pve.casts[0];assert.ok(bound.envelope.perTarget>1);
 for(let n=0;n<bound.envelope.perTarget;n++){wall+=200;assert.equal((await pulses.command({stream:pulses.stream,seq:3+n,hits:[{id:pulses.actors[0].spawn.id,cast:bound.id}]})).status,200);}
 assert.equal((await pulses.farm.peek()).casts[0].used,bound.envelope.perTarget);const pulseRows=structuredClone(pulses.storage.rows);wall+=200;assert.equal((await pulses.command({stream:pulses.stream,seq:3+bound.envelope.perTarget,hits:[{id:pulses.actors[0].spawn.id,cast:bound.id}]})).status,409);assert.deepEqual(pulses.storage.rows,pulseRows);
}finally{Date.now=realNow;}
const freshVictim=await harness();freshVictim.storage.rows.get('pve:v2:zone:145:actor:0').hp=1;const fk=await freshVictim.command({stream:freshVictim.stream,seq:2,casts:[10],hits:[{id:freshVictim.actors[0].spawn.id,cast:0}]});assert.equal(fk.status,200);
const respawn=await freshVictim.command({stream:freshVictim.stream,seq:3,spawn:[{i:0,x:110,y:100}]}),bornAgain=respawn.j.pve.actors.find(a=>a.i===0);assert.ok(bornAgain);assert.notEqual(bornAgain.spawn.id,freshVictim.actors[0].spawn.id);assert.equal((await freshVictim.command({stream:freshVictim.stream,seq:4,hits:[{id:bornAgain.spawn.id,cast:fk.j.pve.casts[0].id}]})).status,409,'new actor generation does not reset cast total quota');
const multi=await harness(),twice=await multi.command({stream:multi.stream,seq:2,casts:[10,10],hits:[{id:multi.actors[0].spawn.id,cast:0},{id:multi.actors[0].spawn.id,cast:1}]});assert.equal(twice.status,200);assert.equal((await multi.read()).srv.mau.mp,996);assert.ok(twice.j.pve.casts.every(c=>c.used===1));
for(const targets of [[0,0],[0,1]]){const q=await harness(),before=structuredClone(q.storage.rows);assert.equal((await q.command({stream:q.stream,seq:2,casts:[10],hits:targets.map(i=>({id:q.actors[i].spawn.id,cast:0}))})).status,409);assert.deepEqual(q.storage.rows,before);assert.equal((await q.read()).srv.mau.mp,1000,'deterministic native quota overflow must not charge a new cast');}
for(const mutate of [c=>delete c.envelope,c=>c.used=2,c=>c.targets=[[0,999999,1]],c=>c.expires++]){const q=await harness();assert.equal((await q.command({stream:q.stream,seq:2,casts:[10]})).status,200);mutate(q.storage.rows.get('pve:v2:zone:145:meta').stream.casts[0]);await assert.rejects(new PrivateFarmStore(q.storage,q.owner).peek());}
const legacy=await harness();await legacy.command({stream:legacy.stream,seq:2,casts:[10],hits:[{id:legacy.actors[0].spawn.id,cast:0}]});const legacyHp=(await legacy.farm.peek()).actors[0].hp,old=legacy.storage.rows.get('pve:v2:zone:145:meta').stream;old.v=2;for(const c of old.casts)for(const k of ['envelope','expires','used','targets'])delete c[k];assert.equal((await legacy.command({stream:legacy.stream,seq:3})).status,200);assert.equal((await legacy.farm.peek()).casts.length,0);assert.equal((await legacy.farm.peek()).actors[0].hp,legacyHp);assert.equal((await legacy.read()).srv.mau.mp,998,'legacy unbounded identities cancel rather than gaining a fresh source allowance');
const refresh=await harness(),refreshPacket={stream:refresh.stream,seq:2,casts:[14],hits:refresh.actors.map(a=>({id:a.spawn.id,cast:0}))};refresh.storage.mode='reject';assert.equal((await refresh.command(refreshPacket)).status,503);const paidRefresh=await refresh.read(),originalSkill=CATALOG.skills[14];
try{CATALOG.skills[14]=structuredClone(originalSkill);CATALOG.skills[14].levels[0].envelope.perTarget=1;CATALOG.skills[14].levels[0].envelope.total=1;CATALOG.skills[14].kind='passive';CATALOG.skills[14].max=0;refresh.storage.mode='';const recovered=await refresh.command(refreshPacket);assert.equal(recovered.status,200,'a smaller current source envelope cannot invalidate the already paid frozen proof');assert.deepEqual(recovered.j.pve.casts[0].envelope,paidRefresh.srv.privateCastPayments.packets[0].casts[0].envelope);assert.equal(recovered.j.pve.casts[0].kind,paidRefresh.srv.privateCastPayments.packets[0].casts[0].kind);assert.equal(recovered.j.pve.casts[0].damage,paidRefresh.srv.privateCastPayments.packets[0].casts[0].damage);assert.equal((await refresh.read()).srv.mau.mp,998);}finally{CATALOG.skills[14]=originalSkill;}
console.log('Private gateway paid-cast binding: real D1 debit once for AOE/delayed hits, durable UUID and damage, strict index/ID/legacy-skill rejection, replay, coldload, finish, reenter cooldown, prepayment denial and ambiguous DO persistence checked. Source projectile windows/quotas enforced; exact collision geometry, DOT/trigger/aura, spatial and authoritative pulse mana remain activation gates.');
