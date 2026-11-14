import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE||'_round2_lab/node_modules/playwright/index.mjs')).href);
const origin='http://127.0.0.1:8793',browser=await chromium.launch({headless:true});
const editor=await browser.newContext({viewport:{width:1440,height:1000}}),admin=await browser.newContext({viewport:{width:1440,height:1000}}),guest=await browser.newContext();
const result={complete:false};
const suffix=crypto.randomUUID().slice(0,8),slug='cms-browser-'+suffix,articlePath='/huong-dan/'+slug+'/';
async function login(context,name){const p=await context.newPage();await p.goto(origin+'/dang-nhap/');await p.getByLabel('Tên tài khoản').fill(name);await p.getByLabel('Mật khẩu',{exact:true}).fill('Local-CMS-Preview-Only-2026');await p.getByRole('button',{name:/^Đăng nhập/}).click();await p.waitForURL('**/tai-khoan/');return p;}
try {
  const e=await login(editor,'preview_editor');await e.getByRole('link',{name:'Mở trang quản trị'}).click();
  const form=e.locator('[data-cms-form]');await form.locator('[name=title]').fill('CMS browser guide');await form.locator('[name=slug]').fill(slug);await form.locator('[name=type]').selectOption('guide');await form.locator('[name=content]').fill('Initial public text');await form.locator('[name=entityKeys]').selectOption(['medicine:potion:1']);
  await form.getByRole('button',{name:'Lưu bài',exact:true}).click();await e.getByText('Đã lưu phiên bản 1.',{exact:true}).waitFor();
  const id=Number(await form.locator('[name=id]').inputValue());
  assert.equal((await guest.request.get(origin+articlePath)).status(),404);
  const a=await login(admin,'preview_admin');await a.goto(origin+'/admin/');await a.locator(`[data-cms-edit="${id}"]`).click();await a.waitForFunction(id=>document.querySelector('[name=id]').value===String(id),id);
  const af=a.locator('[data-cms-form]');await af.locator('[name=status]').selectOption('published');await af.getByRole('button',{name:'Lưu bài',exact:true}).click();await a.getByText('Đã lưu phiên bản 2.',{exact:true}).waitFor();
  assert.equal((await guest.request.get(origin+articlePath)).status(),200);
  assert.match(await (await guest.request.get(origin+'/wiki/thuoc/potion%3A1/kim-sang-duoc-tieu/')).text(),/CMS browser guide/);
  await form.locator('[name=title]').fill('Should conflict');await form.getByRole('button',{name:'Lưu bài',exact:true}).click();await e.locator('[data-cms-error]').filter({hasText:'Bài vừa được sửa'}).waitFor();
  await e.locator(`[data-cms-edit="${id}"]`).click();await e.waitForFunction(()=>document.querySelector('[name=expectedRevision]').value==='2');
  await form.locator('[name=title]').fill('Private editorial draft');await form.getByRole('button',{name:'Lưu bài',exact:true}).click();await e.getByText('Đã lưu phiên bản 3.',{exact:true}).waitFor();
  const live=await (await guest.request.get(origin+articlePath)).text();assert.match(live,/CMS browser guide/);assert.doesNotMatch(live,/Private editorial draft/);
  await a.locator(`[data-cms-edit="${id}"]`).click();await a.waitForFunction(()=>document.querySelector('[name=expectedRevision]').value==='3');
  await a.locator('[data-cms-history] p').filter({hasText:'Phiên bản 2 ·'}).getByRole('button',{name:'Xuất bản bản này'}).click();await a.getByText('Đã xuất bản phiên bản được chọn.',{exact:true}).waitFor();
  await a.locator('[data-cms-history] p').filter({hasText:'Phiên bản 1 ·'}).getByRole('button',{name:'Khôi phục nháp'}).click();await a.getByText('Đã khôi phục thành bản nháp mới.',{exact:true}).waitFor();
  await a.locator(`[data-cms-hide="${id}"]`).click();await a.getByText('Đã ẩn bài.',{exact:true}).waitFor();assert.equal((await guest.request.get(origin+articlePath)).status(),404);
  const second=await editor.request.post(origin+'/api/portal/admin/posts',{headers:{Origin:origin},data:{title:'CMS second selection',slug:'cms-second-selection-'+suffix,type:'guide',content:'Second content',status:'draft',published_at:'2026-11-10T00:00:00Z',expectedRevision:0}});assert.equal(second.status(),200);const secondId=(await second.json()).id;
  await e.reload();
  await e.route('**/api/portal/admin/revisions?id='+id,async route=>{const response=await route.fetch();await new Promise(r=>setTimeout(r,400));await route.fulfill({response});});
  await e.locator(`[data-cms-edit="${id}"]`).click();await e.locator(`[data-cms-edit="${secondId}"]`).click();await e.waitForFunction(id=>document.querySelector('[name=id]').value===String(id),secondId);await e.waitForTimeout(600);
  assert.equal(await form.locator('[name=id]').inputValue(),String(secondId));assert.doesNotMatch(await e.locator('[data-cms-history]').innerText(),/CMS browser guide/);
  await e.route('**/api/portal/admin/posts',async route=>{const response=await route.fetch();await new Promise(r=>setTimeout(r,400));await route.fulfill({response});});
  await form.getByRole('button',{name:'Lưu bài',exact:true}).click();await form.getByRole('button',{name:'Bài mới',exact:true}).click();await form.locator('[name=title]').fill('Unsaved new form');await e.waitForTimeout(700);
  assert.equal(await form.locator('[name=id]').inputValue(),'');assert.equal(await form.locator('[name=title]').inputValue(),'Unsaved new form');
  await e.locator(`[data-cms-edit="${secondId}"]`).click();await e.waitForFunction(id=>document.querySelector('[name=id]').value===String(id),secondId);
  await form.getByRole('button',{name:'Lưu bài',exact:true}).click();await form.locator('[name=title]').fill('Typed while saving');await e.waitForTimeout(700);
  assert.equal(await form.locator('[name=title]').inputValue(),'Typed while saving');assert.equal(await form.locator('[name=expectedRevision]').inputValue(),'3');
  let refreshStarted;const refreshing=new Promise(resolve=>{refreshStarted=resolve;});
  await e.route('**/api/portal/admin/posts?id='+secondId,async route=>{const response=await route.fetch();refreshStarted();await new Promise(r=>setTimeout(r,400));await route.fulfill({response});});
  await form.getByRole('button',{name:'Lưu bài',exact:true}).click();await refreshing;await form.locator('[name=title]').fill('Typed during refresh GET');await e.waitForTimeout(700);
  assert.equal(await form.locator('[name=title]').inputValue(),'Typed during refresh GET');assert.equal(await form.locator('[name=expectedRevision]').inputValue(),'4');
  for(const width of [390,1440]){await a.setViewportSize({width,height:1000});await a.goto(origin+'/admin/');assert.equal(await a.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await a.screenshot({path:resolve(`docs/portal-wiki/evidence/cms-${width}.png`),fullPage:true});}
  Object.assign(result,{complete:true,editorDraft:true,adminPublish:true,staleEdit409:true,privateDraftPreserved:true,wikiGuideLink:true,restoreCreatesDraft:true,hideRemovesPublic:true,selectionRaceGuarded:true,newFormPreserved:true,typingWhileSavingPreserved:true,typingDuringRefreshPreserved:true,mobileDesktop:true});
  console.log(JSON.stringify(result));
} finally {await browser.close();await writeFile(resolve('docs/portal-wiki/evidence/cms-browser.json'),JSON.stringify(result,null,2)+'\n');}
