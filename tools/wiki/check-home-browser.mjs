import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE||'_round2_lab/node_modules/playwright/index.mjs')).href);
const output=resolve('docs/portal-wiki/evidence');await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true}),results=[];
try {
  for(const width of [375,390,768,1280,1440]){
    const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
    try {
      const page=await context.newPage(),errors=[],portraits=new Set();
      page.on('pageerror',e=>errors.push(e.message));
      page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);if(r.url().includes('/characters/'))portraits.add(r.url());});
      await page.goto('http://127.0.0.1:8793/',{waitUntil:'networkidle'});
      const play=await page.locator('.portal-hero .portal-cta').boundingBox();assert.ok(play.y+play.height<=900,'Play must be visible in the initial viewport');
      const initiallyLoaded=portraits.size;assert.ok(initiallyLoaded<=2,`Expected at most initial portraits, got ${initiallyLoaded}`);
      const search=await page.locator('[data-home-search]').boundingBox();assert.ok(search.y<900,'Search must appear early');
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);assert.equal(overflow,false);
      const headline=page.locator('.portal-news .news-row strong').first();
      assert.ok(await headline.count(),'Preview must include populated news');
      assert.ok(await headline.evaluate(e=>parseFloat(getComputedStyle(e).fontSize))>=16);
      const transfer=await page.evaluate(()=>performance.getEntriesByType('resource').reduce((n,e)=>n+e.transferSize,0)+performance.getEntriesByType('navigation')[0].transferSize);
      await page.screenshot({path:resolve(output,`home-v2-${width}.png`),fullPage:true});
      for(const label of ['Tin tức','Sự kiện','Tất cả']){
        await page.locator('.portal-news').getByRole('button',{name:label,exact:true}).click();
        await page.waitForFunction(()=>!document.querySelector('#news-list').hasAttribute('aria-busy'));
        assert.equal(await page.locator('#news-list a[href^="/huong-dan/"]').count(),0,'Guide articles must not enter the news feed');
        assert.ok(await page.locator('#news-list .news-row').count()>0);
      }
      await page.getByRole('button',{name:'Thiên Vương',exact:true}).click();
      await page.locator('#school-thien-vuong:not([hidden])').waitFor();
      await page.getByRole('button',{name:'Đao',exact:true}).click();
      await page.locator('#branch-thien-vuong-dao-nam:not([hidden]) img').waitFor();
      assert.ok(portraits.size>initiallyLoaded);
      await page.getByRole('button',{name:'Thúy Yên',exact:true}).click();
      await page.locator('#school-thuy-yen:not([hidden])').waitFor();
      for(const school of await page.locator('[data-school-choice]').all()){
        const id=await school.getAttribute('aria-controls');
        await school.focus();await school.press('Enter');await page.locator('#'+id+':not([hidden])').waitFor();
        for(const branch of await page.locator('#'+id+' [data-branch-choice]').all()){
          const branchId=await branch.getAttribute('aria-controls');await branch.focus();await branch.press('Enter');await page.locator('#'+branchId+':not([hidden])').waitFor();
        }
        assert.ok(await school.evaluate(e=>e.getBoundingClientRect().height)>=44);
      }
      assert.equal(await page.locator('.character-float').first().evaluate(e=>getComputedStyle(e).animationName),'none');
      if(width<=680){
        await page.locator('.menu-toggle').click();await page.getByRole('link',{name:'Wiki',exact:true}).waitFor();
        await page.keyboard.press('Escape');assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'),'false');
      }
      assert.deepEqual(errors,[]);
      results.push({width,overflow,initiallyLoaded,transfer,playVisible:true,searchVisible:true,gallerySwitching:true,errors});
      console.log(JSON.stringify(results.at(-1)));
    } finally {await context.close();}
  }
} finally {await browser.close();await writeFile(resolve(output,'home-v2-browser.json'),JSON.stringify({measuredAt:new Date().toISOString(),results},null,2)+'\n');}
