import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {fileURLToPath} from 'node:url';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,realpathSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,basename} from 'node:path';
import {spawnSync} from 'node:child_process';
import {crawlPortal,parseSeoDocument} from '../../tools/wiki/seo-crawl.mjs';
let chromium;
try { ({chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE||'_round2_lab/node_modules/playwright/index.mjs')).href)); }
catch { console.log('SKIP seo-crawl: Playwright không có trong môi trường này'); process.exit(0); }
const browser=await chromium.launch({headless:true}),page=await browser.newPage();await page.route('**/*',r=>r.abort());after(()=>browser.close());
const parse=(text,mime)=>page.evaluate(parseSeoDocument,{text,mime});
const origin='https://audit.test';
const html=(title,path,body='',extra='')=>`<!doctype html><html lang="vi"><head><title>${title}</title><meta name="description" content="Description ${title}"><link rel="canonical" href="${origin+path}">${extra}</head><body><h1>${title}</h1><main id="main">${body}</main></body></html>`;
const sitemap=paths=>`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(p=>'<url><loc>'+origin+p.replaceAll('&','&amp;')+'</loc></url>').join('')}</urlset>`;
function fixture(overrides={},paths=['/','/wiki/']){
  const routes={'/robots.txt':'User-agent: *\nDisallow: /admin/\nSitemap: '+origin+'/sitemap.xml','/sitemap.xml':sitemap(paths),'/':html('Home','/','<a href="/wiki/#main">Wiki</a><a href="https://outside.invalid/">External</a><a href="/admin/">Private</a>'),'/wiki/':html('Wiki','/wiki/'),...overrides},requested=[];
  const fetcher=async(url,options)=>{assert.equal(options.method,'GET');assert.equal(options.redirect,'manual');assert.equal(new URL(url).origin,origin);requested.push(new URL(url).pathname+new URL(url).search);const value=routes[requested.at(-1)];if(value instanceof Error)throw value;return value instanceof Response?value.clone():new Response(value??'missing',{status:value===undefined?404:200,headers:{'Content-Type':requested.at(-1).endsWith('.xml')?'application/xml':requested.at(-1).endsWith('.txt')?'text/plain':'text/html'}});};
  return {fetcher,requested};
}
test('crawl validates real DOM metadata, sitemap, internal links and fragments without following private/external URLs',async()=>{
  const f=fixture(),result=await crawlPortal({origin,parse,fetcher:f.fetcher});assert.equal(result.complete,true);assert.equal(result.ok,true);assert.equal(result.pages.length,2);assert.equal(f.requested.includes('/admin/'),false);assert.deepEqual(result.issues,[]);
});
test('crawl catches canonical pagination errors, missing fragment, broken links and invalid structured data',async()=>{
  const f=fixture({'/':html('Home','/','<a href="/wiki/#gone">Bad anchor</a><a href="/huong-dan/missing/">Missing</a><a href="/huong-dan/?page=2">Page2</a>'),'/huong-dan/?page=2':html('Page2','/huong-dan/','','<script type="application/ld+json">{bad}</script>')});
  const r=await crawlPortal({origin,parse,fetcher:f.fetcher});assert.equal(r.ok,false);for(const kind of ['canonical','fragment','http-status','jsonld'])assert.ok(r.issues.some(i=>i.kind===kind),kind);
});
test('network errors and bounded traversal cannot produce a complete green report',async()=>{
  const f=fixture({'/wiki/':Error('private network details')});const broken=await crawlPortal({origin,parse,fetcher:f.fetcher});assert.equal(broken.complete,false);assert.equal(broken.ok,false);assert.ok(broken.issues.some(i=>i.kind==='fetch-failed'));assert.equal(JSON.stringify(broken).includes('private network details'),false);
  const good=fixture(),limited=await crawlPortal({origin,parse,fetcher:good.fetcher,limit:1});assert.equal(limited.complete,false);assert.equal(limited.ok,false);assert.ok(limited.issues.some(i=>i.kind==='crawl-limit'));
});
test('sitemap cannot hide an external or private URL and redirect loops are rejected',async()=>{
  const f=fixture({'/sitemap.xml':sitemap(['/','/admin/']).replace('</urlset>','<url><loc>https://outside.invalid/</loc></url></urlset>'),'/':html('Home','/','<a href="/wiki/a/">Loop</a>'),'/wiki/a/':new Response(null,{status:301,headers:{Location:'/wiki/b/'}}),'/wiki/b/':new Response(null,{status:301,headers:{Location:'/wiki/a/'}})});
  const r=await crawlPortal({origin,parse,fetcher:f.fetcher});assert.equal(r.ok,false);assert.ok(r.issues.some(i=>i.kind==='sitemap-url'));assert.ok(r.issues.some(i=>i.kind==='redirect-loop'));assert.equal(f.requested.includes('/admin/'),false);
});
test('staging noindex is required while production indexed pages must remain indexable',async()=>{
  const f=fixture();const stage=await crawlPortal({origin,parse,fetcher:async(url,options)=>{const r=await f.fetcher(url,options);r.headers.set('X-Robots-Tag','noindex, nofollow');return r;},staging:true});assert.equal(stage.ok,true);
  const wrong=fixture({'/wiki/':html('Wiki','/wiki/','','<meta name="robots" content="noindex">')});const production=await crawlPortal({origin,parse,fetcher:wrong.fetcher});assert.ok(production.issues.some(i=>i.kind==='noindex'));
  const missing=fixture();assert.ok((await crawlPortal({origin,parse,fetcher:missing.fetcher,staging:true})).issues.some(i=>i.kind==='staging-indexable'));
});
test('JSON literals are not accepted as structured page metadata',async()=>{
  const f=fixture({'/wiki/':html('Wiki','/wiki/','','<script type="application/ld+json">42</script>')});
  assert.ok((await crawlPortal({origin,parse,fetcher:f.fetcher})).issues.some(i=>i.kind==='jsonld'));
});
test('dependency startup failure replaces old green CLI evidence without making HTTP requests',()=>{
  const root=mkdtempSync(join(tmpdir(),'portal-seo-')),folder=join(root,'docs/portal-wiki/evidence'),file=join(folder,'seo-production-final.json');
  try{mkdirSync(folder,{recursive:true});writeFileSync(file,JSON.stringify({ok:true,complete:true}));const child=spawnSync(process.execPath,[fileURLToPath(new URL('../../tools/wiki/check-seo.mjs',import.meta.url)),'production'],{cwd:root,encoding:'utf8'});assert.notEqual(child.status,0);const result=JSON.parse(readFileSync(file,'utf8'));assert.equal(result.ok,false);assert.equal(result.complete,false);assert.ok(result.issues.some(i=>i.kind==='runner-failed'));}
  finally{const checked=realpathSync(root);if(dirname(checked)!==realpathSync(tmpdir())||!basename(checked).startsWith('portal-seo-'))throw Error('Unsafe test cleanup');rmSync(checked,{recursive:true,force:true});}
});
test('an image heading with meaningful alt remains a valid accessible H1',async()=>{
  const f=fixture({'/':html('Home','/').replace('<h1>Home</h1>','<h1><img alt="Home" src="https://outside.invalid/title.png"></h1>')});
  assert.equal((await crawlPortal({origin,parse,fetcher:f.fetcher})).ok,true);
});
