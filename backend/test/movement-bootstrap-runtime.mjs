import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
if(!process.env.AUDIT_TOOL_MODULES)throw Error('Set AUDIT_TOOL_MODULES');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_bootstrap.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild'),root=fileURLToPath(new URL('../../',import.meta.url));
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const mf=new Miniflare(convertV4MiniflareOptions({cf:false,port:0,workers:[{name:'anchor-native',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'anchor-native-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{REALM_COMPAT:'1',SESSION_KEY:'local-only-anchor-fixture'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]}));
let cookie='';
const call=async(path,body)=>{const r=await mf.dispatchFetch('https://anchor.test'+path,{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});return{status:r.status,cookie:r.headers.get('Set-Cookie'),j:await r.json()};};
try{
  const db=await mf.getD1Database('DB'),schema=new DatabaseSync(':memory:');
  try{for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
  const registered=await call('/api/dang-ky',{ten:'anchoruser',mk:'local-anchor-password'});assert.equal(registered.status,200);cookie=registered.cookie.split(';')[0];
  const created=await call('/api/nv/0',{hero:{name:'NativeAnchor',sex:'m',series:0,viTri:{z:319,x:9999,y:9999}}});assert.equal(created.status,200);
  const initial=created.j.hero;assert.equal(initial.viTri.z,53);assert.equal(initial.srv.vt.credit,0);
  const read=async()=>{const row=await db.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=0').first();return{...row,hero:JSON.parse(row.data)};};
  const write=hero=>db.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').bind(JSON.stringify(hero)).run();
  const naked={...initial};delete naked.viTri;delete naked.srv;await write(naked);
  const before=await read();const bad=await call('/api/nhip',{o:0,s:{z:319,x:9999,y:9999}});assert.equal(bad.status,409);assert.equal(bad.j.ma,'can-khoi-tao-vi-tri');assert.deepEqual(await read(),before);
  await write({...naked,viTri:{z:53+2**32,x:100,y:100}});assert.equal((await call('/api/nhip',{o:0,s:{z:53,x:100,y:100}})).status,409);await write(naked);
  await write({...naked,viTri:{z:580},srv:{vt:{...initial.srv.vt}}});const rawMismatch=await read();assert.equal((await call('/api/nhip',{o:0,s:{z:580,x:9999,y:9999}})).status,409);assert.deepEqual(await read(),rawMismatch);await write(naked);
  const both=await Promise.all([call('/api/drink-stream',{o:0,zone:319,x:9999,y:9999}),call('/api/drink-stream',{o:0})]);assert.ok(both.every(r=>r.status===200));
  let current=(await read()).hero;assert.deepEqual(current.viTri,initial.viTri);assert.equal(current.srv.vt.credit,0);
  for(const response of both){assert.ok(response.j.drinks.stream in current.srv.drinks.streams);assert.deepEqual(response.j.nv.srv.vt,current.srv.vt);}
  const clock={...current.srv.vt};await call('/api/drink-stream',{o:0});assert.deepEqual((await read()).hero.srv.vt,clock);
  const pulse=await call('/api/nhip',{o:0,s:{...initial.viTri}});assert.equal(pulse.status,200);
  console.log('PASS native creation/startup anchor, raw first-pulse rejection, concurrent drink cursors and clock conservation');
  await write(naked);await db.prepare("CREATE TRIGGER anchor_failure BEFORE UPDATE ON characters BEGIN SELECT RAISE(ABORT,'anchor fixture abort'); END").run();
  const rollbackBefore=await read();assert.equal((await call('/api/drink-stream',{o:0})).status,500);assert.deepEqual(await read(),rollbackBefore);await db.prepare('DROP TRIGGER anchor_failure').run();
  await write({...naked,viTri:{z:580,x:-1,y:-1}});const privateBefore=await read();assert.equal((await call('/api/drink-stream',{o:0})).status,409);assert.deepEqual(await read(),privateBefore);
  await write({...naked,viTri:{z:580},srv:{vt:{...initial.srv.vt}}});const mismatchBefore=await read();assert.equal((await call('/api/drink-stream',{o:0})).status,409);assert.deepEqual(await read(),mismatchBefore);
  console.log('PASS native startup D1 rollback preserves both movement/drinks; invalid private anchor is unchanged');
  console.log('BOOTSTRAP production SHA256 '+createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex'));
}finally{await mf.dispose();}
