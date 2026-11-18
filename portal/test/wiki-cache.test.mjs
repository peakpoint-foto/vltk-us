import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../../backend/src/index.js';
import {ky,docCookie} from '../../backend/src/util.js';
import {publicHtml,htmlCacheKey} from '../src/public-cache.js';

const db=new DatabaseSync(':memory:');
for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql','portal/migrations/0005_cms_seo.sql','portal/migrations/0028_cms_revisions.sql'])db.exec(readFileSync(new URL('../../'+path,import.meta.url),'utf8'));
for(const id of [1,2])db.prepare('INSERT INTO users(id,ten,muoi,bam,admin) VALUES (?,?,?,?,?)').run(id,'cache_user_'+id,'unused','unused',id===1?1:0);
const statement=(sql,args=[])=>({bind:(...a)=>statement(sql,a),first:async()=>db.prepare(sql).get(...args)||null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({meta:{changes:Number(db.prepare(sql).run(...args).changes)}})});
const env={PORTAL_HTML_CACHE_ENABLED:'1',PORTAL_CMS_V2_ENABLED:'1',PORTAL_WIKI_ENABLED:'1',SESSION_KEY:'cache-test-only',DB:{prepare:statement,batch:async queries=>{db.exec('BEGIN');try{const out=[];for(const q of queries)out.push(await q.run());db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}}},ASSETS:{fetch:async()=>new Response('Missing',{status:404})}};
const cookies=[];for(const id of [1,2])cookies[id]=docCookie(await ky(env,{u:id,t:Date.now()+3600000,v:0})).split(';')[0];
let now=0,puts=0;const stored=new Map();globalThis.caches={default:{async match(key){const row=stored.get(key.url);return row&&row.until>now?row.response.clone():undefined;},async put(key,response){assert.doesNotMatch(response.headers.get('cache-control'),/no-store|private/);assert.equal(response.headers.get('cache-control'),'public, max-age=60');puts++;stored.set(key.url,{response:response.clone(),until:now+60000});}}};
async function call(path,{user,body,...options}={},bindings=env){const tasks=[];const response=await worker.fetch(new Request('https://cache.test'+path,{headers:{...(user?{Cookie:cookies[user]}:{}),...(body?{Origin:'https://cache.test','Content-Type':'application/json'}:{})},method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,...options}),bindings,{waitUntil:p=>tasks.push(p)});await Promise.all(tasks);return response;}
const wiki='/wiki/thuoc/potion%3A1/kim-sang-duoc-tieu/';

