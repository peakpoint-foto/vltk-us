import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
assert.ok(process.env.AUDIT_TOOL_MODULES,'AUDIT_TOOL_MODULES is required');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_presence-commit.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const root=fileURLToPath(new URL('../../',import.meta.url)),origin='https://presence-commit.test';
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser'});
const options={cf:false,port:0,workers:[{name:'presence-commit',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',
  d1Databases:{DB:'presence-commit-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{REALM_COMPAT:'1',SESSION_KEY:'local-presence-commit-fixture'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]};
const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options),players=[];
const call=(cookie,path,body)=>mf.dispatchFetch(origin+path,{method:body===undefined?'GET':'POST',headers:{Cookie:cookie,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
const pulse=(id,x)=>call(players[id-1].cookie,'/api/nhip',{o:0,s:{z:319,zone:37,x,y:100,dir:3,tr:[[1,x,100,3,'run',1,1,0]],pt:[{tr:[[1,x+10000,100]]}]}});
try{
  const db=await mf.getD1Database('DB'),schema=new DatabaseSync(':memory:');
  try{
    for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));
    for(const {sql} of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(sql).run();
  }finally{schema.close();}
  for(const id of [1,2]){
    const response=await call('','/api/dang-ky',{ten:'presence'+id,mk:'local-presence-password'});assert.equal(response.status,200);
    players.push({cookie:response.headers.get('set-cookie').split(';')[0]});
    await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').bind(id,JSON.stringify({name:'Actor'+id,lvl:75,exp:0,gold:0,bag:[],equip:{},attr:{},skills:{},viTri:{z:319,x:100,y:100},srv:{vt:{z:319,x:100,y:100,t:Date.now(),credit:400}}})).run();
  }
  const observe=async()=>{
    const response=await pulse(2,100);assert.equal(response.status,200);const data=await response.json();
    assert.ok(!data.ai.some(actor=>actor.ten==='Actor2'),'observer is not duplicated in its own list');
    return data.ai.find(actor=>actor.ten==='Actor1');
  };
  assert.equal((await pulse(1,1000000)).status,200);
  const corrected=await observe();assert.ok(corrected);assert.equal(corrected.s.x,100);assert.equal(corrected.s.z,319);assert.equal(corrected.s.zone,undefined);assert.equal(corrected.s.dir,3);
  assert.equal(corrected.name,'Actor1');assert.equal(corrected.tr.at(-1)[1],100);assert.equal(corrected.s.tr.at(-1)[1],100);assert.equal(corrected.pt,undefined);
  assert.equal(corrected.uid,undefined);assert.equal(corrected.characterId,undefined);assert.equal(corrected.ver,undefined);
  console.log('PASS native observer receives only corrected committed coordinates and server character identity');
  const cid=(await db.prepare('SELECT id FROM characters WHERE user_id=1 AND slot=0').first()).id;
  await db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,1,0,?,319,7,?)').bind('presence-earned',cid,JSON.stringify({kind:'qcKq',tin:[]})).run();
  await db.prepare("CREATE TRIGGER fail_presence_save BEFORE UPDATE OF data ON characters WHEN OLD.user_id=1 BEGIN SELECT RAISE(ABORT,'presence fixture save failed'); END").run();
  assert.equal((await pulse(1,120)).status,500);
  assert.equal((await observe()).s.x,100);
  assert.equal((await db.prepare('SELECT claimed FROM room_rewards WHERE id=?').bind('presence-earned').first()).claimed,0);
  console.log('PASS native failed D1 commit changes neither visible position nor reward claim');
  await db.prepare('DROP TRIGGER fail_presence_save').run();
  for(let attempt=0;attempt<2;attempt++)assert.equal((await pulse(1,120)).status,200);
  assert.equal((await observe()).s.x,120);
  const hero=JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first()).data);
  assert.equal(hero.exp,7);assert.equal((await db.prepare('SELECT claimed FROM room_rewards WHERE id=?').bind('presence-earned').first()).claimed,1);
  console.log('PASS native recovery publishes the accepted position and claims the pending EXP once');
  console.log('BUNDLE',createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex'));
}finally{await mf.dispose();}
