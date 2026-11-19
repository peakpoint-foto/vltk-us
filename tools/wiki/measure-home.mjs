import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFile} from 'node:fs/promises';
import {installBaselineObservers} from './browser-metrics.mjs';
const {chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE||'_round2_lab/node_modules/playwright/index.mjs')).href);
const browser=await chromium.launch({headless:true}),runs=[];
try {
  for(let run=1;run<=5;run++){
    const context=await browser.newContext({viewport:{width:390,height:844}});
    try {
      const page=await context.newPage(),errors=[];
      page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
      page.on('requestfailed',r=>errors.push(r.failure()?.errorText));
      const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
      await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750});
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});await page.addInitScript(installBaselineObservers);
      await page.goto('http://127.0.0.1:8793/',{waitUntil:'load',timeout:60000});await page.waitForTimeout(1500);
      runs.push(await page.evaluate(({run,errors})=>({run,errors,...window.baselineVitals,transfer:performance.getEntriesByType('resource').reduce((s,r)=>s+r.transferSize,0)+performance.getEntriesByType('navigation')[0].transferSize}),{run,errors}));
      console.log(JSON.stringify(runs.at(-1)));
    } finally {await context.close();}
  }
} finally {await browser.close();await writeFile(resolve('docs/portal-wiki/evidence/home-v2-lab.json'),JSON.stringify({profile:{origin:'http://127.0.0.1:8793',width:390,height:844,latencyMs:150,downloadBytesPerSecond:200000,cpuSlowdown:4,cacheDisabled:true,observationWindow:'load + 1500ms',labOnly:true},complete:runs.length===5,runs},null,2)+'\n');}
