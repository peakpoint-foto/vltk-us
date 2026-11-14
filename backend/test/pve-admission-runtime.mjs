// Admission/HP observations only; real Worker/D1/DO restart, fixed test executor.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,join,dirname,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {compilePveNavigation} from '../src/pve-navigation.js';
import CATALOG from '../src/pve-catalog.json';
import {mauQuai} from '../src/mobhp.js';
import {nativeAssets} from './pve-fixtures.mjs';
const modules=process.env.AUDIT_TOOL_MODULES||'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules';
const require=createRequire(join(resolve(modules),'_pve_admission_audit.cjs'));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare'),{build}=require('esbuild');
const root=fileURLToPath(new URL('../../',import.meta.url));
// Test-only server mutation exercises real DO durability; never exported by production.
const bundle=await build({stdin:{resolveDir:root,contents:`
export { default, Phong } from './backend/src/index.js';
import {PveWorld,admitSharedPveWorld} from './backend/src/phong/pve-world.js';
import {qcEvent} from './backend/src/phong/qc-storage.js';
import {issuePveActionStream,runPveAction} from './backend/src/phong/pve-action.js';
export class FixturePveWorld extends PveWorld {
  async fetch(request){
    if(new URL(request.url).pathname==='/_fixture/deaths'){
      const {zone}=await request.json();await admitSharedPveWorld(this.host,zone);
      return Response.json({observations:[...this.host.qc.get(zone).mobs.values()].filter(a=>a.pveDeath).map(a=>a.pveDeath)});
    }
    if(new URL(request.url).pathname==='/_fixture/fail-death'){
      const {context,packet}=await request.json(),prior=this.host.state,storage=prior.storage;let staged=false;
      this.host.state={storage:{list:(...args)=>storage.list(...args),transaction:work=>storage.transaction(tx=>work({
        put:async(key,value)=>{await tx.put(key,value);if(value.type==='mob'&&value.value.pveDeath){staged=true;throw Error('fixture death row staged');}},
        delete:key=>tx.delete(key),setAlarm:at=>tx.setAlarm(at),deleteAlarm:()=>tx.deleteAlarm()
      }))}};
      try{return Response.json(await runPveAction(this.host,context,packet,intent=>{const q=this.host.qc.get(context.zone),a=q.mobs.get(intent.target);a.hp--;q.rev++;return{target:a.u,hp:a.hp};}));}
      catch(error){if(error.message!=='fixture death row staged')throw error;return Response.json({staged},{status:503});}
      finally{this.host.state=prior;}
    }
    if(new URL(request.url).pathname==='/_fixture/stream'){
      return Response.json(await issuePveActionStream(this.host,await request.json()));
    }
    if(new URL(request.url).pathname==='/_fixture/action'){
      const {context,packet}=await request.json();
      // Fixed test mutation, not a native damage implementation or public route.
      return Response.json(await runPveAction(this.host,context,packet,intent=>{const q=this.host.qc.get(context.zone),a=q.mobs.get(intent.target);a.hp--;q.rev++;return {target:a.u,hp:a.hp};}));
    }
    if(new URL(request.url).pathname==='/_fixture/damage'){
      await qcEvent(this.host,()=>{const q=this.host.qc.get(19);q.mobs.get([...q.mobs.keys()].sort()[0]).hp-=1;q.rev++;});
      return new Response('committed');
    }
    return super.fetch(request);
  }
}`},bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const temp=await mkdtemp(join(tmpdir(),'vltk-pve-admission-'));let enabled=true;
const start=()=>new Miniflare(convertV4MiniflareOptions({resourcePersistencePath:temp,workers:[{name:'pve-admission-audit',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'isolated-pve-admission-only'},durableObjects:{PHONG:{className:'Phong',useSQLite:true},PVE_WORLDS:{className:'FixturePveWorld',useSQLite:true}},bindings:{SESSION_KEY:'isolated-pve-admission-fixture',...(enabled?{PVE_ACTOR_PREVIEW:'1'}:{})},serviceBindings:{ASSETS:nativeAssets.fetch}}]}));
let mf=start(),cookie='',passed=0;
const pass=name=>{passed++;console.log('PASS '+name);};
const call=async(path,body,status=200,method='POST')=>{const r=await mf.dispatchFetch('https://pve-admission-audit.test'+path,{method,headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});assert.equal(r.status,status,await r.clone().text());return {cookie:r.headers.get('set-cookie'),j:await r.json()};};
try{
  let db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');
  try{for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
  await call('/api/pve-world',{o:0,cid:1,zone:19},401);pass('preview route requires production session authentication');
  await call('/api/pve-stream',{o:0,cid:1,zone:19,membership:crypto.randomUUID()},401);pass('action stream issuance requires production session authentication');
  cookie=(await call('/api/dang-ky',{ten:'pvefixture',mk:'local-pve-fixture-123'})).cookie.split(';')[0];
  const nav=compilePveNavigation(CATALOG.zones['19'].navigation),[x,y]=nav.center(nav.cells[1000]);
  const base={name:'PVERuntime',lvl:30,exp:42,gold:1234,bag:[{u:1,k:'ms:71',n:2,x:0,y:0}],skills:{},equip:{},attr:{},viTri:{z:19,x,y}};
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(base)).run();
  const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first()).data);
  const cid=(await db.prepare('SELECT id FROM characters WHERE user_id=1 AND slot=0').first()).id,body={o:0,cid,zone:19};
  await db.prepare("CREATE TRIGGER fail_pve BEFORE UPDATE OF data ON characters BEGIN SELECT RAISE(ABORT,'fixture actor admission aborted'); END").run();
  try{const failed=await call('/api/pve-world',body,500);assert.equal(failed.j.pve,undefined);assert.deepEqual(await read(),base);}finally{await db.prepare('DROP TRIGGER fail_pve').run();}
  pass('aborted D1 admission publishes no actor snapshot and preserves all assets');
  await db.prepare("CREATE TRIGGER fail_visit_insert BEFORE INSERT ON pve_visits BEGIN SELECT RAISE(ABORT,'fixture visit registration aborted'); END").run();
  try{await call('/api/pve-world',body,500);assert.deepEqual(await read(),base);assert.equal((await db.prepare('SELECT count(*) n FROM pve_visits').first()).n,0);}finally{await db.prepare('DROP TRIGGER fail_visit_insert').run();}
  pass('failed visit registration rolls back preceding character actor snapshot');
  const admissions=await Promise.all([call('/api/pve-world',body),call('/api/pve-world',body)]),first=admissions[0].j.pve;assert.deepEqual(first,admissions[1].j.pve);assert.equal(first.world.actors.length,828);assert.equal(new Set(first.world.actors.map(a=>a.id)).size,828);
  const source=JSON.parse(readFileSync(join(root,'assets/data/pve-native/19.json'))),records=new Map(source.spawns.map(r=>[r.key,r]));
  for(const a of first.world.actors){const src=records.get(a.spawn);assert.equal(a.x,src.native_x);assert.equal(a.y,src.native_y);assert.equal(a.level,25);assert.equal(a.series,src.series);assert.equal(a.hpMax,mauQuai(a.tpl,a.series,a.level));assert.equal(a.hp,a.hpMax);}
  let hero=await read();assert.deepEqual({...hero,srv:undefined},{...base,srv:undefined});assert.equal(hero.srv.pve.actors,undefined);assert.equal(hero.srv.pve.world.actors,undefined);pass('competing HTTP admissions converge to shared native828-actor world without rewards');
  const streamBody={...body,membership:first.epoch},beforeStream=await read(),issued=(await call('/api/pve-stream',streamBody)).j.action;
  assert.equal(issued.cid,cid);assert.equal(issued.membership,first.epoch);assert.equal(issued.seq,0);assert.deepEqual((await call('/api/pve-stream',streamBody)).j.action,issued);assert.deepEqual(await read(),beforeStream);pass('authenticated HTTP stream issuance is stable and does not write character assets');
  const mainCookie=cookie;cookie=(await call('/api/dang-ky',{ten:'pvepeer',mk:'local-pve-peer-123'})).cookie.split(';')[0];const peerCookie=cookie;
  const peerBase={...base,name:'PVEPeer',gold:789};await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(2,0,?)').bind(JSON.stringify(peerBase)).run();
  const peerCid=(await db.prepare('SELECT id FROM characters WHERE user_id=2 AND slot=0').first()).id,peerBody={...body,cid:peerCid};
  const peer=(await call('/api/pve-world',peerBody)).j.pve;assert.notEqual(peer.cid,first.cid);assert.notEqual(peer.epoch,first.epoch);assert.deepEqual(peer.world,first.world);pass('two production sessions and distinct CIDs share actor identity with separate admission membership');
  const worlds=await mf.getDurableObjectNamespace('PVE_WORLDS'),world=worlds.get(worlds.idFromName('field-19'));assert.equal((await world.fetch('https://fixture/_fixture/damage',{method:'POST'})).status,200);
  const damaged=(await call('/api/pve-world',peerBody)).j.pve;assert.equal(damaged.world.actors[0].hp,first.world.actors[0].hp-1);cookie=mainCookie;assert.deepEqual((await call('/api/pve-world',body)).j.pve.world,damaged.world);const progressed=await read();pass('committed server-side HP mutation is visible to both authenticated CIDs');
  await mf.dispose();mf=start();db=await mf.getD1Database('DB');const resumed=(await call('/api/pve-world',body)).j.pve;assert.equal(resumed.epoch,first.epoch);assert.deepEqual(resumed.world,damaged.world);assert.deepEqual(await read(),progressed);cookie=peerCookie;assert.deepEqual((await call('/api/pve-world',peerBody)).j.pve.world,resumed.world);cookie=mainCookie;pass('real workerd disk restart preserves shared actor identity and damaged HP for both CIDs');
  assert.deepEqual((await call('/api/pve-stream',streamBody)).j.action,issued);pass('HTTP stream identity survives real workerd disk restart');
  const forged=structuredClone(progressed);forged.srv.pve.epoch=crypto.randomUUID();forged.srv.pve.actors=[{hp:0}];forged.srv.pve.world.epoch=crypto.randomUUID();forged.srv.pve.visit=123;
  await call('/api/nv/0',{hero:forged},200,'PUT');assert.deepEqual((await read()).srv.pve,progressed.srv.pve);const erased=await read();delete erased.srv;await call('/api/nv/0',{hero:erased},200,'PUT');assert.deepEqual((await read()).srv.pve,progressed.srv.pve);pass('authenticated character save cannot forge or erase protected actor state');
  for(const packet of [{...body,actors:[]},{...body,k:[[19,11,1,0,0,x,y]]}])await call('/api/pve-world',packet,400);assert.deepEqual((await read()).srv.pve,progressed.srv.pve);pass('client actor/death declarations cannot enter the admission contract');
  const beforeDisabled=await read();enabled=false;await mf.dispose();mf=start();db=await mf.getD1Database('DB');await call('/api/pve-world',body,404);await call('/api/pve-stream',streamBody,404);assert.deepEqual(await read(),beforeDisabled);pass('preview is unavailable without explicit binding and cannot mutate persisted state');
  enabled=true;await mf.dispose();mf=start();db=await mf.getD1Database('DB');assert.deepEqual((await call('/api/pve-world',body)).j.pve,resumed);pass('reenabling preview resumes the same committed world rather than resetting it');
  await call('/api/nhip',{o:0,s:{z:319,x:100,y:100}});await call('/api/nhip',{o:0,s:{z:19,x,y}});assert.equal((await db.prepare('SELECT revision FROM pve_visits WHERE character_id=?').bind(cid).first()).revision,2);
  const beforeRotation=await read();await db.prepare("CREATE TRIGGER fail_visit_update BEFORE UPDATE ON pve_visits BEGIN SELECT RAISE(ABORT,'fixture visit rotation aborted'); END").run();
  try{await call('/api/pve-world',body,500);assert.deepEqual(await read(),beforeRotation);}finally{await db.prepare('DROP TRIGGER fail_visit_update').run();}
  const rotated=(await call('/api/pve-world',body)).j.pve;assert.notEqual(rotated.epoch,resumed.epoch);assert.equal(rotated.visit,2);assert.deepEqual(rotated.world,resumed.world);pass('pulse map changes rotate membership only; failed visit CAS preserves previous membership');
  const savedTypes=[];
  for(const z of ['319','19',19]){const candidate=await read();candidate.viTri={...candidate.viTri,z,x:String(x),y:String(y),facing:'preserved'};await call('/api/nv/0',{hero:candidate},200,'PUT');const stored=await read();savedTypes.push([typeof stored.viTri.z,typeof stored.viTri.x,typeof stored.viTri.y]);assert.equal(stored.viTri.facing,'preserved');}
  const aliasReentry=(await call('/api/pve-world',body)).j.pve;assert.notEqual(aliasReentry.epoch,rotated.epoch);assert.equal(aliasReentry.visit,4);assert.deepEqual(aliasReentry.world,resumed.world);assert.ok(savedTypes.every(types=>types.every(type=>type==='number')));pass('HTTP PUT aliases retain reentry history and cannot heal or replace shared actors');
  await call('/api/pve-stream',streamBody,409);const rotatedStream=(await call('/api/pve-stream',{...body,membership:aliasReentry.epoch})).j.action;assert.notEqual(rotatedStream.id,issued.id);pass('reentry retires old stream and requires current D1 membership');
  await db.prepare('DELETE FROM characters WHERE user_id=1').run();assert.equal((await db.prepare('SELECT count(*) n FROM pve_visits WHERE character_id=?').bind(cid).first()).n,0);const replacement={...base,name:'Replacement',gold:777};await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(replacement)).run();await call('/api/pve-world',body,409);await call('/api/pve-stream',{...body,membership:aliasReentry.epoch},409);assert.deepEqual(await read(),replacement);pass('stale CID request cannot create actors on replacement character; old visit row cascades');
  const actionContext={cid,zone:19,visit:4,membership:aliasReentry.epoch,world:resumed.world.epoch,nativeSource:resumed.world.nativeSource,hpSource:resumed.world.hpSource};
  let actionNS=await mf.getDurableObjectNamespace('PVE_WORLDS'),actionStub=actionNS.get(actionNS.idFromName('field-19'));
  const streamResponse=await actionStub.fetch('https://fixture/_fixture/stream',{method:'POST',body:JSON.stringify(actionContext)});assert.equal(streamResponse.status,200);const stream=await streamResponse.json(),actionPacket={stream:stream.id,seq:1,intent:{type:'attack',target:resumed.world.actors[0].id,skill:0}};
  const applyResponse=await actionStub.fetch('https://fixture/_fixture/action',{method:'POST',body:JSON.stringify({context:actionContext,packet:actionPacket})});assert.equal(applyResponse.status,200);const applied=await applyResponse.json();assert.equal(applied.replayed,false);assert.equal(applied.result.hp,resumed.world.actors[0].hp-1);
  await mf.dispose();mf=start();db=await mf.getD1Database('DB');actionNS=await mf.getDurableObjectNamespace('PVE_WORLDS');actionStub=actionNS.get(actionNS.idFromName('field-19'));
  const replayResponse=await actionStub.fetch('https://fixture/_fixture/action',{method:'POST',body:JSON.stringify({context:actionContext,packet:actionPacket})});assert.equal(replayResponse.status,200);const replay=await replayResponse.json();assert.equal(replay.replayed,true);assert.deepEqual(replay.result,applied.result);
  const afterAction=await actionStub.fetch('https://fixture/admit',{method:'POST',body:JSON.stringify({zone:19})});assert.equal((await afterAction.json()).world.actors[0].hp,applied.result.hp);assert.deepEqual(await read(),replacement);pass('internal sequencer commits actor mutation and ACK together; replay after real restart does not apply twice');
  const supplementalWorlds=[];
  for(const [zone,tpl,level,hp,count] of [[224,44,85,20420,5],[2,63,90,25800,5],[41,539,45,1,1],[179,544,25,420,10],[341,673,95,25000,281]]){
    const ns=await mf.getDurableObjectNamespace('PVE_WORLDS'),stub=ns.get(ns.idFromName('field-'+zone)),response=await stub.fetch('https://fixture/admit',{method:'POST',body:JSON.stringify({zone})});
    assert.equal(response.status,200,await response.clone().text());const world=(await response.json()).world,actors=world.actors.filter(a=>a.tpl===tpl&&a.kind===0);assert.equal(actors.length,count);
    for(const a of actors){assert.equal(a.level,level);assert.equal(a.hpMax,hp);assert.equal(a.hp,hp);}assert.equal(world.hpSource,CATALOG.hpSource);supplementalWorlds.push(world);pass(`real DO admission uses native HP for zone${zone}/template${tpl}`);
  }
  await mf.dispose();mf=start();db=await mf.getD1Database('DB');
  for(const prior of supplementalWorlds){const ns=await mf.getDurableObjectNamespace('PVE_WORLDS'),response=await ns.get(ns.idFromName('field-'+prior.zone)).fetch('https://fixture/admit',{method:'POST',body:JSON.stringify({zone:prior.zone})});assert.equal(response.status,200);assert.deepEqual((await response.json()).world,prior);}
  assert.deepEqual(await read(),replacement);pass('five supplemental worlds survive real disk restart without changing character assets');
  const deathWorld=supplementalWorlds.find(w=>w.zone===41),deathActor=deathWorld.actors.find(a=>a.tpl===539&&a.kind===0),replacementCid=(await db.prepare('SELECT id FROM characters WHERE user_id=1 AND slot=0').first()).id;
  const deathContext={cid:replacementCid,zone:41,visit:0,membership:crypto.randomUUID(),world:deathWorld.epoch,nativeSource:deathWorld.nativeSource,hpSource:deathWorld.hpSource};
  let deathNS=await mf.getDurableObjectNamespace('PVE_WORLDS'),deathStub=deathNS.get(deathNS.idFromName('field-41'));
  const deathIssued=await deathStub.fetch('https://fixture/_fixture/stream',{method:'POST',body:JSON.stringify(deathContext)});assert.equal(deathIssued.status,200);const deathStream=await deathIssued.json(),deathPacket={stream:deathStream.id,seq:1,intent:{type:'attack',target:deathActor.id,skill:0}};
  const beforeDeathD1=(await db.prepare('SELECT id,data,ver FROM characters ORDER BY id').all()).results;
  const injected=await deathStub.fetch('https://fixture/_fixture/fail-death',{method:'POST',body:JSON.stringify({context:deathContext,packet:deathPacket})});assert.equal(injected.status,503);assert.equal((await injected.json()).staged,true);
  const noDeaths=await deathStub.fetch('https://fixture/_fixture/deaths',{method:'POST',body:JSON.stringify({zone:41})});assert.deepEqual((await noDeaths.json()).observations,[]);
  const alive=await deathStub.fetch('https://fixture/admit',{method:'POST',body:JSON.stringify({zone:41})}),aliveWorld=(await alive.json()).world;assert.equal(aliveWorld.actors.find(a=>a.id===deathActor.id).hp,1);assert.equal(aliveWorld.rev,deathWorld.rev);
  const unchangedStream=await deathStub.fetch('https://fixture/_fixture/stream',{method:'POST',body:JSON.stringify(deathContext)});assert.equal((await unchangedStream.json()).seq,0);assert.deepEqual((await db.prepare('SELECT id,data,ver FROM characters ORDER BY id').all()).results,beforeDeathD1);pass('real SQLite mid-transaction death put failure rolls HP observation revision and ACK back');
  const died=await deathStub.fetch('https://fixture/_fixture/action',{method:'POST',body:JSON.stringify({context:deathContext,packet:deathPacket})});assert.equal(died.status,200);const deathAck=await died.json();assert.equal(deathAck.replayed,false);assert.equal(deathAck.result.hp,0);
  const observedResponse=await deathStub.fetch('https://fixture/_fixture/deaths',{method:'POST',body:JSON.stringify({zone:41})}),observed=(await observedResponse.json()).observations;assert.equal(observed.length,1);assert.equal(observed[0].facts.actor,deathActor.id);assert.equal(observed[0].facts.tpl,539);assert.equal(observed[0].fromHp,1);assert.deepEqual(observed[0].context,deathContext);assert.equal(observed[0].action.seq,1);assert.equal(observed[0].action.stream,deathStream.id);
  const deadPublic=await deathStub.fetch('https://fixture/admit',{method:'POST',body:JSON.stringify({zone:41})}),deadWorld=(await deadPublic.json()).world;assert.equal(deadWorld.actors.find(a=>a.id===deathActor.id).hp,0);assert.ok(deadWorld.actors.every(a=>!Object.hasOwn(a,'pveDeath')));assert.deepEqual((await db.prepare('SELECT id,data,ver FROM characters ORDER BY id').all()).results,beforeDeathD1);pass('native HP1 crossing commits one private observation with ACK without economic side effects');
  await mf.dispose();mf=start();db=await mf.getD1Database('DB');deathNS=await mf.getDurableObjectNamespace('PVE_WORLDS');deathStub=deathNS.get(deathNS.idFromName('field-41'));
  const deathReplayResponse=await deathStub.fetch('https://fixture/_fixture/action',{method:'POST',body:JSON.stringify({context:deathContext,packet:deathPacket})});assert.equal(deathReplayResponse.status,200);const deathReplay=await deathReplayResponse.json();assert.equal(deathReplay.replayed,true);assert.deepEqual(deathReplay.result,deathAck.result);
  const recovered=await deathStub.fetch('https://fixture/_fixture/deaths',{method:'POST',body:JSON.stringify({zone:41})});assert.deepEqual((await recovered.json()).observations,observed);assert.deepEqual((await db.prepare('SELECT id,data,ver FROM characters ORDER BY id').all()).results,beforeDeathD1);pass('real workerd restart replays death ACK without a second observation or changed character assets');
  console.log(`${passed} PvE admission/observation workerd/D1 checks passed; no combat/reward authority claim`);
}finally{
  await mf.dispose();const absolute=resolve(temp);
  if(dirname(absolute)!==resolve(tmpdir())||!basename(absolute).startsWith('vltk-pve-admission-'))throw new Error('Unsafe PvE fixture cleanup');
  await rm(absolute,{recursive:true,force:true});
}
