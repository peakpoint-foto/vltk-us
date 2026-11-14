import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../../backend/src/index.js';
import {wikiCatalog} from '../../backend/src/wiki/catalog.js';
import {entryUrl} from '../src/wiki-view.js';
import {renderWikiEntry} from '../src/wiki-view.js';
const sql=new DatabaseSync(':memory:');
for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql','portal/migrations/0005_cms_seo.sql'])sql.exec(readFileSync(new URL('../../'+path,import.meta.url),'utf8'));
const statement=(s,args=[])=>({bind:(...a)=>statement(s,a),first:async()=>sql.prepare(s).get(...args)||null,all:async()=>({results:sql.prepare(s).all(...args)}),run:async()=>({meta:{changes:Number(sql.prepare(s).run(...args).changes)}})});
const env={DB:{prepare:statement},SESSION_KEY:'wiki-test-only',PORTAL_WIKI_ENABLED:'1',ASSETS:{fetch:async()=>new Response('missing',{status:404})}};
const call=(path,options={},bindings=env)=>worker.fetch(new Request('https://wiki.test'+path,options),bindings);
test('public wiki works without login and default flag keeps it disabled',async()=>{
  const r=await call('/wiki/');assert.equal(r.status,200);assert.match(await r.text(),/Tra cứu võ lâm/);
  assert.equal((await call('/wiki/',{}, {...env,PORTAL_WIKI_ENABLED:'0'})).status,404);
  assert.equal((await call('/api/tra-cuu')).status,401);
});
test('homepage rollout flags select the new design without exposing disabled wiki',async()=>{
  const newEnv={...env,PORTAL_V2_ENABLED:'1'};
  const html=await (await call('/',{},newEnv)).text();assert.match(html,/data-home-search/);assert.match(html,/Mới nhập giang hồ/);
  const withoutWiki=await (await call('/',{}, {...newEnv,PORTAL_WIKI_ENABLED:'0'})).text();assert.doesNotMatch(withoutWiki,/href="\/wiki|action="\/wiki/);
  const oldHtml=await (await call('/',{},env)).text();assert.doesNotMatch(oldHtml,/data-home-search/);
});
test('news feed remains separate from guides after filter requests',async()=>{
  sql.exec("INSERT INTO users(id,ten,muoi,bam) VALUES (77,'feed_fixture','unused','unused')");
  const insert=sql.prepare("INSERT INTO portal_posts(type,title,slug,content,status,published_at,author_id) VALUES (?,?,?,'Text','published','2026-11-10 00:00:00',77)");
  insert.run('news','News only','news-fixture');insert.run('guide','Guide only','guide-fixture');
  try {
    const news=await (await call('/api/portal/posts?feed=news')).json();assert.equal(news.data.length,1);assert.equal(news.data[0].type,'news');
    const legacy=await (await call('/api/portal/posts')).json();assert.ok(legacy.data.some(p=>p.type==='guide'));
  } finally {sql.exec('DELETE FROM portal_posts WHERE author_id=77; DELETE FROM users WHERE id=77');}
});
test('SSR entry contains facts, canonical, version and no game bundle or manifest',async()=>{
  const url=entryUrl(wikiCatalog.entries[0]),r=await call(url),body=await r.text();
  assert.equal(r.status,200);assert.match(body,/Hồi sinh lực|Hồi nội lực/);assert.match(body,/Đối chiếu/);
  assert.ok(body.includes('href="https://wiki.test'+url+'"'));
  assert.doesNotMatch(body,/sourceManifest|backend\/src|src\/game\/main/);
  assert.ok(body.includes(wikiCatalog.dataVersion.slice(0,12)));
  const old=await call(url.replace(/[^/]+\/$/,'old-slug/'));assert.equal(old.status,301);assert.equal(old.headers.get('location'),url);
});
test('schedule errors remain explicit and untrusted text cannot become markup',async()=>{
  const schedule=await call('/api/portal/activities',{}, {...env,DB:{prepare:()=>({all:async()=>({results:[]})})}});assert.equal(schedule.status,200);assert.equal((await schedule.json()).source,'default');
  const failure=await call('/api/portal/activities',{}, {...env,DB:{prepare:()=>{throw new Error('private SQL');}}});
  assert.equal(failure.status,503);assert.equal((await failure.json()).source,'unavailable');assert.match(failure.headers.get('cache-control'),/no-store/);
  const html=await (await call('/wiki/hoat-dong/')).text();assert.match(html,/Chưa đọc được lịch hoạt động/);
  const malicious=structuredClone(wikiCatalog.entries[0]);malicious.summary='<script>alert(1)</script>';
  assert.doesNotMatch(renderWikiEntry(malicious),/<script>alert/);
});
test('search supports HTML and JSON; invalid input and unknown entry are controlled',async()=>{
  const html=await call('/wiki/tim-kiem/?q=kim+sang');assert.equal(html.status,200);assert.match(await html.text(),/noindex/);
  const api=await call('/api/portal/wiki/search?q=kim+sang');assert.equal(api.status,200);assert.ok((await api.json()).total>0);
  assert.equal(api.headers.get('set-cookie'),null);
  assert.equal((await call('/api/portal/wiki/search?page=0')).status,400);
  assert.equal((await call('/wiki/thuoc/missing/no/')).status,404);
  assert.equal((await call('/wiki/%ZZ/')).status,400);
  assert.equal((await call('/wiki/',{method:'POST'})).status,405);
  assert.equal(await (await call('/wiki/',{method:'HEAD'})).text(),'');
});
test('public JSON ETag, private HTML cache and sitemap are correct',async()=>{
  const r=await call('/api/portal/wiki/search?q=kim');
  const hit=await call('/api/portal/wiki/search?q=kim',{headers:{'If-None-Match':r.headers.get('etag')}});assert.equal(hit.status,304);
  for(const value of ['W/'+r.headers.get('etag'),'"other", W/'+r.headers.get('etag'),'*'])assert.equal((await call('/api/portal/wiki/search?q=kim',{headers:{'If-None-Match':value}})).status,304);
  for(const value of ['W/"other"','prefix'+r.headers.get('etag'),r.headers.get('etag')+'suffix'])assert.equal((await call('/api/portal/wiki/search?q=kim',{headers:{'If-None-Match':value}})).status,200);
  assert.equal(await hit.text(),'');
  const html=await call('/wiki/',{headers:{Cookie:'unrelated=1'}});assert.match(html.headers.get('cache-control'),/no-store/);
  const sitemap=await (await call('/sitemap.xml')).text();assert.ok(sitemap.includes(entryUrl(wikiCatalog.entries[0])));
  const hidden=await (await call('/sitemap.xml',{}, {...env,PORTAL_WIKI_ENABLED:'0'})).text();assert.ok(!hidden.includes('/wiki/'));
});
