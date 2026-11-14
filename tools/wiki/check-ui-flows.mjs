// Mutating scenarios run only against the isolated local preview.
import assert from 'node:assert/strict';
import {writeFileSync,mkdtempSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const origin='http://127.0.0.1:8794',result={complete:false,origin,checks:[],zoom:[]},check=name=>result.checks.push(name);
const file='docs/portal-wiki/evidence/ui-local-flows.json';
writeFileSync(file,JSON.stringify(result,null,2)+'\n');
try{
const {chromium}=await import(pathToFileURL(resolve('_round2_lab/node_modules/playwright/index.mjs')).href);
const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:390,height:900},reducedMotion:'reduce'}),page=await context.newPage();
try{
  await page.goto(origin+'/wiki/');
  await page.keyboard.press('Tab');await page.keyboard.press('Enter');assert.equal(await page.locator('#main').evaluate(n=>n===document.activeElement),true);check('Skip link moves keyboard focus to content');
  const menu=page.locator('.menu-toggle');await menu.click();await page.locator('#site-nav').getByRole('link',{name:'Wiki',exact:true}).focus();await page.keyboard.press('Escape');assert.equal(await menu.getAttribute('aria-expanded'),'false');assert.equal(await menu.evaluate(n=>n===document.activeElement),true);check('Mobile menu Escape closes and restores focus');
  await menu.click();await page.locator('.account-link').focus();await page.keyboard.press('Tab');assert.equal(await menu.getAttribute('aria-expanded'),'false');check('Menu closes when keyboard leaves header');
  await menu.click();await page.setViewportSize({width:1280,height:900});await page.waitForFunction(()=>document.querySelector('.menu-toggle').getAttribute('aria-expanded')==='false');check('Resize clears stale menu state');
  await page.setViewportSize({width:390,height:900});await page.goto(origin+'/wiki/ban-do/140/duoc-vuong-coc/');
  assert.equal(await page.locator('.wiki-contents').getAttribute('open'),null);await page.locator('.wiki-contents summary').click();await page.locator('.wiki-contents a[href="#wiki-related"]').click();assert.equal(new URL(page.url()).hash,'#wiki-related');check('Collapsible mobile contents links to the requested section');
  await page.addInitScript(()=>{window.uiCLS=0;new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.uiCLS+=e.value;}).observe({type:'layout-shift',buffered:true});});
  await page.route('**/portal/public/app.js*',async route=>{await new Promise(done=>setTimeout(done,1200));await route.continue();});
  await page.goto(origin+'/wiki/ban-do/320/chan-nui-truong-bach/',{waitUntil:'networkidle'});assert.ok(await page.evaluate(()=>window.uiCLS)<0.05,'Late script loading must not shift mobile wiki contents');check('Slow script loading does not collapse an already-painted mobile contents block');await page.unroute('**/portal/public/app.js*');
  await page.goto(origin+'/dang-nhap/');await page.getByLabel('Tên tài khoản').fill('preview_admin');await page.getByLabel('Mật khẩu',{exact:true}).fill('Local-CMS-Preview-Only-2026');
  await page.route('**/api/dang-nhap',r=>r.abort('failed'));await page.getByRole('button',{name:'Đăng nhập'}).click();await page.getByRole('alert').filter({hasText:'Không kết nối được máy chủ'}).waitFor();assert.equal(await page.getByLabel('Tên tài khoản').inputValue(),'preview_admin');assert.equal(await page.getByRole('button',{name:'Đăng nhập'}).isEnabled(),true);check('Offline sign-in preserves input and offers a localized retry');
  await page.unroute('**/api/dang-nhap');await page.route('**/api/dang-nhap',r=>r.fulfill({status:502,contentType:'text/html',body:'upstream'}));await page.getByRole('button',{name:'Đăng nhập'}).click();await page.getByRole('alert').filter({hasText:'Máy chủ chưa phản hồi đầy đủ'}).waitFor();check('Malformed server response has a localized error');
  await page.unroute('**/api/dang-nhap');await page.getByRole('button',{name:'Đăng nhập'}).click();await page.waitForURL('**/tai-khoan/');check('Sign-in succeeds after retry');
  await page.goto(origin+'/admin/');await page.locator('[data-cms-ready="1"]').waitFor();
  const ids=await page.locator('[data-cms-edit]').evaluateAll(nodes=>nodes.slice(0,2).map(n=>n.dataset.cmsEdit));
  let release,started;const held=new Promise(done=>release=done),requested=new Promise(done=>started=done);
  await page.route('**/api/portal/admin/posts?id='+ids[0],async route=>{started();await held;await route.abort('failed');});
  await page.locator(`[data-cms-edit="${ids[0]}"]`).click();await requested;
  await page.locator(`[data-cms-edit="${ids[1]}"]`).click();await page.waitForFunction(id=>document.querySelector('[data-cms-form] [name=id]').value===id,ids[1]);
  await page.locator('[data-cms-form] [name=title]').fill('Bài đang sửa phải giữ focus');release();
  await page.locator(`[data-cms-edit="${ids[0]}"]`).waitFor({state:'visible'});
  await page.waitForFunction(id=>!document.querySelector(`[data-cms-edit="${id}"]`).disabled,ids[0]);
  assert.equal(await page.locator('[data-cms-error]').textContent(),'');assert.equal(await page.locator('[data-cms-form] [name=title]').evaluate(n=>n===document.activeElement),true);check('Late failure from an old article cannot interrupt the active editor');
  await page.unroute('**/api/portal/admin/posts?id='+ids[0]);await page.getByRole('button',{name:'Bài mới',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('[data-cms-form] [name=id]').value);
  await page.locator('[data-cms-form] [name=title]').fill('Kiểm tra giao diện – nội dung dài '.repeat(4));await page.locator('[name=slug]').fill('kiem-tra-ui-'+Date.now());await page.locator('[name=content]').fill('## Hướng dẫn\n\nNội dung thử nghiệm chỉ có trong dữ liệu tạm tại máy này.');
  let failSave,saveStarted;const saving=new Promise(done=>failSave=done),saveRequested=new Promise(done=>saveStarted=done);
  await page.route('**/api/portal/admin/posts',async route=>{saveStarted();await saving;await route.abort('failed');});
  await page.getByRole('button',{name:'Lưu bài',exact:true}).click();await saveRequested;
  await page.locator('[data-cms-list-search] [name=q]').fill('khongtimthay-ui');await page.locator('[data-cms-list-search] button').click();await page.waitForFunction(()=>!document.querySelector('[data-cms-list-search] button').disabled);
  failSave();await page.waitForFunction(()=>!document.querySelector('[data-cms-form] [type=submit]').disabled);
  assert.match(await page.locator('[data-cms-error]').textContent(),/Không kết nối được máy chủ/);check('Filtering the list never hides a relevant current-draft save failure');
  await page.unroute('**/api/portal/admin/posts');await page.locator('[data-cms-list-search] [name=q]').fill('');await page.locator('[data-cms-list-search] button').click();await page.locator('[data-cms-edit]').first().waitFor();
  await page.route('**/api/portal/admin/posts',r=>r.request().method()==='POST'?r.abort('failed'):r.continue());await page.getByRole('button',{name:'Lưu bài',exact:true}).click();await page.locator('[data-cms-error]').filter({hasText:'Nội dung đang nhập vẫn được giữ lại'}).waitFor();assert.match(await page.locator('[name=content]').inputValue(),/Nội dung thử nghiệm/);assert.equal(await page.locator('[data-cms-error]').evaluate(n=>n===document.activeElement),true);check('Offline CMS save retains the draft and focuses its error');
  await page.unroute('**/api/portal/admin/posts');await page.getByRole('button',{name:'Lưu bài',exact:true}).click();await page.locator('[data-cms-status]').filter({hasText:'Đã lưu phiên bản'}).waitFor();check('CMS save recovers after network retry');
  const id=await page.locator('[data-cms-form] [name=id]').inputValue();await page.locator(`[data-cms-hide="${id}"]`).click();await page.locator(`[data-cms-edit="${id}"]`).locator('..').getByText('Đã ẩn',{exact:true}).waitFor();check('Hide action updates the visible public status');
  await page.goto(origin+'/');
  for(const button of await page.locator('[data-school-choice]').all()){
    await button.click();await page.waitForFunction(()=>!document.querySelector('[data-character-status]').textContent);
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    for(const img of await page.locator('[data-character-gallery] img:visible').all())assert.equal(await img.evaluate(n=>n.complete&&n.naturalWidth>0),true);
  }
  check('All ten school choices load visible artwork and update selection');
  await page.getByRole('button',{name:'Tin tức',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#news-list').getAttribute('aria-busy')!=='true');assert.equal(await page.locator('#news-list .tag').filter({hasText:'Sự kiện'}).count(),0);check('News filter updates its active state and content');
  await page.route('**/api/dang-xuat',r=>r.abort('failed'));await page.goto(origin+'/tai-khoan/');await page.getByRole('button',{name:'Đăng xuất'}).click();await page.locator('#toast').filter({hasText:'Không kết nối'}).waitFor();assert.equal(await page.getByRole('button',{name:'Đăng xuất'}).isEnabled(),true);check('Offline sign-out remains retryable');await page.unroute('**/api/dang-xuat');await page.getByRole('button',{name:'Đăng xuất'}).click();await page.waitForURL(origin+'/');check('Sign-out retry succeeds');
  const longLogin=await context.request.post(origin+'/api/dang-nhap',{headers:{Origin:origin},data:{ten:'preview_long_account',mk:'Local-CMS-Preview-Only-2026'}});assert.equal(longLogin.status(),200);
  for(const width of [375,390,768]){await page.setViewportSize({width,height:900});await page.goto(origin+'/tai-khoan/');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);assert.equal(await page.locator('.account-name').textContent(),'preview_long_account');}
  check('Maximum-length username stays readable without pushing navigation offscreen');
}finally{await browser.close();}
// chrome.tabs.setZoom changes actual browser zoom (1280 CSS px -> 640, DPR 1 -> 2).
const folder=mkdtempSync(resolve('backups/portal-wiki/zoom-extension-'));
writeFileSync(join(folder,'manifest.json'),JSON.stringify({manifest_version:3,name:'Local zoom audit',version:'1.0',permissions:['tabs'],background:{service_worker:'zoom.js'}}));writeFileSync(join(folder,'zoom.js'),'chrome.runtime.onInstalled.addListener(()=>{});');
const zoom=await chromium.launchPersistentContext('',{headless:true,channel:'chromium',viewport:{width:1280,height:900},args:['--disable-extensions-except='+folder,'--load-extension='+folder]});
try{
  const worker=zoom.serviceWorkers()[0]||await zoom.waitForEvent('serviceworker'),page=await zoom.newPage();
  const login=await zoom.request.post(origin+'/api/dang-nhap',{headers:{Origin:origin},data:{ten:'preview_admin',mk:'Local-CMS-Preview-Only-2026'}});assert.equal(login.status(),200);
  await page.goto(origin+'/wiki/');await worker.evaluate(async()=>{const tabs=await chrome.tabs.query({});await chrome.tabs.setZoom(tabs.find(t=>t.url.startsWith('http://127.0.0.1:8794/')).id,2);});
  for(const path of ['/','/wiki/','/wiki/ban-do/140/duoc-vuong-coc/','/huong-dan/bat-dau-choi/','/dang-nhap/','/tai-khoan/','/admin/','/admin/operations/']){
    await page.goto(origin+path,{waitUntil:'networkidle'});const metrics=await page.evaluate(()=>({width:innerWidth,dpr:devicePixelRatio,overflow:document.documentElement.scrollWidth>innerWidth+1}));assert.equal(metrics.width,640);assert.equal(metrics.dpr,2);assert.equal(metrics.overflow,false,path);result.zoom.push({path,...metrics});
  }
  result.complete=true;
}finally{await zoom.close();}
console.log(JSON.stringify({complete:result.complete,checks:result.checks.length,realZoom200:result.zoom.length}));
}catch(error){result.complete=false;console.error('UI interaction audit failed: '+error.message);process.exitCode=1;}
finally{result.finishedAt=new Date().toISOString();writeFileSync(file,JSON.stringify(result,null,2)+'\n');}
