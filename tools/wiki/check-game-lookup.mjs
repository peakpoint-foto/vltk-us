// Full game flow runs only against the isolated local Wrangler/D1/DO instance.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const mode=process.argv[2]||'artifact';if(!['candidate','artifact'].includes(mode))throw Error('Select candidate or artifact');
const origin='http://127.0.0.1:8795',file='docs/portal-wiki/evidence/client-game-'+mode+'.json';
const report={complete:false,origin,mode,startedAt:new Date().toISOString(),cases:[],httpFailures:[],pageErrors:[]};
writeFileSync(file,JSON.stringify(report,null,2)+'\n');let browser;
try{
  const [{lookupRef},{wikiCatalog},{formatFactValue}]=await Promise.all([import('../../src/game/lookup-ref.js'),import('../../backend/src/wiki/catalog.js'),import('../../backend/src/wiki/facts.js')]);
  const {chromium}=await import(pathToFileURL(resolve('_round2_lab/node_modules/playwright/index.mjs')).href);
  browser=await chromium.launch({headless:true});const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),page=await context.newPage();
  page.on('pageerror',e=>report.pageErrors.push(e.message));page.on('response',r=>{if(r.status()>=400)report.httpFailures.push({path:new URL(r.url()).pathname,status:r.status()});});
  if(mode==='candidate')for(const name of ['lookup-ref','huongdan','trothu','hud'])await page.route('**/src/game/'+name+'.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:readFileSync('src/game/'+name+'.js')}));
  const credentials={ten:'lookup_fixture',mk:'Local-Lookup-Preview-Only-2026'};
  const guest=await context.request.get(origin+'/api/tra-cuu',{maxRedirects:0});assert.equal(guest.status(),401);
  const registered=await context.request.post(origin+'/api/dang-ky',{headers:{Origin:origin},data:credentials,maxRedirects:0});assert.ok([200,409].includes(registered.status()));
  const login=await context.request.post(origin+'/api/dang-nhap',{headers:{Origin:origin},data:credentials,maxRedirects:0});assert.equal(login.status(),200);
  await page.goto(origin+'/play/',{waitUntil:'domcontentloaded'});await page.locator('#s-select.on').waitFor({timeout:60000});
  if(await page.locator('#cs-new').count()){
    await page.locator('#cs-new').click();await page.locator('#sv-ok').click();await page.locator('#cc-name').fill('WikiFixture');await page.locator('#cc-ok').click();
  }else await page.locator('#cs-go').click();
  await page.locator('.jx-hdbtn').waitFor({timeout:90000});console.log('Entered actual local game character');
  report.cases.push('Authenticated selector and real local character entry');
  await page.locator('.jx-hdbtn').click();await page.locator('.hd-khung [data-n=Tab1]').click();await page.locator('.hd-idx [data-muc]').first().waitFor();
  const response=await context.request.get(origin+'/api/tra-cuu'),catalog=await response.json();assert.match(catalog.v,/^wiki-/);
  assert.equal(catalog.nhom.reduce((n,g)=>n+g.muc.length,0),230);report.items=230;
  const same=await context.request.get(origin+'/api/tra-cuu',{headers:{'If-None-Match':response.headers().etag}});assert.equal(same.status(),304);assert.equal(await same.text(),'');
  const cached=await page.evaluate(async()=>{const {Net}=await import('/src/game/net.js');const before=Net._tc;const after=await Net.traCuu();return before===after;});assert.equal(cached,true);
  report.cases.push('Authenticated 230-item shared contract and real Net ETag/304 reuse');
  const clickRef=async(selector,reference)=>page.locator(selector).evaluateAll((nodes,ref)=>{const row=nodes.find(n=>n.dataset.muc===ref);if(!row)throw Error('Lookup row absent');row.click();},reference);
  let desktop=0;
  for(const group of catalog.nhom)for(const item of group.muc){
    await clickRef('.hd-idx [data-muc]',lookupRef(group.id,item.id));
    assert.equal(await page.locator('.hd-noi-ten').innerText(),item.ten);
    assert.equal(await page.locator('.hd-idx .on[data-muc]').count(),1);desktop++;
    const kind={banDo:'map',quai:'monster',thuoc:'medicine',vatPham:'item',huongDan:'guide'}[group.id],entry=wikiCatalog.entries.find(e=>e.key===kind+':'+item.id);
    if(entry){const text=await page.locator('.hd-noi').innerText();for(const fact of entry.facts)assert.ok(text.includes(`${fact.label}: ${formatFactValue(fact.value)}${fact.unit?' '+fact.unit:''}`),entry.key);}
  }
  report.desktop=desktop;report.cases.push('All 230 desktop selections and every verified fact match their own group');console.log('Verified all desktop lookup items');
  const search=page.locator('.hd-o-tim');await search.fill('hac diep hau');await page.locator('.hd-idx [data-muc]').filter({hasText:'Hắc Diệp Hầu'}).click();assert.equal(await page.locator('.hd-noi-ten').innerText(),'Hắc Diệp Hầu');await search.fill('');
  await clickRef('.hd-idx [data-muc]',lookupRef('banDo','37'));assert.equal(await page.locator('.hd-noi-ten').innerText(),'Biện Kinh');
  report.cases.push('Accent-insensitive search distinguishes monster37 from map37');
  await page.screenshot({path:'docs/portal-wiki/evidence/client-game-'+mode+'-1440.png'});
  // Use the actual in-game helper, not a reimplementation of its search callback.
  await page.locator('.hd-khung [data-n=Close]').click();await page.locator('.jx-ttbtn').click();const helper=page.locator('.jw[data-win=trothu]');await helper.waitFor({state:'visible'});
  await helper.locator('[data-n=Tab5]').click();await helper.locator('.tt-con').getByText('Tra cứu',{exact:true}).click();
  await helper.locator('.tt-tim input').fill('hac diep hau');await helper.locator('.tt-tckq [data-m]').filter({hasText:'Hắc Diệp Hầu'}).click();assert.equal(await page.locator('.hd-noi-ten').innerText(),'Hắc Diệp Hầu');
  report.cases.push('Actual helper quick-search opens the intended scoped monster');
  await page.setViewportSize({width:390,height:900});await page.locator('#hd-dt').waitFor({state:'visible'});
  // Reset the search through the visible mobile input after returning from detail.
  const back=page.locator('#hd-dt [data-dt=lui]');if(await back.count())await back.click();await page.locator('#hd-dt .hd-o-tim').fill('');
  let mobile=0;
  for(const group of catalog.nhom){
    await page.locator('#hd-dt [data-dt="n'+group.id+'"]').click();
    for(const item of group.muc){await clickRef('#hd-dt [data-muc]',lookupRef(group.id,item.id));assert.equal(await page.locator('#hd-dt .hd-noi-ten').innerText(),item.ten);await page.locator('#hd-dt [data-dt=lui]').click();mobile++;}
  }
  report.mobile=mobile;report.cases.push('All 230 mobile list/detail/back selections preserve the group');console.log('Verified all mobile lookup items');
  await page.locator('#hd-dt .hd-o-tim').fill('hac diep hau');await page.locator('#hd-dt [data-muc]').filter({hasText:'Hắc Diệp Hầu'}).click();assert.equal(await page.locator('#hd-dt .hd-noi-ten').innerText(),'Hắc Diệp Hầu');
  await page.screenshot({path:'docs/portal-wiki/evidence/client-game-'+mode+'-390.png'});
  await page.setViewportSize({width:1100,height:650});await page.locator('.hd-khung').waitFor({state:'visible'});assert.equal(await page.locator('.hd-noi-ten').innerText(),'Hắc Diệp Hầu');report.cases.push('Rotation preserves the selected scoped item');
  // A failed GET leaves a retry path through reopening the actual HUD panel.
  await page.reload({waitUntil:'domcontentloaded'});await page.locator('#s-select.on').waitFor({timeout:60000});await page.locator('#cs-go').click();await page.locator('.jx-hdbtn').waitFor({timeout:60000});
  await page.route('**/api/tra-cuu',r=>r.abort('failed'));await page.locator('.jx-hdbtn').click();await page.locator('.hd-khung [data-n=Tab1]').click();await page.locator('.hd-mo').filter({hasText:'Không tải được Tra cứu'}).waitFor();
  await page.unroute('**/api/tra-cuu');await page.locator('.hd-khung [data-n=Close]').click();await page.locator('.jx-hdbtn').click();await page.locator('.hd-idx [data-muc]').first().waitFor();report.cases.push('Failed lookup GET recovers after reopening without a gameplay write');
  const unexpected=report.httpFailures.filter(f=>!((f.path==='/assets/server.json'&&f.status===404)||(f.path==='/api/tai-truoc'&&f.status===501)));
  assert.deepEqual(report.pageErrors,[]);assert.deepEqual(unexpected,[]);
  report.allowedBaselineFailures=['Optional /assets/server.json absent in full pack','Existing unsupported /api/tai-truoc preloader'];
  report.complete=true;
}catch(error){report.complete=false;console.error('Game lookup check failed: '+error.message);process.exitCode=1;}
finally{try{await browser?.close();}catch{report.complete=false;process.exitCode=1;}report.finishedAt=new Date().toISOString();writeFileSync(file,JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify({complete:report.complete,cases:report.cases.length,desktop:report.desktop,mobile:report.mobile}));
