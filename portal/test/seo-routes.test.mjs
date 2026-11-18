import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../../backend/src/index.js';
import staging from '../../backend/src/portal-staging-entry.js';
import {articleLd,esc,isoDate} from '../src/view.js';
import {wikiCatalog} from '../../backend/src/wiki/catalog.js';
import {entryUrl,wikiResults} from '../src/wiki-view.js';
const db=new DatabaseSync(':memory:');
for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql','portal/migrations/0005_cms_seo.sql','portal/migrations/0028_cms_revisions.sql'])db.exec(readFileSync(new URL('../../'+path,import.meta.url),'utf8'));
db.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'seo_fixture','unused','unused')");
for(let i=0;i<13;i++)db.prepare("INSERT INTO portal_posts(type,title,slug,content,status,published_at,author_id) VALUES('guide',?,?,'Useful guide content','published','2026-11-01 00:00:00',1)").run('SEO guide '+i,'seo-guide-'+i);
for(const status of ['draft','hidden'])db.prepare("INSERT INTO portal_posts(type,title,slug,content,status,author_id) VALUES('guide',?,?,'Private text',?,1)").run(status,'seo-'+status,status);
db.exec("INSERT INTO portal_posts(type,title,slug,content,status,published_at,author_id) VALUES('guide','Future','seo-future','Future text','published','2099-01-01 00:00:00',1)");
const statement=(sql,args=[])=>({bind:(...a)=>statement(sql,a),first:async()=>db.prepare(sql).get(...args)||null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({meta:{changes:Number(db.prepare(sql).run(...args).changes)}})});
const env={DB:{prepare:statement},PORTAL_WIKI_ENABLED:'1',PORTAL_CMS_V2_ENABLED:'1',SESSION_KEY:'seo-test-only',ASSETS:{fetch:async()=>new Response('Not found',{status:404})}};
const call=(path,handler=worker)=>handler.fetch(new Request('https://seo.test'+path),env);

test('public pagination has self canonical/OGURL, distinct title and crawlable first-page link',async()=>{
  const first=await (await call('/huong-dan/')).text(),second=await (await call('/huong-dan/?page=2')).text();
  assert.match(second,/<link rel="canonical" href="https:\/\/seo.test\/huong-dan\/\?page=2">/);
  assert.match(second,/<meta property="og:url" content="https:\/\/seo.test\/huong-dan\/\?page=2">/);
  assert.match(second,/<title>Cẩm nang · Trang 2/);assert.doesNotMatch(first,/<title>Cẩm nang · Trang 2/);
  assert.match(second,/href="\/huong-dan\/">← Trang trước/);assert.doesNotMatch(second,/<meta name="robots" content="noindex">/);
});
test('search is noindex, out-of-range lists are404, and aliases canonicalize consistently',async()=>{
  const search=await (await call('/huong-dan/?q=SEO')).text();assert.match(search,/<meta name="robots" content="noindex">/);
  const missing=await call('/huong-dan/?page=999');assert.equal(missing.status,404);assert.match(await missing.text(),/noindex/);
  const first=await (await call('/huong-dan/?page=1')).text();assert.match(first,/<link rel="canonical" href="https:\/\/seo.test\/huong-dan\/">/);
});
test('verified wiki entries have specific descriptions and schema reflects guide vs news with valid timestamps',async()=>{
  const descriptions=[];for(const entry of wikiCatalog.entries.slice(0,2)){const html=await (await call(entryUrl(entry))).text();const description=html.match(/<meta name="description" content="([^"]+)">/)[1];assert.ok(description.includes(esc(entry.name)));assert.ok(description.includes(esc(entry.summary)));descriptions.push(description);}assert.equal(new Set(descriptions).size,2);
  const post={type:'guide',title:'Guide',slug:'guide',content:'Text',published_at:'2026-11-01 00:00:00',updated_at:'2026-11-15T01:02:03Z'};
  const guide=articleLd(post,'https://seo.test')['@graph'][0];assert.equal(guide['@type'],'Article');assert.equal(new Date(guide.dateModified).toISOString(),'2026-11-15T01:02:03.000Z');
  assert.equal(articleLd({...post,type:'news'},'https://seo.test')['@graph'][0]['@type'],'NewsArticle');
  for(const value of ['2026-11-15 01:02:03','2026-11-15T01:02:03','2026-11-15T01:02:03Z','2026-11-15T08:02:03+07:00'])assert.equal(isoDate(value),'2026-11-15T01:02:03.000Z');
  for(const value of ['invalid','1',''])assert.equal(isoDate(value),'');
});
test('sitemap has only published/current pages and populated wiki categories',async()=>{
  const sitemap=await (await call('/sitemap.xml')).text();assert.match(sitemap,/<loc>https:\/\/seo.test\/wiki\/thuoc\/<\/loc>/);
  assert.doesNotMatch(sitemap,/seo-draft|seo-hidden|seo-future|\/wiki\/mon-phai\//);
  if(wikiCatalog.entries.some(e=>e.kind==='map'))assert.match(sitemap,/<loc>https:\/\/seo.test\/wiki\/ban-do\/<\/loc>/);
});
test('wiki browse pagination stays in the category while search pagination remains noindex surface',()=>{
  const result={items:wikiCatalog.entries.slice(0,1),page:1,total:21};
  assert.match(wikiResults(result,{kind:'medicine',browse:true}),/href="\/wiki\/thuoc\/\?page=2"/);
  assert.match(wikiResults(result,{kind:'medicine',q:'kim'}),/href="\/wiki\/tim-kiem\/\?/);
});
test('staging response policy prevents indexing without changing production metadata',async()=>{
  const stage=await call('/wiki/',staging);assert.equal(stage.status,200);assert.match(stage.headers.get('x-robots-tag'),/noindex/);
  assert.equal((await call('/wiki/')).headers.get('x-robots-tag'),null);
  for(const path of ['/dieu-khoan/','/chinh-sach/'])assert.match(await (await call(path)).text(),/noindex/);
  const config=readFileSync(new URL('../../backend/wrangler.portal-staging.toml',import.meta.url),'utf8'),patterns=JSON.parse(config.match(/^run_worker_first\s*=\s*(\[.*\])/m)[1]);
  for(const path of ['/game','/game/','/game.html','/index','/index/','/index.html'])assert.ok(patterns.includes(path),'Known static HTML aliases must reach staging noindex policy: '+path);
});
test('legacy articles without an excerpt get a specific description from their own content',async()=>{
  const html=await (await call('/huong-dan/seo-guide-0/')).text(),description=html.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.match(description,/SEO guide 0/);assert.match(description,/Useful guide content/);
  const schema=articleLd({type:'guide',title:'Fallback guide',slug:'fallback-guide',content:'Verified article body',published_at:'2026-11-01 00:00:00'},'https://seo.test')['@graph'][0];
  assert.match(schema.description,/Fallback guide.*Verified article body/);
});
