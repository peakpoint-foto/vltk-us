import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(resolve('_round2_lab/node_modules/playwright/index.mjs')).href);
const origin='https://vltk-web-portal-staging.khoa-vnd92.workers.dev',wiki='/wiki/thuoc/potion%3A1/kim-sang-duoc-tieu/';
let credentials;try{credentials=JSON.parse(readFileSync('backups/portal-wiki/staging-qa.json','utf8'));}catch{throw Error('Private staging identities unavailable');}
const browser=await chromium.launch({headless:true}),guest=await browser.newContext(),admin=await browser.newContext(),editor=await browser.newContext();
const result={complete:false,origin,cases:[]},owned=[];let step='guest-cache',pageErrors=0;
const get=(context,path,headers={})=>context.request.get(origin+path,{headers,maxRedirects:0,maxRetries:2,timeout:30000});
async function write(path,body,context=admin){const response=await context.request.post(origin+path,{headers:{Origin:origin},data:body,maxRedirects:0,timeout:30000});assert.equal(response.status(),200);return response.json();}
async function warm(path){for(let i=0;i<5;i++){const r=await get(guest,path);assert.equal(r.status(),200);if(r.headers()['x-portal-cache']==='HIT')return r;await new Promise(done=>setTimeout(done,400));}throw Error('No real Cache API hit');}
try{
  const hit=await warm(wiki),etag=hit.headers().etag;assert.match(hit.headers()['cache-control'],/no-store/);assert.ok(etag);assert.equal((await get(guest,wiki,{'If-None-Match':etag})).status(),304);
  const head=await guest.request.head(origin+wiki,{maxRedirects:0});assert.equal(head.status(),200);assert.equal(await head.text(),'');result.cases.push({name:step,cache:'HIT',conditional:304,head:200});
  step='private-sessions';
  for(const [context,name,other] of [[admin,credentials.admin,credentials.editor],[editor,credentials.editor,credentials.admin]]){
    const login=await context.request.post(origin+'/api/dang-nhap',{headers:{Origin:origin},data:{ten:name,mk:credentials.password},maxRedirects:0});assert.equal(login.status(),200);
    const page=await context.newPage();page.on('pageerror',()=>pageErrors++);await page.goto(origin+wiki);assert.equal(new URL(page.url()).origin,origin);const account=await page.locator('.account-link').innerText();assert.ok(account.includes(name));assert.ok(!account.includes(other));
    const response=await get(context,wiki);assert.equal(response.headers()['x-portal-cache'],'BYPASS');assert.match(response.headers()['cache-control'],/private.*no-store/);
  }
  assert.doesNotMatch(await (await get(guest,wiki)).text(),new RegExp(credentials.admin+'|'+credentials.editor));result.cases.push({name:step,distinctSessions:2,private:true});
  step='publish-and-cache';const slug='cache-probe-'+crypto.randomUUID().slice(0,8),post={type:'guide',title:'Staging cache fixture',slug,content:'Public cache content',excerpt:'Staging only',status:'published',published_at:'2026-11-01T00:00:00Z',entityKeys:['medicine:potion:1'],expectedRevision:0};
  const saved=await write('/api/portal/admin/posts',{...post,status:'draft'});owned.push(saved.id);await write('/api/portal/admin/posts',{...post,id:saved.id,expectedRevision:1});const article='/huong-dan/'+slug+'/';await warm(article);assert.match(await (await warm(wiki)).text(),/Staging cache fixture/);result.cases.push({name:step,id:saved.id});
  step='draft-and-preview';await write('/api/portal/admin/posts',{...post,id:saved.id,expectedRevision:2,status:'draft',content:'PRIVATE CACHE REVISION',title:'PRIVATE CACHE TITLE'},editor);
  assert.doesNotMatch(await (await get(guest,article)).text(),/PRIVATE CACHE/);const preview=await get(editor,'/admin/preview/'+saved.id+'/');assert.match(preview.headers()['cache-control'],/private.*no-store/);assert.match(await preview.text(),/PRIVATE CACHE REVISION/);assert.equal((await get(guest,'/admin/preview/'+saved.id+'/')).status(),303);result.cases.push({name:step,private:true});
  step='hide-invalidates';await write('/api/portal/admin/hide',{id:saved.id,expectedRevision:3});assert.equal((await get(guest,article)).status(),404);assert.doesNotMatch(await (await get(guest,wiki)).text(),/Staging cache fixture|PRIVATE CACHE TITLE/);result.cases.push({name:step,status:404});
  step='future-hidden';const futurePost={...post,slug:slug+'-future',published_at:'2099-01-01T00:00:00Z'},future=await write('/api/portal/admin/posts',{...futurePost,status:'draft'});owned.push(future.id);await write('/api/portal/admin/posts',{...futurePost,id:future.id,expectedRevision:1});assert.equal((await get(guest,article.replace(slug,slug+'-future'))).status(),404);assert.doesNotMatch(await (await get(guest,'/sitemap.xml')).text(),new RegExp(slug));result.cases.push({name:step,status:404});
  step='dynamic-bypass';for(const path of [wiki+'?cache-probe=1','/wiki/tim-kiem/?q=kim','/wiki/hoat-dong/','/'])assert.equal((await get(guest,path)).headers()['x-portal-cache'],'BYPASS');
  assert.equal(pageErrors,0);result.cases.push({name:step,pageErrors});result.complete=true;
}catch{result.failedStep=step;console.error('Staging cache verification failed at '+step);process.exitCode=1;}
finally{
  result.fixtureCleanup=true;
  for(const id of owned)try{const response=await get(admin,'/api/portal/admin/posts?id='+id);assert.equal(response.status(),200);const {data}=await response.json();if(data.publicStatus==='published')await write('/api/portal/admin/hide',{id,expectedRevision:data.revision});}catch{result.fixtureCleanup=false;result.complete=false;process.exitCode=1;}
  await browser.close();writeFileSync('docs/portal-wiki/evidence/cache-staging-browser.json',JSON.stringify(result,null,2)+'\n');
}
if(result.complete)console.log(JSON.stringify({complete:true,cases:result.cases.length,fixtureCleanup:result.fixtureCleanup}));
