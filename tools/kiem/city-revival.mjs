import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from '../../_round2_lab/node_modules/playwright/index.mjs';
import {makeDB} from '../../backend/test/d1shim.mjs';
import worker from '../../backend/src/index.js';
import {taoHeroMoi} from '../../backend/src/hero-moi.js';
const base=process.argv[2]||'http://localhost:3017';if(!['localhost','127.0.0.1'].includes(new URL(base).hostname))throw Error('Local fixture only');
const db=makeDB(fileURLToPath(new URL('../../backend/schema.sql',import.meta.url))),env={DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};let cookie='';
async function api(path,body){const r=await worker.fetch(new Request('https://test/api/'+path,{method:'POST',headers:{'content-type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return r;}
await api('dang-ky',{ten:'city_revival_browser',mk:'secret123'});await api('nv/0',{hero:{...taoHeroMoi(0,{name:'KiemThu',series:3,sex:'m'}).hero,skills:{}}});
const uid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('city_revival_browser').first()).id;
const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data);
const save=h=>db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run();
const hero=await read();hero.viTri={z:53,x:8278,y:5287};
assert.equal((await fetch(base+'/api/nv/0',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({hero})})).status,200);
const browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[],results=[];let opens=0;
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/mo-kho',async route=>{const r=await api('mo-kho',route.request().postDataJSON());await route.fulfill({status:r.status,body:await r.text(),contentType:'application/json'});});
 await page.goto(base+'/game.html?test=1');await page.getByRole('button',{name:'Vào trò chơi',exact:true}).click();
 await page.waitForFunction(()=>window.VL?.npcd&&document.querySelector('#hud.on'),null,{timeout:45000});
 for(const id of [1,11,37,53,78,80,100,162,176]){
  await page.waitForFunction(()=>!document.querySelector('.zl.on:not(.out)'));
  await page.evaluate(id=>VL.diBai(id),id);
  await page.waitForFunction(id=>VL.world?.zone.id===id&&!document.querySelector('.zl.on:not(.out)'),id,{timeout:45000});
  const scripts=await page.evaluate(id=>VL.P.vatBanDo.maps[id].slice().sort((a,b)=>(a.nativeRevPos===0)-(b.nativeRevPos===0)).map(n=>({script:n.script,id:n.nativeRevPos})),id);
  for(const entry of scripts){
   const vt=await page.evaluate(script=>{
    const w=VL.world,n=w.npcs.find(n=>n.viec==='ruong'&&n.script===script);if(!n)throw Error('Missing storage actor on map'+w.zone.id+':'+script);
    const cell=w.map.nearestCell(n.x,n.y,6);if(cell<0)throw Error('No approach cell');
    [w.player.x,w.player.y]=w.map.center(cell);w.player.path=null;w.player.goal=null;w.player.target=null;w.auto=false;
    return {z:w.zone.id,x:w.player.x,y:w.player.y,t:Date.now()};
   },entry.script);
   // Isolate registration/UI from movement transport: give D1 the fixture's arrival.
   const h=await read();h.srv={...h.srv,vt};h.viTri={z:vt.z,x:vt.x,y:vt.y};await save(h);
   await page.evaluate(script=>VL.world.clickNpc(VL.world.npcs.find(n=>n.viec==='ruong'&&n.script===script)),entry.script);
   await page.waitForFunction(({map,id})=>VL.gw.storeOpen&&VL.hero.revival?.map===map&&VL.hero.revival?.id===id,{map:id,id:entry.id},{timeout:10000});
   assert.deepEqual((await read()).revival,{map:id,id:entry.id});opens++;
   await page.evaluate(()=>VL.gw.closeAll());
  }
  const selected=scripts.at(-1).id;
  await page.evaluate(()=>VL.diBai(140));
  await page.evaluate(auto=>{const w=VL.world,p=w.player,m=w.mobs.find(m=>m.alive&&!m.dummy);if(!m)throw Error('No attacker');w.auto=auto;w.hit(m,p,{v:p.hp});window.__oldRevivalWorld=w;},id===1);
  await page.waitForFunction(()=>VL.P.win.get('info2').visible,null,{timeout:7000});
  const button=await page.evaluate(()=>{const r=VL.P.win.get('info2').node('OK').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};});await page.mouse.click(button.x,button.y);
  await page.waitForFunction(id=>VL.world!==window.__oldRevivalWorld&&VL.world.zone.id===id&&VL.world.player.hp>0,id,{timeout:45000});
  const result=await page.evaluate(async()=>{const{selectRevivalPoints}=await import('/src/game/revival.js'),w=VL.world;w.auto=false;const point=selectRevivalPoints(w.zone,w.map,VL.P,VL.hero)[0];return{map:w.zone.id,revival:VL.hero.revival,hp:w.player.hp,expected:point,actual:[w.player.x,w.player.y],distance:Math.hypot(w.player.x-point[0],(w.player.y-point[1])*2)};});
  assert.deepEqual(result.revival,{map:id,id:selected});assert.ok(result.distance<70,JSON.stringify(result));results.push(result);
  if([1,37,176].includes(id))await page.screenshot({path:`docs/CHUAN-HOA/city-revival-${id}.png`});
  console.log('City saved revival',JSON.stringify(result));
 }
 assert.equal(opens,32);assert.deepEqual(errors,[]);
 fs.writeFileSync('docs/CHUAN-HOA/city-revival-browser.json',JSON.stringify({scope:'Local full game, server-held arrival fixture;32 real storage responses and nine death/nativeOK/revival journeys',opens,results,pageErrors:errors},null,2));
 console.log('32 cloud-authorized storage opens and9town death/revival flows, including nativeID0 and auto enabled, passed');
}finally{await browser.close();}
