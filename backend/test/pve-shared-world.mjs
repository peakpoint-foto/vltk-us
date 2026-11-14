import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadQc,qcEvent} from '../src/phong/qc-storage.js';
import CATALOG from '../src/pve-catalog.json';
import {mauQuai} from '../src/mobhp.js';
const root=new URL('../../',import.meta.url);
const assets={fetch:async request=>{const url=new URL(request.url??request);if(!/^\/assets\/data\/pve-native\/\d+\.json$/.test(url.pathname))return new Response('',{status:404});return new Response(readFileSync(new URL('.'+url.pathname,root)));}};
function storage(){
  const store={rows:new Map(),fail:false,ambiguous:false,async list({prefix}){return new Map([...this.rows].filter(([k])=>k.startsWith(prefix)).map(([k,v])=>[k,structuredClone(v)]));},async transaction(work){
    const next=structuredClone(this.rows),txn={put:async(k,v)=>{next.set(k,structuredClone(v));},delete:async k=>next.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}};
    const result=await work(txn);if(this.fail)throw Error('fixture world write failed');this.rows=next;if(this.ambiguous){this.ambiguous=false;throw Error('fixture ambiguous world write');}return result;
  }};return store;
}
const host=(store,customAssets=assets)=>({state:{storage:store},env:{ASSETS:customAssets,PVE_ACTOR_PREVIEW:'1'},socks:new Set()});
const open=async ph=>{const{admitSharedPveWorld}=await import('../src/phong/pve-world.js');return admitSharedPveWorld(ph,19);};
let passed=0,failed=0;
const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
await test('native source loader verifies full source and rejects unsupported region',async()=>{
  const{loadNativePveSource}=await import('../src/pve-native-source.js');const data=await loadNativePveSource({ASSETS:assets},19);assert.equal(data.spawns.length,828);assert.equal(data.worldPolicy.levelAuto,1);assert.deepEqual(data.worldPolicy.level,[25,25]);assert.equal(data.worldPolicy.seriesAuto,0);const other=await loadNativePveSource({ASSETS:assets},342);assert.equal(other.spawns.length,748);assert.equal(other.nativePath,other.worldPolicy.path);await assert.rejects(loadNativePveSource({ASSETS:assets},999999));
});
await test('wrong asset hash, oversized body and missing source fail before actor publication',async()=>{
  for(const response of [()=>new Response('{}'),()=>new Response(new Uint8Array(CATALOG.zones[19].nativeSpawns.bytes+1)),()=>new Response('',{status:404})]){const store=storage(),ph=host(store,{fetch:async()=>response()});await assert.rejects(open(ph),e=>e.code==='pve-source');assert.equal(store.rows.size,0);}
});
await test('stalled fetch or body times out, cancels and permits a recovered source retry',async()=>{
  const{loadNativePveSource}=await import('../src/pve-native-source.js');
  for(const stage of ['fetch','body']){
    let requestSignal,cancelled=false,recovered=false;
    const binding={fetch:async request=>{requestSignal=request.signal;if(recovered)return assets.fetch(request);if(stage==='fetch')return new Promise((_,reject)=>request.signal.addEventListener('abort',()=>reject(Error('fixture aborted')),{once:true}));return new Response(new ReadableStream({cancel(){cancelled=true;}}));}};
    const timer=globalThis.setTimeout;let fire;
    globalThis.setTimeout=(fn,ms,...args)=>{if(ms===15000){fire=fn;return 0;}return timer(fn,ms,...args);};
    try{const pending=loadNativePveSource({ASSETS:binding},19);await Promise.resolve();await Promise.resolve();assert.equal(typeof fire,'function');fire();await assert.rejects(pending,e=>e.code==='pve-source');assert.ok(requestSignal.aborted);if(stage==='body')assert.ok(cancelled);}finally{globalThis.setTimeout=timer;}
    recovered=true;assert.equal((await loadNativePveSource({ASSETS:binding},19)).spawns.length,828);
  }
});
await test('pending source loads cannot be evicted to create unbounded parallel fetches',async()=>{
  const{loadNativePveSource}=await import('../src/pve-native-source.js');let calls=0;const releases=[];
  const binding={fetch:async request=>{calls++;await new Promise(resolve=>releases.push(resolve));return assets.fetch(request);}},zones=[19,2,21,3],pending=zones.map(zone=>loadNativePveSource({ASSETS:binding},zone));
  const extra=loadNativePveSource({ASSETS:binding},7).then(()=>({}),error=>({error}));
  try{assert.equal(calls,4);const again=loadNativePveSource({ASSETS:binding},19);assert.equal(calls,4);for(const release of releases)release();assert.equal((await extra).error?.code,'pve-source');await Promise.all([...pending,again]);const recovered=loadNativePveSource({ASSETS:binding},7);releases.at(-1)();assert.equal((await recovered).zone,7);}finally{for(const release of releases)release();await Promise.allSettled([...pending,extra]);}
});
await test('native world contains828 source placements, fixed level and preserved series/coordinates',async()=>{
  const ph=host(storage()),world=await open(ph),native=JSON.parse(readFileSync(new URL('assets/data/pve-native/19.json',root)));
  assert.equal(world.v,2);assert.equal(world.zone,19);assert.equal(world.actors.length,828);assert.equal(new Set(world.actors.map(a=>a.id)).size,828);
  const originals=new Map(native.spawns.map(r=>[r.key,r]));for(const actor of world.actors){const src=originals.get(actor.spawn);assert.ok(src);assert.equal(actor.x,src.native_x);assert.equal(actor.y,src.native_y);assert.equal(actor.level,25);assert.equal(actor.series,src.series);assert.equal(actor.hpMax,mauQuai(actor.tpl,actor.series,actor.level));assert.equal(actor.hp,actor.hpMax);assert.ok(actor.id.startsWith(world.epoch+':'));}
});
await test('two independent admissions receive the same actor identity and HP',async()=>{
  const ph=host(storage()),[a,b]=await Promise.all([open(ph),open(ph)]);assert.deepEqual(a,b);
});
await test('committed damage is shared and survives heap reload without healing',async()=>{
  const store=storage(),ph=host(store),first=await open(ph);await qcEvent(ph,()=>{const q=ph.qc.get(19),a=q.mobs.get(first.actors[0].id);a.hp-=1;q.rev++;});const second=await open(ph);assert.equal(second.actors[0].hp,first.actors[0].hp-1);const next=host(store);assert.deepEqual(await open(next),second);
});
await test('durable storage key ordering cannot reorder public actor snapshots',async()=>{
  const store=storage(),world=await open(host(store));store.rows=new Map([...store.rows].reverse());assert.deepEqual(await open(host(store)),world);
});
await test('failed storage admission publishes no canonical world and can retry once',async()=>{
  const store=storage(),ph=host(store);store.fail=true;await assert.rejects(open(ph),/fixture world write failed/);assert.equal(store.rows.size,0);store.fail=false;const world=await open(ph);assert.equal(world.actors.length,828);assert.equal((await open(ph)).epoch,world.epoch);
});
await test('ambiguous storage result reloads the committed generation before retry',async()=>{
  const store=storage(),ph=host(store);store.ambiguous=true;await assert.rejects(open(ph),/ambiguous/);const saved=[...store.rows.values()].find(r=>r.type==='meta').value.epoch;assert.equal((await open(ph)).epoch,saved);
});
await test('missing actor or corrupt stored HP fails closed without respawning',async()=>{
  for(const corrupt of ['missing','hp']){const store=storage(),ph=host(store);await open(ph);const entry=[...store.rows].find(([,r])=>r.type==='mob');if(corrupt==='missing')store.rows.delete(entry[0]);else entry[1].value.hp=null;const before=structuredClone(store.rows);await assert.rejects(open(host(store)));assert.deepEqual(store.rows,before);}
});
await test('changed live source metadata never resets actors or world epoch',async()=>{
  const store=storage(),ph=host(store);await open(ph);const meta=[...store.rows.values()].find(r=>r.type==='meta');meta.value.nativeSource='0'.repeat(64);const before=structuredClone(store.rows);await assert.rejects(open(host(store)));assert.deepEqual(store.rows,before);
});
await test('corrupt persisted projection fails closed without changing world state',async()=>{
  const store=storage();await open(host(store));const meta=[...store.rows.values()].find(r=>r.type==='meta');meta.value.projection={scale:0,originMps:['corrupt',null]};const before=structuredClone(store.rows);await assert.rejects(open(host(store)),e=>e.code==='pve-world');assert.deepEqual(store.rows,before);
});
await test('membership rejects foreign source hashes and embedded private actors',async()=>{
  const{admitPveWorld}=await import('../src/pve-world.js');const world=await open(host(storage()));
  for(const key of ['nativeSource','hpSource'])assert.throws(()=>admitPveWorld({},1,19,0,{...world,[key]:'0'.repeat(64)}));
  const hero={};admitPveWorld(hero,1,19,0,world);hero.srv.pve.actors=[];const before=structuredClone(hero);assert.throws(()=>admitPveWorld(hero,1,19,0,world));assert.deepEqual(hero,before);
});
await test('membership binds CID and visit to a shared world without owning actor HP',async()=>{
  const{admitPveWorld}=await import('../src/pve-world.js');const world=await open(host(storage())),a={srv:{}},b={srv:{}};const one=admitPveWorld(a,1,19,0,world),two=admitPveWorld(b,2,19,0,world);assert.equal(one.pve.world.epoch,two.pve.world.epoch);assert.notEqual(one.pve.epoch,two.pve.epoch);assert.equal(a.srv.pve.actors,undefined);const reentry=admitPveWorld(a,1,19,2,world);assert.notEqual(reentry.pve.epoch,one.pve.epoch);assert.equal(reentry.pve.world.epoch,one.pve.world.epoch);assert.deepEqual(reentry.pve.world.actors,one.pve.world.actors);
});
await test('membership cannot silently rebind legacy, wrong CID or lost world',async()=>{
  const{admitPveWorld}=await import('../src/pve-world.js');const world=await open(host(storage()));
  for(const h of [{srv:{pve:{v:1,cid:1}}},{srv:{pve:{v:2,cid:2}}}]){const before=structuredClone(h);assert.throws(()=>admitPveWorld(h,1,19,0,world));assert.deepEqual(h,before);}
  const h={};admitPveWorld(h,1,19,0,world);const before=structuredClone(h);assert.throws(()=>admitPveWorld(h,1,19,0,{...world,epoch:crypto.randomUUID()}));assert.deepEqual(h,before);
});
for(const [zone,tpl,level,hp,count] of [[224,44,85,20420,5],[2,63,90,25800,5],[41,539,45,1,1],[179,544,25,420,10],[341,673,95,25000,281]])await test(`source-derived HP admits zone${zone}/template${tpl} and survives reload without healing`,async()=>{
  const {admitSharedPveWorld}=await import('../src/phong/pve-world.js'),store=storage(),ph=host(store),world=await admitSharedPveWorld(ph,zone),actors=world.actors.filter(a=>a.tpl===tpl&&a.kind===0);
  assert.equal(actors.length,count);for(const actor of actors){assert.equal(actor.level,level);assert.equal(actor.hpMax,hp);assert.equal(actor.hp,hp);}
  await qcEvent(ph,()=>{ph.qc.get(zone).mobs.get(actors[0].id).hp=0;ph.qc.get(zone).rev++;});
  const next=await admitSharedPveWorld(host(store),zone);assert.equal(next.epoch,world.epoch);assert.equal(next.actors.find(a=>a.id===actors[0].id).hp,0);
});
await test('legacy-only HP source is rejected without resetting persisted world or membership',async()=>{
  const world=await open(host(storage())),old=CATALOG.sources.find(s=>s.path==='backend/src/mob-hp.json').sha256;
  assert.notEqual(world.hpSource,old);assert.equal(world.hpSource,CATALOG.hpSource);
  const store=storage();await open(host(store));[...store.rows.values()].find(r=>r.type==='meta').value.hpSource=old;const before=structuredClone(store.rows);await assert.rejects(open(host(store)));assert.deepEqual(store.rows,before);
  const {admitPveWorld}=await import('../src/pve-world.js'),hero={};admitPveWorld(hero,1,19,0,world);hero.srv.pve.world.hpSource=old;const prior=structuredClone(hero);assert.throws(()=>admitPveWorld(hero,1,19,0,world));assert.deepEqual(hero,prior);
});
console.log(`${passed} shared native world checks passed; ${failed} failed`);process.exitCode=failed?1:0;
