import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {movementLanding} from '../src/movement-terrain.js';
const root=fileURLToPath(new URL('../../',import.meta.url)),catalog=JSON.parse(readFileSync(join(root,'backend/src/travel-catalog.json'),'utf8'));
assert.ok(process.env.AUDIT_TOOL_MODULES,'Set AUDIT_TOOL_MODULES');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_travel.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const mf=new Miniflare(convertV4MiniflareOptions({cf:false,port:0,workers:[{name:'travel-native',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'travel-native-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{REALM_COMPAT:'1',SESSION_KEY:'local-only-travel-fixture'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]}));
let cookie='';
const call=async(path,body)=>{const r=await mf.dispatchFetch('https://travel.test'+path,{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});return{status:r.status,cookie:r.headers.get('Set-Cookie'),j:await r.json()};};
const ride=body=>call('/api/travel',{o:0,...body});
try{
  const db=await mf.getD1Database('DB'),schema=new DatabaseSync(':memory:');
  try{for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
  assert.equal((await ride({kind:'farm',z:319})).status,401);
  const registration=await call('/api/dang-ky',{ten:'travelnative',mk:'local-travel-password'});assert.equal(registration.status,200);cookie=registration.cookie.split(';')[0];
  const write=h=>db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?) ON CONFLICT(user_id,slot) DO UPDATE SET data=excluded.data').bind(JSON.stringify(h)).run();
  const read=async()=>{const row=await db.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=0').first();return{...row,hero:JSON.parse(row.data)};};
  const reset=async(z=53)=>{
    const provider=catalog.zones[z].providers[0],p=provider?movementLanding(z,provider.x,provider.y):{z,x:catalog.zones[z].at[0],y:catalog.zones[z].at[1]};
    await write({name:'TravelNative',lvl:170,gold:10000,bag:[{u:1,k:'townportal:1',n:2}],viTri:p,srv:{vt:{...p,t:Date.now(),credit:0},mau:{hp:100,mp:50,t:Date.now()}}});
    const opened=await call('/api/drink-stream',{o:0});assert.equal(opened.status,200);const row=await read();return {cid:row.id,stream:opened.j.drinks.stream,seq:1,from:z,epoch:row.hero.srv.travelEpoch??0};
  };
  let intent=await reset(),request={kind:'farm',z:319,c:1,intent};
  assert.equal((await ride(request)).status,200);let row=await read();assert.deepEqual([row.hero.viTri.x,row.hero.viTri.y],catalog.zones[319].at);assert.equal(row.hero.viTri.c,1);
  const once=await read();assert.equal((await ride(request)).status,200);assert.deepEqual(await read(),once);assert.equal((await ride({...request,z:321})).status,409);
  console.log('PASS native authentication, server-issued stream, trusted farm landing and cross-HTTP replay/conflict');
  intent=await reset(319);request={kind:'phu',z:37,u:1,intent};const before=await read();
  await db.prepare("CREATE TRIGGER fail_travel BEFORE UPDATE OF data ON characters BEGIN SELECT RAISE(ABORT,'travel native rollback'); END").run();
  assert.equal((await ride(request)).status,500);assert.deepEqual(await read(),before);await db.prepare('DROP TRIGGER fail_travel').run();
  const replies=await Promise.all([ride(request),ride(request)]);assert.ok(replies.every(r=>r.status===200));row=await read();assert.equal(row.hero.bag[0].n,1);assert.equal(row.hero.viTri.z,37);assert.equal(row.hero.srv.portal.z,319);assert.equal(row.hero.srv.travelEpoch,1);
  console.log('PASS native rollback and competing duplicate intents preserve one debit/transfer/receipt');
  const n=catalog.zones[37].providers[0],p=movementLanding(37,n.x,n.y),h=row.hero;h.viTri=p;h.srv.vt={...p,t:Date.now(),credit:0};h.diemCu={z:3360,x:1,y:1};await write(h);
  assert.equal((await ride({kind:'return',intent:{...intent,seq:2,from:37,epoch:1}})).status,200);row=await read();assert.equal(row.hero.viTri.z,319);assert.equal(row.hero.srv.portal,undefined);assert.equal(row.hero.bag[0].n,1);
  console.log('PASS native return uses committed server portal instead of forged client diemCu');
  for(const phe of [0,1]){intent=await reset();assert.equal((await ride({kind:'signup',phe,intent})).status,200);const current=await read();assert.deepEqual([current.hero.viTri.x,current.hero.viTri.y],catalog.signup.at[phe]);}
  intent=await reset();assert.equal((await ride({kind:'farm',z:3360,intent})).status,403);assert.equal((await ride({kind:'town',z:325,intent})).status,403);
  intent=await reset(176);{const current=await read();current.hero.srv.portal={cid:current.id,z:319,x:catalog.zones[319].at[0],y:catalog.zones[319].at[1]};await write(current.hero);}
  assert.equal((await ride({kind:'return',intent})).status,200);assert.equal((await read()).hero.viTri.z,319);
  console.log('PASS native both signup landings and boat-only/direct-signup exclusions');
  console.log('BUNDLE '+createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex'));
}finally{await mf.dispose();}
