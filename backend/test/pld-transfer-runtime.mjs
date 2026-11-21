import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {movementLanding} from '../src/movement-terrain.js';
import {GH} from '../src/gioihan.js';
import {issueDrinkStream} from '../src/drink-stream.js';
const root=fileURLToPath(new URL('../../',import.meta.url)),D=JSON.parse(readFileSync(join(root,'backend/src/phong-lang-do.json'),'utf8'));
assert.ok(process.env.AUDIT_TOOL_MODULES,'Set AUDIT_TOOL_MODULES');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_ferry.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const mf=new Miniflare(convertV4MiniflareOptions({cf:false,port:0,workers:[{name:'ferry-native',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'ferry-native-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{REALM_COMPAT:'1',SESSION_KEY:'local-only-ferry-fixture'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]}));
let cookie='',db;
const call=async(path,body)=>{const r=await mf.dispatchFetch('https://ferry.test'+path,{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});return{status:r.status,cookie:r.headers.get('Set-Cookie'),j:await r.json()};};
const ride=async body=>{
  if(['di','ve','cap','huy','chet','recover'].includes(body.viec)&&body.intent===undefined){
    const query=await call('/api/pld',{o:0,viec:'mo'}),row=await db.prepare('SELECT id,data FROM characters WHERE user_id=1 AND slot=0').first(),h=JSON.parse(row.data),stream=Object.keys(h.srv.drinks.streams).at(-1);
    body={...body,trip:Object.hasOwn(body,'trip')?body.trip:query.j.trip,intent:{cid:row.id,stream,seq:(h.srv.travel?.streams?.[stream]?.seq??0)+1,from:h.viTri.z,epoch:h.srv.travelEpoch??0}};
  }
  return call('/api/pld',{o:0,...body});
};
const point=(z,at)=>{const p=movementLanding(z,...at);assert.ok(p);return p;};
const base=(z,at)=>{const p=point(z,at);return{name:'FerryNative',lvl:170,gold:10000,bag:[],viTri:p,srv:{vt:{...p,t:Date.now(),credit:400}}};};
try{
  db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');
  try{for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
  const registration=await call('/api/dang-ky',{ten:'ferrynative',mk:'local-ferry-password'});assert.equal(registration.status,200);cookie=registration.cookie.split(';')[0];
  const write=async h=>{await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?) ON CONFLICT(user_id,slot) DO UPDATE SET data=excluded.data').bind(JSON.stringify(h)).run();const row=await db.prepare('SELECT id FROM characters WHERE user_id=1 AND slot=0').first();if(h.srv.drinks?.cid!==row.id)issueDrinkStream(h,row.id);await db.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').bind(JSON.stringify(h)).run();};
  const read=async()=>{const row=await db.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=0').first();return{...row,hero:JSON.parse(row.data)};};
  const aligned=async r=>{assert.equal(r.status,200);const h=(await read()).hero;assert.equal(h.viTri.z,r.j.di.z);assert.deepEqual([h.viTri.x,h.viTri.y],r.j.di.at);assert.deepEqual([h.srv.vt.z,h.srv.vt.x,h.srv.vt.y],[r.j.di.z,...r.j.di.at]);return h;};
  for(let ben=0;ben<3;ben++){await write(base(D.nam,D.ben.nam[ben]));const h=await aligned(await ride({viec:'di',ben}));assert.equal(h.gold,10000-GH.pld.gia);assert.equal(h.pld.ben,ben);assert.ok(/^[0-9a-f-]{36}$/.test(h.pld.id));}
  console.log('PASS native three boarding choices persist both positions, one fare and a unique trip');
  let h=base(337,D.thuyen[0]);h.pld={id:crypto.randomUUID(),bd:Date.now(),ben:0,dl:0};await write(h);const beforeEarly=await read();const early=await ride({viec:'cap'});assert.equal(early.status,200);assert.equal(early.j.travel.moved,false);const afterEarly=await read();for(const key of ['viTri','pld','gold'])assert.deepEqual(afterEarly.hero[key],beforeEarly.hero[key]);assert.deepEqual(afterEarly.hero.srv.vt,beforeEarly.hero.srv.vt);assert.equal(afterEarly.hero.srv.travelEpoch,beforeEarly.hero.srv.travelEpoch);assert.equal(afterEarly.hero.srv.travel.streams[early.j.travel.stream].seq,1);
  h.pld.bd=Date.now()-(GH.pld.capBo+1)*60000;await write(h);assert.equal((await aligned(await ride({viec:'cap'}))).viTri.z,D.bac);
  await write(base(D.bac,D.ben.bac[1]));assert.equal((await aligned(await ride({viec:'ve',ben:1}))).gold,10000-GH.pld.gia);
  for(const viec of ['huy','chet']){h=base(338,D.thuyen[0]);h.pld={id:crypto.randomUUID(),bd:Date.now(),ben:1};await write(h);const saved=await aligned(await ride({viec}));assert.equal(saved.viTri.z,D.nam);assert.equal(saved.pld,undefined);}
  console.log('PASS native early arrival holds state, mature arrival/return/cancel/death commit canonical destinations');
  h=base(D.nam,D.ben.nam[0]);h.viTri.z=319;await write(h);const wrong=await read();assert.equal((await ride({viec:'di',ben:0})).status,409);assert.deepEqual(await read(),wrong);
  h=base(D.nam,D.ben.nam[0]);h.srv.chet=1;await write(h);assert.equal((await ride({viec:'di',ben:0})).status,409);
  await write(base(D.nam,D.ben.nam[0]));assert.equal((await ride({viec:'di',ben:0.5})).status,400);
  const racing=await read(),first=Object.keys(racing.hero.srv.drinks.streams).at(-1),second=issueDrinkStream(racing.hero,racing.id).stream;await write(racing.hero);
  const competing=stream=>({viec:'di',ben:0,trip:null,intent:{cid:racing.id,stream,seq:1,from:racing.hero.viTri.z,epoch:racing.hero.srv.travelEpoch??0}});
  const concurrent=await Promise.all([ride(competing(first)),ride(competing(second))]);assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,409]);assert.equal((await read()).hero.gold,10000-GH.pld.gia);
  console.log('PASS native wrong-zone/stale-clock, dead and malformed inputs reject; racing boardings debit once');
  h=base(D.nam,D.ben.nam[2]);h.pld={bd:Date.now()-60000,ben:2,dl:0};await write(h);const paid=await read(),query=await ride({viec:'lich'});assert.deepEqual(await read(),paid);assert.ok(query.j.recover);const recovered=await aligned(await ride(query.j.recover));assert.equal(recovered.viTri.z,339);assert.equal(recovered.pld.bd,h.pld.bd);assert.equal(recovered.gold,h.gold);
  h=base(D.nam,D.ben.nam[0]);h.pld={bd:Date.now(),ben:2};await write(h);const cancelled=await ride({viec:'huy'});assert.equal(cancelled.status,200);assert.equal(cancelled.j.travel.moved,false);assert.deepEqual((await read()).hero.viTri,h.viTri);
  await write(base(D.nam,D.ben.nam[0]));const failureBefore=await read();await db.prepare("CREATE TRIGGER ferry_abort BEFORE UPDATE ON characters BEGIN SELECT RAISE(ABORT,'ferry fixture aborted'); END").run();
  assert.equal((await ride({viec:'di',ben:0})).status,500);assert.deepEqual(await read(),failureBefore);await db.prepare('DROP TRIGGER ferry_abort').run();
  console.log('PASS native paid legacy recovery/stale cleanup and D1 failure preserve ticket/fare/position invariants');
  console.log('FERRY WIP production SHA256 '+createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex'));
}finally{await mf.dispose();}
