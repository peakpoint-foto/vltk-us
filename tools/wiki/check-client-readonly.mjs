// Real remote API/modules, using only an owned fixture and no gameplay writes.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const [environment,state='shared']=process.argv.slice(2);
if(!['staging','production'].includes(environment)||!['shared','legacy','restored'].includes(state))throw Error('Invalid client read target');
const origin=environment==='staging'?'https://vltk-web-portal-staging.khoa-vnd92.workers.dev':'https://vltk-web.khoa-vnd92.workers.dev',file=`docs/portal-wiki/evidence/client-${environment}-${state}.json`;
const report={complete:false,origin,state,cases:[],unexpectedWrites:[],startedAt:new Date().toISOString()};writeFileSync(file,JSON.stringify(report,null,2)+'\n');let browser,context;
try{
  const [{default:legacy},{wikiCatalog},{toLegacyCatalog},{lookupRef}]=await Promise.all([import('../../backend/src/tra-cuu.json'),import('../../backend/src/wiki/catalog.js'),import('../../backend/src/wiki/legacy.js'),import('../../src/game/lookup-ref.js')]);
  let identity;try{const c=JSON.parse(readFileSync('backups/portal-wiki/'+(environment==='staging'?'staging-qa.json':'content-actor-production.json'),'utf8'));identity={ten:environment==='staging'?c.admin:c.username,mk:c.password};if(typeof identity.ten!=='string'||typeof identity.mk!=='string')throw Error();}catch{throw Error('Owned private client identity unavailable');}
  const {chromium}=await import(pathToFileURL(resolve('_round2_lab/node_modules/playwright/index.mjs')).href);browser=await chromium.launch({headless:true});context=await browser.newContext({viewport:{width:1440,height:1000}});
  assert.equal((await context.request.get(origin+'/api/tra-cuu',{maxRedirects:0})).status(),401);
  let login;try{login=await context.request.post(origin+'/api/dang-nhap',{headers:{Origin:origin},data:identity,maxRedirects:0,timeout:30000});}catch{throw Error('Owned client login unavailable');}assert.equal(login.status(),200);
  const response=await context.request.get(origin+'/api/tra-cuu',{maxRedirects:0}),data=await response.json(),expected=state==='legacy'?legacy:toLegacyCatalog(wikiCatalog,legacy);assert.equal(response.status(),200);assert.equal(data.v,expected.v);assert.deepEqual(data.nhom,expected.nhom);assert.match(response.headers()['cache-control'],/private.*no-store/);
  const unchanged=await context.request.get(origin+'/api/tra-cuu',{headers:{'If-None-Match':response.headers().etag},maxRedirects:0});assert.equal(unchanged.status(),304);assert.equal(await unchanged.text(),'');assert.match(unchanged.headers()['cache-control'],/private.*no-store/);
  report.items=data.nhom.reduce((sum,g)=>sum+g.muc.length,0);report.dataVersion=data.v;report.cases.push('Guest401; exact authenticated catalog; private200/304 without a body');
  const page=await context.newPage();await page.route('**/api/**',route=>{const r=route.request();if(!['GET','HEAD'].includes(r.method())){report.unexpectedWrites.push({path:new URL(r.url()).pathname,method:r.method()});return route.abort('blockedbyclient');}return route.continue();});
  await page.goto(origin+'/play/',{waitUntil:'domcontentloaded'});await page.locator('#s-select.on').waitFor({timeout:60000});
  // No remote character is entered. Mount the actual game modules over the selector
  // solely to verify their read-only integration against the deployed endpoint.
  await page.evaluate(async()=>{
    const [{UiWins},{HuongDan},{Net}]=await Promise.all([import('/src/game/uiwin.js'),import('/src/game/huongdan.js'),import('/src/game/net.js')]);
    document.querySelector('#jxwin')?.remove();document.querySelectorAll('.screen').forEach(n=>n.classList.remove('on'));
    const W=await UiWins.load(),hd=new HuongDan(W,{P:{audio:{ui(){}}},net:Net,hero:()=>null,dangMo(){},chamDo(){},openTin(){}});window.lookupReadProbe=hd;hd.open(1);await hd.layTc();
  });
  await page.locator('.hd-idx [data-muc]').first().waitFor();
  const ref=lookupRef('quai','37');await page.locator('.hd-idx [data-muc='+JSON.stringify(ref)+']').click();assert.equal(await page.locator('.hd-noi-ten').innerText(),data.nhom.find(g=>g.id==='quai').muc.find(m=>m.id==='37').ten);
  const netReuse=await page.evaluate(async()=>{const {Net}=await import('/src/game/net.js');const before=Net._tc;return before===await Net.traCuu();});assert.equal(netReuse,true);report.cases.push('Deployed HuongDan/UiWins/Net resolve scoped monster37 and reuse a304');
  if(environment==='staging'){
    for(const [path,method] of [['/api/nhip','POST'],['/api/nv/0','POST'],['/api/ws','GET']])assert.equal((await context.request.fetch(origin+path,{method,headers:{Origin:origin},maxRedirects:0})).status(),503);
    report.cases.push('Staging gameplay writes and socket remain503');
  }
  assert.deepEqual(report.unexpectedWrites,[]);report.complete=true;
}catch{report.complete=false;console.error('Remote read-only client verification failed');process.exitCode=1;}
finally{
  if(context)try{const logout=await context.request.post(origin+'/api/dang-xuat',{headers:{Origin:origin},data:{},maxRedirects:0,timeout:30000});if(![200,401].includes(logout.status()))throw Error();report.logoutConfirmed=true;}catch{report.complete=false;report.logoutConfirmed=false;process.exitCode=1;}
  try{await browser?.close();}catch{report.complete=false;process.exitCode=1;}report.finishedAt=new Date().toISOString();writeFileSync(file,JSON.stringify(report,null,2)+'\n');
}
console.log(JSON.stringify({complete:report.complete,environment,state,items:report.items,cases:report.cases.length,logout:report.logoutConfirmed}));