test('guest wiki caches for60s and browsers retain no-store; expired entries miss',async()=>{
  const first=await call(wiki);assert.equal(first.headers.get('x-portal-cache'),'MISS');const text=await first.text();
  const hit=await call(wiki);assert.equal(hit.headers.get('x-portal-cache'),'HIT');assert.equal(await hit.text(),text);assert.match(hit.headers.get('cache-control'),/no-store/);assert.match(hit.headers.get('vary'),/Cookie/);assert.equal(hit.headers.get('set-cookie'),null);
  now+=60001;assert.equal((await call(wiki)).headers.get('x-portal-cache'),'MISS');
});
test('cookie sessions never read or populate shared HTML; preview remains private',async()=>{
  const before=puts;
  for(const id of [1,2]){const response=await call(wiki,{user:id});assert.match(response.headers.get('cache-control'),/private.*no-store/);const text=await response.text();assert.match(text,new RegExp('cache_user_'+id));assert.doesNotMatch(text,new RegExp('cache_user_'+(id===1?2:1)));}
  assert.equal(puts,before);assert.doesNotMatch(await (await call(wiki)).text(),/cache_user_/);
  assert.equal((await call('/admin/preview/999/',{user:1})).status,404);assert.equal(puts,before);
});
test('CMS publish/hide invalidates wiki guides and cached public article before serving',async()=>{
  const post={type:'guide',title:'Cache published guide',slug:'cache-guide',status:'published',content:'Public content',excerpt:'Summary',published_at:'2026-11-01T00:00:00Z',entityKeys:['medicine:potion:1'],expectedRevision:0};
  const created=await (await call('/api/portal/admin/posts',{user:1,body:post})).json();assert.ok(created.id);
  const live=await call(wiki);assert.equal(live.headers.get('x-portal-cache'),'MISS');assert.match(await live.text(),/Cache published guide/);
  await call('/huong-dan/cache-guide/');assert.equal((await call('/huong-dan/cache-guide/')).headers.get('x-portal-cache'),'HIT');
  assert.equal((await call('/api/portal/admin/hide',{user:1,body:{id:created.id,expectedRevision:1}})).status,200);
  assert.equal((await call('/huong-dan/cache-guide/')).status,404);const hidden=await call(wiki);assert.equal(hidden.headers.get('x-portal-cache'),'MISS');assert.doesNotMatch(await hidden.text(),/Cache published guide/);
  await call('/api/portal/admin/posts',{user:1,body:{...post,slug:'cache-future',published_at:'2099-01-01T00:00:00Z'}});assert.equal((await call('/huong-dan/cache-future/')).status,404);assert.doesNotMatch(await (await call('/sitemap.xml')).text(),/cache-future/);
});
test('HTML validators support weak comparison and HEAD never caches an empty body',async()=>{
  const before=puts,coldHead=await call('/wiki/',{method:'HEAD'});assert.equal(coldHead.headers.get('x-portal-cache'),'MISS');assert.equal(await coldHead.text(),'');assert.equal(puts,before);
  const coldGet=await call('/wiki/');assert.equal(coldGet.headers.get('x-portal-cache'),'MISS');assert.equal(coldGet.headers.get('etag'),coldHead.headers.get('etag'));assert.ok((await coldGet.text()).length>500);
  const html=await call(wiki),etag=html.headers.get('etag');assert.match(etag,/^"[a-f0-9]{64}"$/);
  for(const tag of [etag,'W/'+etag,'"other", W/'+etag,'*']){const same=await call(wiki,{headers:{'If-None-Match':tag}});assert.equal(same.status,304);assert.equal(await same.text(),'');}
  const revalidated=await call(wiki,{headers:{'Cache-Control':'no-cache',Pragma:'no-cache','If-None-Match':'W/'+etag}});assert.equal(revalidated.status,304);assert.equal(revalidated.headers.get('x-portal-cache'),'BYPASS');assert.equal(await revalidated.text(),'');
  const head=await call(wiki,{method:'HEAD'});assert.equal(head.status,200);assert.equal(await head.text(),'');assert.ok((await (await call(wiki)).text()).length>500);
  assert.equal((await call(wiki,{headers:{'If-None-Match':'"other"'}})).status,200);
});
test('cache key separates catalog, public revision, render flags, origin and path',async()=>{
  const input={origin:'https://cache.test',path:wiki,dataVersion:'one',state:{revision:1},variant:['1','1']};const key=await htmlCacheKey(input);
  for(const patch of [{dataVersion:'two'},{state:{revision:2}},{variant:['0','1']},{origin:'https://other.test'},{path:'/wiki/'}])assert.notEqual(await htmlCacheKey({...input,...patch}),key);
});
test('queries, auth headers, flags, dynamic pages and cache-control bypass shared lookup',async()=>{
  const before=puts;
  for(const [path,options] of [[wiki+'?q=x',{}],[wiki,{headers:{Cookie:''}}],[wiki,{headers:{Authorization:'Bearer test'}}],[wiki,{headers:{'Cache-Control':'no-cache'}}],['/wiki/tim-kiem/?q=kim',{}],['/wiki/hoat-dong/',{}],['/',{}]])await call(path,options);
  await call(wiki,{}, {...env,PORTAL_HTML_CACHE_ENABLED:'0'});await call(wiki,{}, {...env,PORTAL_CMS_V2_ENABLED:'0'});assert.equal(puts,before);
});
test('cache errors degrade to rendering; private/cookie/noindex/error responses never populate',async()=>{
  const request=new Request('https://cache.test/wiki/'),before=puts;
  for(const response of [new Response('Oops',{status:503}),new Response('Private',{headers:{'Content-Type':'text/html','Cache-Control':'private, no-store'}}),new Response('Cookie',{headers:{'Content-Type':'text/html','Set-Cookie':'fixture=1'}}),new Response('<meta name="robots" content="noindex">',{headers:{'Content-Type':'text/html'}})]){stored.clear();await publicHtml(request,env,null,async()=>response);}
  assert.equal(puts,before);const saved=globalThis.caches;globalThis.caches={default:{match:async()=>{throw Error('private cache error');}}};
  try{const response=await publicHtml(request,env,null,async()=>new Response('Rendered',{headers:{'Content-Type':'text/html'}}));assert.equal(await response.text(),'Rendered');}finally{globalThis.caches=saved;}
  const invalidState={...env,DB:{prepare:()=>({first:async()=>null})}};
  const fallback=await publicHtml(request,invalidState,null,async()=>new Response('Rendered without state',{headers:{'Content-Type':'text/html'}}));assert.equal(await fallback.text(),'Rendered without state');assert.equal(fallback.headers.get('x-portal-cache'),'BYPASS');assert.equal(puts,before);
});
