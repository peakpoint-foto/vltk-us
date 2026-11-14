import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from '../../_round2_lab/node_modules/playwright/index.mjs';
import {taoHeroMoi} from '../../backend/src/hero-moi.js';
const base=process.argv[2]||'http://localhost:3017';
if(!['localhost','127.0.0.1'].includes(new URL(base).hostname))throw Error('Local fixture only');
const hero={...taoHeroMoi(0,{name:'KiemThu',series:3,sex:'m'}).hero,lvl:40,skills:{},viTri:{z:53,x:8278,y:5287}};
assert.equal((await fetch(base+'/api/nv/0',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({hero})})).status,200);
const browser=await chromium.launch(),results=[];
try{
 for(const mobile of [false,true]){
  const context=await browser.newContext(mobile?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{viewport:{width:1280,height:800}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/game.html?test=1'+(mobile?'&dt=1':'&dt=0'));await page.getByRole('button',{name:'Vào trò chơi',exact:true}).click();
  await page.waitForFunction(()=>window.VL?.npcd&&document.querySelector('#hud.on'),null,{timeout:45000});
  await page.waitForFunction(()=>!document.querySelector('.zl.on'));
  // Invoke the existing HUD button and native tab handlers after a fresh boot.
  await page.evaluate(()=>VL.P.hud.hdBtn.click());
  if(mobile){await page.locator('[data-dt="t5"]').click();}
  else{const at=await page.evaluate(()=>{const r=VL.P.win.get('huongdan').node('Tab5').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};});await page.mouse.click(at.x,at.y);}
  const selector=mobile?'.hd-dt-noi [data-mapden]':'.hd-trang [data-mapden]';
  try{await page.waitForFunction(selector=>document.querySelectorAll(selector).length===38,selector,{timeout:3000});}catch(e){console.log('DEBUG',mobile,await page.evaluate(()=>({body:document.body.innerText.slice(-2500),classes:document.body.className,guide:VL.P.win.get('huongdan').visible,maps:VL.P.maps.zones.filter(z=>['chính','phụ'].includes(z.kind)).map(z=>[z.id,z.lo,z.hi,z.m?.length,z.chiThuyen])})),errors);throw e;}
  const rows=await page.locator(selector).evaluateAll(nodes=>nodes.map(n=>({map:+n.dataset.mapden,text:n.innerText})));
  assert.equal(new Set(rows.map(r=>r.map)).size,38);assert.ok(rows.find(r=>r.map===140).text.includes('15–15'));assert.ok(rows.find(r=>r.map===205).text.includes('85–85'));
  await page.screenshot({path:`docs/CHUAN-HOA/training-guide-${mobile?'mobile':'desktop'}.png`});
  await page.locator(selector+'[data-mapden="140"]').click();
  await page.waitForFunction(()=>VL.world?.zone.id===140&&!document.querySelector('.zl.on'),null,{timeout:45000});
  assert.equal(await page.evaluate(()=>VL.world.zone.lo),15);assert.deepEqual(errors,[]);
  results.push({mobile,rows:rows.length,unique:new Set(rows.map(r=>r.map)).size,drugValley:rows.find(r=>r.map===140),map205:rows.find(r=>r.map===205),travel:140,pageErrors:errors});await context.close();
 }
 fs.writeFileSync('docs/CHUAN-HOA/training-guide-browser.json',JSON.stringify({scope:'Local full game fresh first-open desktop/mobile, real guide button/tab and travel handlers',results},null,2));console.log(JSON.stringify(results));
}finally{await browser.close();}
