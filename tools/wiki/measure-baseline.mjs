// Read-only browser measurement. Run from repository root; no accounts created.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import { installBaselineObservers } from './browser-metrics.mjs';
const {chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE||'_round2_lab/node_modules/playwright/index.mjs')).href);
const origin=process.env.PORTAL_MEASURE_ORIGIN||'https://vltk-web.khoa-vnd92.workers.dev';
const output=resolve('docs/portal-wiki/evidence');
await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true});
const runs=[];
try {
  for(const route of ['/','/huong-dan/','/huong-dan/bat-dau-choi/','/dang-nhap/'])for(let run=1;run<=5;run++){
    const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
    try {
      const page=await context.newPage();
      const cdp=await context.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750});
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
      await page.addInitScript(installBaselineObservers);
      const errors=[],httpErrors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error')errors.push(`console: ${m.text()}`);});
      page.on('requestfailed',r=>errors.push(`request: ${r.url()} ${r.failure()?.errorText}`));
      page.on('response',r=>{if(r.status()>=400)httpErrors.push({url:r.url(),status:r.status()});});
      const response=await page.goto(origin+route,{waitUntil:'load',timeout:90000});
      await page.waitForTimeout(1500);
      const measurement=await page.evaluate(()=>({
        ...window.baselineVitals,
        finalUrl:location.href,
        title:document.title,
        horizontalOverflow:document.documentElement.scrollWidth>innerWidth,
        brokenImages:[...document.images].filter(img=>img.complete&&!img.naturalWidth).map(img=>img.currentSrc||img.src),
        timing:performance.getEntriesByType('navigation').map(n=>({ttfb:n.responseStart,dcl:n.domContentLoadedEventEnd,load:n.loadEventEnd,transfer:n.transferSize})),
        resources:performance.getEntriesByType('resource').map(r=>({name:r.name,transfer:r.transferSize,duration:r.duration,type:r.initiatorType})),
      }));
      const result={route,run,status:response?.status(),errors,httpErrors,...measurement};
      runs.push(result);
      if(run===1)await page.screenshot({path:resolve(output,`baseline-${route.split('/').filter(Boolean).join('-')||'home'}-390.png`),fullPage:true});
      console.log(JSON.stringify({route,run,status:result.status,lcp:result.lcp,cls:result.cls}));
    } finally { await context.close(); }
  }
} finally {
  await browser.close();
  await writeFile(resolve(output,'browser-baseline.json'),JSON.stringify({measuredAt:new Date().toISOString(),complete:runs.length===20,origin,profile:{viewport:'390x844',cpuSlowdown:4,latencyMs:150,downloadBytesPerSecond:200000,coldBrowserContext:true,observationWindow:'load + 1500ms; lab only',clsAlgorithm:'maximum session window'},runs},null,2)+'\n');
}
