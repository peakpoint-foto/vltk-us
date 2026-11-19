import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE||'_round2_lab/node_modules/playwright/index.mjs')).href);
const browser=await chromium.launch({headless:true});
const output=resolve('docs/portal-wiki/evidence');await mkdir(output,{recursive:true});
const results=[];
try {
  for(const width of [390,1440]){
    const context=await browser.newContext({viewport:{width,height:900},javaScriptEnabled:false});
    try {
      const page=await context.newPage(),errors=[];
      page.on('response',r=>{if(r.status()>=400)errors.push({url:r.url(),status:r.status()});});
      await page.goto('http://127.0.0.1:8793/wiki/',{waitUntil:'networkidle'});
      await page.getByRole('searchbox').fill('kim sang');
      await page.getByRole('button',{name:'Tìm kiếm',exact:true}).click();
      await page.getByRole('heading',{name:'Kết quả tra cứu'}).waitFor();
      await page.getByRole('link').filter({has:page.getByRole('heading',{name:'Kim Sáng Dược (tiểu)',exact:true})}).click();
      await page.getByRole('heading',{name:'Kim Sáng Dược (tiểu)',exact:true}).waitFor();
      assert.match(await page.locator('body').innerText(),/100 điểm/);
      const header=await page.locator('header.header').boundingBox(),breadcrumb=await page.locator('.wiki-page nav').boundingBox();
      assert.ok(breadcrumb.y>=header.y+header.height+8,'Header must not cover the breadcrumb');
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
      assert.equal(overflow,false);assert.deepEqual(errors,[]);
      await page.screenshot({path:resolve(output,`wiki-entry-${width}.png`),fullPage:true});
      results.push({width,noJavaScript:true,searchAndEntry:true,overflow,errors});
    } finally {await context.close();}
  }
} finally {await browser.close();await writeFile(resolve(output,'wiki-browser.json'),JSON.stringify({measuredAt:new Date().toISOString(),results},null,2)+'\n');}
console.log(JSON.stringify(results));
