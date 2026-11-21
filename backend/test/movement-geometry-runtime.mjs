// Native local Worker/D1, declared schema, production entry. No remote calls.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
if(!process.env.AUDIT_TOOL_MODULES)throw Error('Set AUDIT_TOOL_MODULES');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_audit.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const root=fileURLToPath(new URL('../../',import.meta.url));
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const mf=new Miniflare(convertV4MiniflareOptions({cf:false,workers:[{name:'movement-geometry',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'movement-geometry-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{REALM_COMPAT:'1',SESSION_KEY:'movement-geometry-local-only'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]}));
try{
  const db=await mf.getD1Database('DB'),schema=new DatabaseSync(':memory:');
  try{
    for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));
    for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();
  }finally{schema.close();}
  let cookie='';
  const call=(path,body)=>mf.dispatchFetch('https://movement-geometry.test'+path,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});
  const registered=await call('/api/dang-ky',{ten:'movementgeometry',mk:'MovementGeometryLocal123'});assert.equal(registered.status,200);cookie=registered.headers.get('set-cookie').split(';')[0];
  const user=await db.prepare('SELECT id FROM users WHERE ten=?').bind('movementgeometry').first();
  // A saved clock ahead of wall time exercises the existing backward-clock
  // contract and makes credit assertions independent of native request latency.
  const seed=credit=>db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?) ON CONFLICT(user_id,slot) DO UPDATE SET data=excluded.data').bind(user.id,JSON.stringify({name:'MovementGeometryHero',lvl:75,exp:0,gold:0,bag:[],equip:{},skills:{},attr:{},viTri:{z:2,x:2148,y:1746},srv:{vt:{z:2,x:2148,y:1746,t:Date.now()+3600000,credit}}})).run();
  const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(user.id).first()).data);
  const pulse=async(x,y,z=2)=>{const res=await call('/api/nhip',{o:0,s:{z,x,y}});assert.equal(res.status,200,await res.clone().text());return res.json();};
  await seed(400);let response=await pulse(2172,1746);assert.deepEqual((await read()).viTri,{z:2,x:2148,y:1746});assert.deepEqual(response.nhipBo.vt,{x:2148,y:1746});
  console.log('PASS native blocked landing is corrected before committing presence');
  await seed(96);await pulse(2196,1746);let h=await read();assert.deepEqual(h.viTri,{z:2,x:2196,y:1746});assert.equal(h.srv.vt.credit,0);
  await pulse(2148,1746);assert.equal((await read()).viTri.x,2196);
  console.log('PASS native feasible detour spends 96 logical units and cannot reuse its credit');
  await seed(48);await pulse(2196,1746);h=await read();assert.deepEqual(h.viTri,{z:2,x:2148,y:1746});assert.equal(h.srv.vt.credit,48);assert.equal(h.srv.vtVi??0,0);
  console.log('PASS native unproven route budget holds position without a cheat strike');
  await seed(20);await pulse(2148,1734);assert.equal((await read()).viTri.y,1746);
  console.log('PASS native movement uses logical vertical distance');
  await seed(400);h=await read();h.viTri={z:2,x:-100,y:1746};Object.assign(h.srv.vt,{x:-100,y:1746});
  await db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),user.id).run();
  const invalid=await call('/api/nhip',{o:0,s:{z:2,x:2196,y:1746}});assert.equal(invalid.status,409);assert.equal((await invalid.json()).ma,'can-khoi-tao-vi-tri');
  h=await read();assert.equal(h.viTri.x,-100);assert.equal(h.srv.vtVi??0,0);
  console.log('PASS native invalid negative anchor requires server startup repair without mutation or cheat strikes');
  const qc=JSON.parse(readFileSync(join(root,'backend/src/quai-chung-config.json'),'utf8')),extra=JSON.parse(readFileSync(join(root,'backend/src/movement-terrain-extra.json'),'utf8'));
  for(const key of Object.keys(extra.catalog)){
    const z=Number(key),p=qc.zones[z]??extra.zones[z],g=p.walkable,bits=Buffer.from(g.bits,'base64');
    const open=i=>!!((bits[i>>3]>>(i&7))&1);let id=-1;
    for(let i=0;i<g.gw*g.gh;i++)if(i%g.gw<g.gw-1&&open(i)&&!open(i+1)){id=i;break;}
    assert.ok(id>=0,'no blocked-neighbor fixture '+z);
    const x=(id%g.gw+.5)*g.cw,y=(Math.floor(id/g.gw)+.5)*g.ch;
    h=await read();h.viTri={z,x,y};h.srv.vt={z,x,y,t:Date.now()+3600000,credit:400};delete h.srv.vtVi;
    await db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),user.id).run();
    response=await pulse(x+g.cw,y,z);const saved=await read();assert.deepEqual(saved.viTri,{z,x,y},'blocked landing '+z);assert.deepEqual(response.nhipBo.vt,{x,y});
  }
  console.log('PASS native blocked landings are rejected through the real API on all 55 client catalog zones');
  console.log('BUNDLE',createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex'));
  console.log('SIZE',JSON.stringify({sourceBytes:bundle.outputFiles[0].contents.length,gzipBytes:gzipSync(bundle.outputFiles[0].contents).length}));
}finally{await mf.dispose();}
