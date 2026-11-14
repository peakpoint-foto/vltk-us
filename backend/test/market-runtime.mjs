// Production Worker with authenticated HTTP and persistent local workerd/D1.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {GH} from '../src/gioihan.js';
const modules=process.env.AUDIT_TOOL_MODULES||'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules';
const require=createRequire(join(resolve(modules),'_market_audit.cjs'));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare'),{build}=require('esbuild');
const root=fileURLToPath(new URL('../../',import.meta.url));
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const temp=await mkdtemp(join(tmpdir(),'vltk-market-audit-'));
const start=()=>new Miniflare(convertV4MiniflareOptions({resourcePersistencePath:temp,workers:[{name:'market-audit',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'isolated-market-audit'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{SESSION_KEY:'isolated-market-fixture-secret'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]}));
let mf=start(),db,passed=0;
const cookies=new Map();
const call=async(uid,path,body)=>{const response=await mf.dispatchFetch('https://market-audit.test'+path,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookies.get(uid)||''},body:JSON.stringify({o:0,...body})});return{status:response.status,cookie:response.headers.get('set-cookie'),j:await response.json()};};
const equipment={u:1000000,k:'armor:1',n:1,d:[['life',50]],m:90,expires:2000000000000};
const portable=({u,x,y,...attributes})=>attributes;
const base=uid=>({name:'Market'+uid,lvl:100,gold:10000,bag:uid===3?[structuredClone(equipment)]:[],equip:{}});
const read=async uid=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data);
const write=(uid,h)=>db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run();
const reset=async()=>{await db.prepare('DELETE FROM cho').run();for(const uid of [1,2,3])await write(uid,base(uid));};
const check=name=>{passed++;console.log('PASS '+name);};
const list=async()=>{const result=await call(3,'/api/cho',{viec:'dinhGia',u:equipment.u,n:1,gia:100});assert.equal(result.status,200,JSON.stringify(result));return result.j.ds[0].id;};
try{
  db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');
  try{for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
  assert.equal((await call(0,'/api/cho',{viec:'mua',id:1})).status,401);check('market route requires authenticated session');
  for(const uid of [1,2,3]){const registered=await call(0,'/api/dang-ky',{ten:'marketfixture'+uid,mk:'local-market-fixture-123'});assert.equal(registered.status,200,JSON.stringify(registered));cookies.set(uid,registered.cookie.split(';')[0]);await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').bind(uid,JSON.stringify(base(uid))).run();}
  let id=await list();assert.equal((await read(3)).bag.length,0);const h=await read(3);h.bag=[{u:equipment.u,k:'potion:1',n:1}];await write(3,h);assert.equal((await call(3,'/api/cho',{viec:'thuHoi',id})).status,200);const returned=(await read(3)).bag.find(x=>x.k===equipment.k);assert.deepEqual(portable(returned),portable(equipment));assert.notEqual(returned.u,equipment.u);check('HTTP listing and withdrawal conserve attributes with receiver local UID');
  await reset();id=await list();const outcomes=await Promise.all([call(1,'/api/cho',{viec:'mua',id}),call(2,'/api/cho',{viec:'mua',id})]);assert.deepEqual(outcomes.map(x=>x.status).sort(),[200,409]);const winner=outcomes[0].status===200?1:2,loser=winner===1?2:1,cost=100+Math.floor(100*GH.choTroi.thue/100);assert.equal((await read(winner)).gold,10000-cost);assert.equal((await read(loser)).gold,10000);assert.equal((await read(loser)).bag.length,0);assert.equal((await read(3)).gold,10100);assert.deepEqual(portable((await read(winner)).bag[0]),portable(equipment));assert.equal((await db.prepare('SELECT COUNT(*) n FROM cho').first()).n,0);check('competing authenticated buyers settle one item, one payment and configured tax');
  const committed=await read(winner);await mf.dispose();mf=start();db=await mf.getD1Database('DB');assert.equal((await call(winner,'/api/cho',{viec:'mua',id})).status,409);assert.deepEqual(await read(winner),committed);assert.equal((await read(3)).gold,10100);check('replayed purchase after real worker restart cannot debit or grant twice');
  await reset();id=await list();const before=await read(1);await db.prepare("CREATE TRIGGER fail_market BEFORE UPDATE ON characters WHEN OLD.user_id=3 BEGIN SELECT RAISE(ABORT,'seller credit failure');END").run();try{assert.equal((await call(1,'/api/cho',{viec:'mua',id})).status,500);assert.deepEqual(await read(1),before);assert.equal((await read(3)).gold,10000);assert.equal((await db.prepare('SELECT COUNT(*) n FROM cho').first()).n,1);}finally{await db.prepare('DROP TRIGGER fail_market').run();}check('real D1 seller credit failure rolls back buyer and escrow deletion');
  await reset();const original=await read(3);await db.prepare("CREATE TRIGGER fail_market BEFORE INSERT ON cho BEGIN SELECT RAISE(ABORT,'listing storage failure');END").run();try{assert.equal((await call(3,'/api/cho',{viec:'dinhGia',u:equipment.u,n:1,gia:100})).status,500);assert.deepEqual(await read(3),original);assert.equal((await db.prepare('SELECT COUNT(*) n FROM cho').first()).n,0);}finally{await db.prepare('DROP TRIGGER fail_market').run();}check('real D1 listing failure retains original item');
  await reset();id=await list();const full=base(1);full.bag=Array.from({length:60},(_,i)=>({u:i+1,k:'ms:9106',n:1,m:i+1,x:i%6,y:Math.floor(i/6)}));await write(1,full);assert.equal((await call(1,'/api/cho',{viec:'mua',id})).status,409);assert.deepEqual(await read(1),full);assert.equal((await read(3)).gold,10000);assert.equal((await db.prepare('SELECT COUNT(*) n FROM cho').first()).n,1);check('HTTP full bag keeps buyer money and seller escrow');
  console.log(`${passed} market workerd/D1 checks passed`);
}finally{await mf.dispose();if(!resolve(temp).startsWith(resolve(tmpdir())+'\\vltk-market-audit-')&&!resolve(temp).startsWith(resolve(tmpdir())+'/vltk-market-audit-'))throw Error('unexpected temporary directory');await rm(temp,{recursive:true,force:true});}
