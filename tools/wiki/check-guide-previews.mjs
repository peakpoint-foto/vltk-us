import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(resolve('_round2_lab/node_modules/playwright/index.mjs')).href);
const origin='https://vltk-web-portal-staging.khoa-vnd92.workers.dev';
let credentials;try{credentials=JSON.parse(readFileSync('backups/portal-wiki/content-actor-staging.json','utf8'));}catch{throw new Error('Invalid private staging import identity file');}
const bundle=JSON.parse(readFileSync('portal/docs/cam-nang-v2.json','utf8'));
const imported=JSON.parse(readFileSync('docs/portal-wiki/evidence/content-import-staging-first.json','utf8'));
assert.equal(imported.origin,origin);assert.equal(imported.complete,true);assert.equal(imported.results.length,8);
const browser=await chromium.launch({headless:true}),result={complete:false,origin,pages:[]};
try{
  const context=await browser.newContext({reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/dang-nhap/');await page.getByLabel('Tên tài khoản').fill(credentials.username);await page.getByLabel('Mật khẩu',{exact:true}).fill(credentials.password);await page.getByRole('button',{name:/^Đăng nhập/}).click();await page.waitForURL('**/tai-khoan/');
  for(const width of [390,1440]){
    await page.setViewportSize({width,height:1000});
    for(const guide of bundle.guides){
      const saved=imported.results.find(r=>r.slug===guide.slug);assert.ok(Number.isSafeInteger(saved?.id));
      const response=await page.goto(origin+'/admin/preview/'+saved.id+'/',{waitUntil:'networkidle'});
      assert.equal(response.status(),200);assert.match(response.headers()['cache-control'],/no-store/);assert.match(await page.locator('meta[name=robots]').getAttribute('content'),/noindex/);
      await page.getByRole('heading',{level:1,name:guide.title,exact:true}).waitFor();
      assert.equal(await page.locator('article.reading > .eyebrow').isVisible(),true,'Preview revision label must be visible');
      assert.equal((await page.locator('article.reading > .eyebrow').textContent()).trim(),'XEM TRƯỚC · PHIÊN BẢN '+saved.revision);
      assert.ok((await page.locator('article.reading').innerText()).includes(guide.content.split('\n\n')[1]));
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);assert.equal(overflow,false);
      await page.screenshot({path:'docs/portal-wiki/evidence/guide-'+guide.slug+'-'+width+'.png',fullPage:true});result.pages.push({slug:guide.slug,id:saved.id,revision:saved.revision,width,status:response.status(),private:true,noindex:true,overflow});
    }
  }
  assert.deepEqual(errors,[]);result.complete=true;console.log(JSON.stringify({complete:true,pages:result.pages.length,private:true,noindex:true}));
}catch(e){console.error('Guide preview check failed: '+e.name+' '+String(e.message).split('Call log:')[0].slice(0,220));process.exitCode=1;}
finally{await browser.close();writeFileSync('docs/portal-wiki/evidence/content-previews-staging.json',JSON.stringify(result,null,2)+'\n');}
