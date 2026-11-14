import assert from 'node:assert/strict';import {readFileSync,writeFileSync} from 'node:fs';import {resolve} from 'node:path';import {createHash} from 'node:crypto';
const origin=process.env.PORTAL_SMOKE_ORIGIN,stage=origin==='https://vltk-web-portal-staging.khoa-vnd92.workers.dev';if(!stage&&origin!=='https://vltk-web.khoa-vnd92.workers.dev')throw new Error('Unexpected target');
const phase=process.env.PORTAL_SMOKE_PHASE||'security';if(!['security','cache','seo','ui','client'].includes(phase))throw Error('Unexpected smoke phase');
const release=readFileSync('backups/portal-wiki/latest-release.txt','utf8').trim(),checks=[];
async function get(path,options={}){let error;for(let i=0;i<3;i++)try{return await fetch(origin+path,{...options,signal:AbortSignal.timeout(15000)});}catch(e){error=e;}throw error;}
async function status(path,expected){const r=await get(path,{redirect:'manual'});assert.equal(r.status,expected,path);checks.push({path,status:r.status});return r;}
const home=await status('/',200);assert.match(await home.text(),/portal-v2/);assert.equal(home.headers.get('x-content-type-options'),'nosniff');assert.match(home.headers.get('content-security-policy'),/frame-ancestors 'none'/);
const wiki=await status('/wiki/',200);assert.match(await wiki.text(),/Wiki/);assert.match(wiki.headers.get('cache-control'),/no-store/);
const search=await status('/api/portal/wiki/search?q=kim%20sang',200);assert.ok((await search.json()).total>0);assert.equal((await get('/api/portal/wiki/search?q=kim%20sang',{headers:{'If-None-Match':search.headers.get('etag')}})).status,304);
const entry=await status('/wiki/thuoc/potion%3A1/kim-sang-duoc-tieu/',200);assert.match(await entry.text(),/100/);
await status('/wiki/tim-kiem/?q=kim+sang',200);await status('/api/health',200);await status('/api/portal/admin/posts',401);await status('/admin/',303);
for(const path of ['/backend/src/index.js','/portal/src/server.js','/portal/test/cms-routes.test.mjs','/tools/wiki/prepare-release.mjs','/backups/portal-wiki/staging-qa.json','/.env'])await status(path,404);
const site=await status('/sitemap.xml',200);assert.match(await site.text(),/\/wiki\/thuoc\//);
const hash=b=>createHash('sha256').update(b).digest('hex');
for(const path of ['portal/public/cms.js','portal/public/app.js','src/game/main.js','src/game/net.js','src/game/logout-selector.js',...(phase==='client'?['src/game/hud.js','src/game/huongdan.js','src/game/trothu.js','src/game/lookup-ref.js']:[])]){const r=await status('/'+path+'?release-smoke='+Date.now(),200);assert.equal(hash(Buffer.from(await r.arrayBuffer())),hash(readFileSync(resolve(release,path))),path);}
const play=await status('/play/',200);assert.match(await play.text(),/<base href="\/">/);
const result={ok:true,origin,checkedAt:new Date().toISOString(),checks,gameFilesMatchFrozenArtifact:true};writeFileSync('docs/portal-wiki/evidence/'+(stage?'staging':'production')+'-'+phase+'-smoke.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({ok:true,origin,checks:checks.length,gameFilesMatchFrozenArtifact:true}));
