// Local native workerd/D1. Uses declared schema only; no test schema healing.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {activityFixtureIntent} from './activity-fixture-intents.mjs';
if(!process.env.AUDIT_TOOL_MODULES)throw Error('Set AUDIT_TOOL_MODULES');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_audit.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const root=fileURLToPath(new URL('../../',import.meta.url));
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const mf=new Miniflare(convertV4MiniflareOptions({cf:false,workers:[{name:'activity-schema',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'activity-schema-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{REALM_COMPAT:'1',SESSION_KEY:'activity-schema-local-only',TEST_MODE:'1'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]}));
try{
  const db=await mf.getD1Database('DB'),schema=new DatabaseSync(':memory:');
  try{
    for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));
    for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();
  }finally{schema.close();}
  let cookie='';
  const call=(path,body)=>mf.dispatchFetch('https://activity-schema.test'+path,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});
  const registered=await call('/api/dang-ky',{ten:'activityschema',mk:'ActivitySchemaLocal123'});assert.equal(registered.status,200);cookie=registered.headers.get('set-cookie').split(';')[0];
  const user=await db.prepare('SELECT id FROM users WHERE ten=?').bind('activityschema').first();
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').bind(user.id,JSON.stringify({name:'ActivitySchemaHero',lvl:100,exp:0,gold:2000000,bag:[],equip:{},skills:{},attr:{},viTri:{z:37,x:1,y:1},srv:{vt:{z:37,x:1,y:1,t:Date.now(),credit:0}}})).run();
  const invoke=async(path,body)=>{if(path==='/api/vuot-ai')body=await activityFixtureIntent(db,user.id,body,'va');const res=await call(path,{o:0,...body});assert.equal(res.status,200,await res.clone().text());return res.json();};
  let view=await invoke('/api/phong-hoa',{viec:'vao',test:1});assert.equal(view.nv.viTri.z,580);assert.deepEqual({z:view.nv.srv.vt.z,x:view.nv.srv.vt.x,y:view.nv.srv.vt.y},view.nv.viTri);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM phong_hoa WHERE user_id=?').bind(user.id).first()).n,1);
  await invoke('/api/phong-hoa',{viec:'vao',test:1});assert.equal((await db.prepare('SELECT COUNT(*) n FROM phong_hoa WHERE user_id=?').bind(user.id).first()).n,1);
  console.log('PASS native fresh-schema PH entry persists a trusted landing and one daily registration');
  view=await invoke('/api/phong-hoa',{viec:'ra'});assert.deepEqual(view.nv.viTri,{z:37,x:5052,y:5022});assert.deepEqual(view.di,{z:37,at:[5052,5022]});assert.equal((await db.prepare('SELECT ket FROM phong_hoa WHERE user_id=?').bind(user.id).first()).ket,1);
  console.log('PASS native fresh-schema PH exit persists completion and return position');
  await invoke('/api/drink-stream',{});
  const markDead=()=>db.prepare("UPDATE characters SET data=json_set(data,'$.srv.chet',json(?),'$.srv.mau',json(?)),ver=ver+1 WHERE user_id=?").bind(JSON.stringify({id:crypto.randomUUID(),luc:Date.now()}),JSON.stringify({hp:0,mp:0,t:Date.now()}),user.id).run();
  view=await invoke('/api/vuot-ai',{viec:'vao',cap:2,test:1});assert.equal(view.nv.viTri.z,480);assert.equal(view.nv.srv.vt.z,480);
  await markDead();view=await invoke('/api/vuot-ai',{viec:'chet'});assert.equal(view.nv.viTri.z,53);assert.equal(view.nv.srv.vt.z,53);assert.ok(view.health.hp>0);
  let history=await db.prepare('SELECT ket,kn,bai FROM vuot_ai WHERE user_id=? ORDER BY id').bind(user.id).all();assert.deepEqual(history.results,[{ket:0,kn:0,bai:480}]);
  console.log('PASS native fresh-schema VA entry and death exit retain history without reward');
  await invoke('/api/vuot-ai',{viec:'vao',cap:2,test:1});await markDead();await invoke('/api/vuot-ai',{viec:'chet'});
  history=await db.prepare('SELECT COUNT(*) n FROM vuot_ai WHERE user_id=?').bind(user.id).first();assert.equal(history.n,2);
  console.log('PASS native VA keeps multiple attempts on the same day');
  console.log('BUNDLE',createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex'));
}finally{await mf.dispose();}
