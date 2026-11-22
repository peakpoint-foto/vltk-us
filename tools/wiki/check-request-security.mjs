import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(resolve('_round2_lab/node_modules/playwright/index.mjs')).href);
const origin='https://vltk-web-portal-staging.khoa-vnd92.workers.dev';
let credentials;try{credentials=JSON.parse(readFileSync('backups/portal-wiki/content-actor-staging.json','utf8'));}catch{throw Error('Invalid private staging identity');}
const browser=await chromium.launch({headless:true}),result={complete:false,origin,cases:[]};let step='login';
try{
  const context=await browser.newContext({viewport:{width:1440,height:1000}}),guest=await browser.newContext(),page=await context.newPage();let pageErrors=0;page.on('pageerror',()=>pageErrors++);
  const login=await context.request.post(origin+'/api/dang-nhap',{headers:{Origin:origin},data:{ten:credentials.username,mk:credentials.password},maxRedirects:0});assert.equal(login.status(),200);
  await page.goto(origin+'/tai-khoan/');assert.equal(new URL(page.url()).origin,origin);
  async function check(name,path,data,status,{headers={},omitOrigin=false}={}){
    step=name;const response=await context.request.post(origin+path,{headers:{'Content-Type':'application/json',...(!omitOrigin?{Origin:origin}:{}),...headers},data:typeof data==='string'?data:JSON.stringify(data),timeout:30000,maxRedirects:0});
    assert.equal(response.status(),status,name);result.cases.push({name,status:response.status()});return response;
  }
  await check('missing-origin','/api/portal/admin/posts',{},403,{omitOrigin:true});
  await check('null-origin','/api/portal/admin/posts',{},403,{headers:{Origin:'null'}});
  await check('foreign-origin','/api/portal/admin/posts',{},403,{headers:{Origin:'https://foreign.invalid'}});
  await check('same-site-is-insufficient','/api/portal/admin/posts',{},403,{omitOrigin:true,headers:{'Sec-Fetch-Site':'same-site'}});
  await check('same-origin-metadata-fallback','/api/portal/admin/posts',{},400,{omitOrigin:true,headers:{'Sec-Fetch-Site':'same-origin'}});
  await check('simple-content-type-spoof','/api/portal/admin/posts',{},415,{headers:{'Content-Type':'text/plain; x=application/json'}});
  await check('content-type-suffix-spoof','/api/portal/admin/posts',{},415,{headers:{'Content-Type':'application/json-spoof'}});
  await check('non-object-json','/api/portal/admin/posts','null',400);
  await check('portal-byte-limit','/api/portal/admin/posts',{content:'x'.repeat(530*1024)},413);
  await check('login-byte-limit','/api/dang-nhap',{ten:'x'.repeat(17000),mk:'invalid-fixture'},413);
  await check('register-byte-limit','/api/dang-ky',{ten:'x'.repeat(17000),mk:'invalid-fixture'},413);
  const slug='security-probe-'+crypto.randomUUID().slice(0,8),post={type:'guide',status:'draft',title:'Staging security fixture',slug,content:'ượ'.repeat(50000),published_at:'2026-11-15T00:00:00Z',expectedRevision:0};
  await check('inherited-type-rejected','/api/portal/admin/posts',{...post,type:'constructor'},400);
  await check('non-string-field-rejected','/api/portal/admin/posts',{...post,title:['spoof']},400);
  await check('script-url-rejected','/api/portal/admin/posts',{...post,image:'javascript:alert(1)'},400);
  await check('editor-cannot-publish','/api/portal/admin/posts',{...post,status:'published'},403);
  for(const endpoint of ['settings','users','roles'])await check('editor-denied-'+endpoint,'/api/portal/admin/'+endpoint,{},403);
  step='large-valid-browser-draft';
  const saved=await page.evaluate(async body=>{const r=await fetch('/api/portal/admin/posts',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(body)});return {status:r.status,data:await r.json()};},post);
  assert.equal(saved.status,200);assert.ok(Number.isSafeInteger(saved.data.id));
  const editable=await (await context.request.get(origin+'/api/portal/admin/posts?id='+saved.data.id,{maxRetries:2,maxRedirects:0})).json();assert.equal(editable.data.post.content.length,100000);assert.equal(editable.data.post.status,'draft');
  assert.equal((await guest.request.get(origin+'/huong-dan/'+slug+'/',{maxRetries:2,maxRedirects:0})).status(),404);result.cases.push({name:step,status:200,id:saved.data.id,characters:100000,publicStatus:404});
  step='spoofed-image';const spoof=await context.request.post(origin+'/api/portal/admin/upload',{headers:{Origin:origin},multipart:{file:{name:'image.png',mimeType:'image/png',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')}},maxRedirects:0});assert.equal(spoof.status(),415);result.cases.push({name:step,status:415});
  step='multipart-byte-limit';const huge=await context.request.post(origin+'/api/portal/admin/upload',{headers:{Origin:origin},multipart:{file:{name:'large.png',mimeType:'image/png',buffer:Buffer.alloc(9*1024*1024+1024)}},timeout:60000,maxRedirects:0});assert.equal(huge.status(),413);result.cases.push({name:step,status:413});
  step='game-selector';await page.goto(origin+'/play/',{waitUntil:'domcontentloaded'});assert.equal(new URL(page.url()).origin,origin);await page.locator('#s-select.on').waitFor({timeout:90000});
  const before=await context.request.get(origin+'/api/toi',{maxRetries:2,maxRedirects:0});assert.equal(before.status(),200);
  const previousCookie=(await context.cookies()).find(c=>c.name==='phien');assert.ok(previousCookie);
  step='offline-logout-visible';await page.route('**/api/dang-xuat',route=>route.abort('failed'));await page.locator('#cs-out').click();await page.locator('#cs-logout-error').waitFor();assert.match(await page.locator('#cs-logout-error').innerText(),/Chưa đăng xuất/);assert.equal(await page.locator('#cs-out').isEnabled(),true);assert.equal(await page.locator('#s-select.on').isVisible(),true);await page.unroute('**/api/dang-xuat');result.cases.push({name:step,preservedIdentity:true,retryVisible:true});
  step='maintenance-error-visible';await page.route('**/api/dang-xuat',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({loi:'Bảo trì kiểm thử',ma:'bao-tri'})}));await page.locator('#cs-out').click();await page.waitForFunction(()=>document.querySelector('#cs-logout-error')?.textContent.includes('Bảo trì kiểm thử'));assert.equal(await page.locator('#s-select.on').isVisible(),true);await page.unroute('**/api/dang-xuat');await page.screenshot({path:'docs/portal-wiki/evidence/security-logout-retry.png'});result.cases.push({name:step,preservedIdentity:true});
  step='real-shared-logout';const [loggingOut]=await Promise.all([page.waitForResponse(r=>new URL(r.url()).pathname==='/api/dang-xuat'&&r.request().method()==='POST'),page.locator('#cs-out').click()]);assert.equal(loggingOut.status(),200);await page.locator('#s-login.on').waitFor();assert.equal((await context.request.get(origin+'/api/toi',{maxRetries:2,maxRedirects:0})).status(),401);
  const replay=await guest.request.get(origin+'/api/toi',{headers:{Cookie:'phien='+previousCookie.value},maxRetries:2,maxRedirects:0});assert.equal(replay.status(),401);result.cases.push({name:step,status:200,oldCookieRejected:true});
  assert.equal(pageErrors,0,'No unhandled selector promise or script error');result.pageErrors=pageErrors;result.complete=true;console.log(JSON.stringify({complete:true,cases:result.cases.length,oldCookieRejected:true}));
}catch{console.error('Staging security check failed at '+step);result.failedStep=step;process.exitCode=1;}
finally{await browser.close();writeFileSync('docs/portal-wiki/evidence/security-staging-browser.json',JSON.stringify(result,null,2)+'\n');}
