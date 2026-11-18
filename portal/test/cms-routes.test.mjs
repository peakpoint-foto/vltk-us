import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../../backend/src/index.js';
import {ky,docCookie} from '../../backend/src/util.js';
const db=new DatabaseSync(':memory:');
for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql','portal/migrations/0005_cms_seo.sql','portal/migrations/0028_cms_revisions.sql'])db.exec(readFileSync(new URL('../../'+path,import.meta.url),'utf8'));
for(const [id,admin] of [[1,1],[2,0],[3,0]])db.prepare('INSERT INTO users(id,ten,muoi,bam,admin) VALUES (?,?,?,?,?)').run(id,'cms_route_'+id,'unused','unused',admin);
db.exec("INSERT INTO portal_roles(user_id,role) VALUES (2,'editor')");
const statement=(sql,args=[])=>({bind:(...a)=>statement(sql,a),first:async()=>db.prepare(sql).get(...args)||null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({meta:{changes:Number(db.prepare(sql).run(...args).changes)}})});
const env={REALM_COMPAT:'1',PORTAL_CMS_V2_ENABLED:'1',PORTAL_WIKI_ENABLED:'1',SESSION_KEY:'cms-route-test-only',DB:{prepare:statement,batch:async list=>{db.exec('BEGIN');try{const results=[];for(const s of list)results.push(await s.run());db.exec('COMMIT');return results;}catch(e){db.exec('ROLLBACK');throw e;}}},ASSETS:{fetch:async()=>new Response('Not found',{status:404})}};
const cookies=new Map();for(const id of [1,2,3])cookies.set(id,docCookie(await ky(env,{u:id,t:Date.now()+3600000,v:0})).split(';')[0]);
async function call(path,{user=2,body,origin='https://cms.test',...rest}={}){
  return worker.fetch(new Request('https://cms.test'+path,{method:body?'POST':'GET',headers:{...(user?{Cookie:cookies.get(user)}:{}),...(body?{'Content-Type':'application/json',Origin:origin}:{})},body:body?JSON.stringify(body):undefined,...rest}),env);
}
const post=()=>({title:'CMS route draft',slug:'cms-route-draft',type:'guide',status:'draft',content:'Private draft content',excerpt:'Draft',published_at:'2026-11-10T00:00:00Z',expectedRevision:0,entityKeys:['medicine:potion:1']});
let id;
test('editor sees content tools only and cannot reach game/account/role controls',async()=>{
  const page=await call('/admin/');assert.equal(page.status,200);const html=await page.text();assert.match(html,/data-cms-form/);assert.doesNotMatch(html,/data-cms-role|data-settings|data-cms-hide/);
  assert.match(html,/inert aria-busy="true" data-cms-script/);assert.match(html,/data-cms-loading role="status"/);
  assert.equal((await call('/admin/',{user:3})).status,403);
  for(const path of ['/api/portal/admin/users','/api/portal/admin/settings','/api/portal/admin/roles'])assert.equal((await call(path,{body:{username:'cms_route_3',action:'lock',role:'editor'}})).status,403);
  assert.equal((await call('/api/quan-tri/lich-hd',{body:{}})).status,403);
});
test('old posts route enforces revision workflow and no cross-origin write',async()=>{
  assert.equal((await call('/api/portal/admin/posts',{body:post(),origin:'https://other.test'})).status,403);
  const saved=await call('/api/portal/admin/posts',{body:post()});assert.equal(saved.status,200);id=(await saved.json()).id;
  assert.equal((await call('/api/portal/admin/posts',{body:{...post(),id,status:'published',expectedRevision:1}})).status,403);
  assert.equal((await call('/api/portal/admin/hide',{body:{id,expectedRevision:1}})).status,403);
  assert.equal((await call('/api/portal/admin/posts',{body:{...post(),id,expectedRevision:0}})).status,409);
});
test('draft preview is private and publication requires admin',async()=>{
  const preview=await call('/admin/preview/'+id+'/');assert.equal(preview.status,200);assert.match(preview.headers.get('cache-control'),/no-store/);assert.match(await preview.text(),/noindex/);
  assert.equal((await call('/huong-dan/cms-route-draft/',{user:0})).status,404);
  assert.equal((await call('/api/portal/admin/posts?id='+id,{user:0})).status,401);
  const pub=await call('/api/portal/admin/restore',{user:1,body:{id,revision:1,expectedRevision:1,publish:true}});assert.equal(pub.status,200);
  await call('/api/portal/admin/posts',{body:{...post(),id,expectedRevision:2,title:'Still private'}});
  const live=await (await call('/huong-dan/cms-route-draft/',{user:0})).text();assert.match(live,/CMS route draft/);assert.doesNotMatch(live,/Still private/);
});
test('admin hides atomically; old save cannot bypass CAS; preview remains private',async()=>{
  assert.equal((await call('/api/portal/admin/posts',{user:1,body:{...post(),id,expectedRevision:undefined}})).status,400);
  const hide=await call('/api/portal/admin/hide',{user:1,body:{id,expectedRevision:3}});assert.equal(hide.status,200);
  assert.equal((await call('/huong-dan/cms-route-draft/',{user:0})).status,404);
  const history=await call('/api/portal/admin/revisions?id='+id);assert.match(history.headers.get('cache-control'),/no-store/);assert.equal((await history.json()).data.length,4);
});
test('migration copies match and old code can read the additive schema',()=>{
  assert.equal(readFileSync(new URL('../migrations/0028_cms_revisions.sql',import.meta.url),'utf8'),readFileSync(new URL('../../backend/staging-migrations/0018_cms_revisions.sql',import.meta.url),'utf8'));
  assert.equal(db.prepare('SELECT type,slug FROM portal_posts WHERE id=?').get(id).type,'guide');
});
test('old CMS renderer still reads the upgraded schema when the rollout flag is off',async()=>{
  const response=await worker.fetch(new Request('https://cms.test/admin/',{headers:{Cookie:cookies.get(1)}}),{...env,PORTAL_CMS_V2_ENABLED:'0'});
  assert.equal(response.status,200);assert.match(await response.text(),/data-post/);
});
test('additive migration preserves existing article data and populates safe defaults',()=>{
  const copy=new DatabaseSync(':memory:');
  try {
    for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql','portal/migrations/0005_cms_seo.sql'])copy.exec(readFileSync(new URL('../../'+path,import.meta.url),'utf8'));
    copy.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'migration_fixture','unused','unused'); INSERT INTO portal_posts(id,type,title,slug,content,status,author_id) VALUES(1,'guide','Existing title','existing-guide','Existing content','published',1)");
    copy.exec(readFileSync(new URL('../migrations/0028_cms_revisions.sql',import.meta.url),'utf8'));
    const row=copy.prepare('SELECT title,content,status,starts_at,ends_at FROM portal_posts WHERE id=1').get();
    assert.deepEqual({...row},{title:'Existing title',content:'Existing content',status:'published',starts_at:'',ends_at:''});
    assert.equal(copy.prepare('SELECT COUNT(*) AS n FROM portal_post_revisions').get().n,0);
  } finally {copy.close();}
});
test('HTTP rejects untrusted origins and invalid JSON roots without changing CMS state',async()=>{
  const before=db.prepare('SELECT COUNT(*) AS n FROM portal_post_revisions').get().n;
  for(const origin of [undefined,'null','https://other.test']){
    const response=await worker.fetch(new Request('https://cms.test/api/portal/admin/posts',{method:'POST',headers:{Cookie:cookies.get(2),'Content-Type':'application/json',...(origin?{Origin:origin}:{})},body:'{}'}),env);assert.equal(response.status,403);
  }
  for(const raw of ['null','[]','"private-invalid-root"']){
    const response=await worker.fetch(new Request('https://cms.test/api/portal/admin/posts',{method:'POST',headers:{Cookie:cookies.get(2),'Content-Type':'application/json',Origin:'https://cms.test'},body:raw}),env);assert.equal(response.status,400);assert.doesNotMatch(await response.text(),/private-invalid-root/);
  }
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM portal_post_revisions').get().n,before);
});
test('post schema rejects inherited types and non-string fields before any write',async()=>{
  const before=db.prepare('SELECT COUNT(*) AS n FROM portal_posts').get().n;
  for(const patch of [{type:'constructor'},{type:'__proto__'},{title:['title']},{content:{text:'content'}},{starts_at:23}])assert.equal((await call('/api/portal/admin/posts',{body:{...post(),slug:'invalid-input-probe',...patch}})).status,400);
  for(const image of ['javascript:alert(1)','data:text/html,<svg/>','//evil.test/image.png','/\\evil.test/image.png'])assert.equal((await call('/api/portal/admin/posts',{body:{...post(),image}})).status,400);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM portal_posts').get().n,before);
});
test('unexpected server errors never expose upstream messages in response or console',async()=>{
  const logs=[],logger=console.error;console.error=(...args)=>logs.push(JSON.stringify(args));
  try{for(const status of [undefined,503]){
    const broken={...env,DB:{prepare:()=>{throw Object.assign(new Error('SELECT fixtureServerSecret FROM private_table'),status?{status}:{});}}};
    const response=await worker.fetch(new Request('https://cms.test/api/portal/admin/posts',{headers:{Cookie:cookies.get(2)}}),broken);
    assert.equal(response.status,503);assert.doesNotMatch(await response.text(),/fixtureServerSecret|SELECT|private_table/);
  }assert.doesNotMatch(logs.join(''),/fixtureServerSecret|SELECT|private_table/);}finally{console.error=logger;}
});
test('account throttling expires without permanently locking users; audit omits secrets',async()=>{
  const {bamMatKhau,b64u}=await import('../../backend/src/util.js'),salt=new Uint8Array(16).fill(7),password='Local-throttle-fixture-2026';
  db.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(4,?,?,?)').run('throttle_fixture',b64u(salt),await bamMatKhau(password,salt));
  const now=Date.now;let clock=now();Date.now=()=>clock;
  const login=mk=>worker.fetch(new Request('https://cms.test/api/dang-nhap',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://cms.test','CF-Connecting-IP':'192.0.2.44'},body:JSON.stringify({ten:'throttle_fixture',mk})}),env);
  try{
    for(let i=0;i<10;i++)assert.equal((await login('Wrong-fixture-password')).status,401);
    assert.equal((await login(password)).status,429);assert.equal(db.prepare('SELECT COUNT(*) AS n FROM khoa_tk WHERE user_id=4').get().n,0);
    clock+=16*60*1000;assert.equal((await login(password)).status,200);
    const sensitive='Fixture-private-article-body-not-for-audit';assert.equal((await call('/api/portal/admin/posts',{body:{...post(),slug:'audit-privacy-fixture',content:sensitive}})).status,200);
    const audit=JSON.stringify(db.prepare('SELECT * FROM portal_audit').all());for(const secret of [password,'Wrong-fixture-password',sensitive,cookies.get(2)])assert.equal(audit.includes(secret),false);
    assert.doesNotMatch(JSON.stringify(db.prepare('SELECT key FROM portal_rate_limits').all()),/throttle_fixture|Wrong-fixture-password/);
  }finally{Date.now=now;}
});
test('shared authentication rejects oversized or non-object JSON before account writes',async()=>{
  const before=db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  for(const path of ['/api/dang-nhap','/api/dang-ky'])for(const [raw,status] of [['null',400],['[]',400],['{broken',400],[JSON.stringify({ten:'x'.repeat(17000)}),413]]){
    const response=await worker.fetch(new Request('https://cms.test'+path,{method:'POST',headers:{Origin:'https://cms.test','Content-Type':'application/json','CF-Connecting-IP':'192.0.2.98'},body:raw}),env);assert.equal(response.status,status);
  }
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get().n,before);
});
