import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import {chromium} from '../../_round2_lab/node_modules/playwright/index.mjs';
import {makeDB} from '../../backend/test/d1shim.mjs';
import worker from '../../backend/src/index.js';
import {taoHeroMoi} from '../../backend/src/hero-moi.js';
const base=process.argv[2]||'http://localhost:3017';
if(!['localhost','127.0.0.1'].includes(new URL(base).hostname))throw Error('Local fixture only');
const db=makeDB(fileURLToPath(new URL('../../backend/schema.sql',import.meta.url)));
const env={DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};let cookie='';
async function api(path,body){const r=await worker.fetch(new Request('https://test/api/'+path,{method:'POST',headers:{'content-type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return r;}
await api('dang-ky',{ten:'npc_function_test',mk:'secret123'});
await api('nv/0',{hero:{...taoHeroMoi(0,{name:'KiemThu',series:3,sex:'m'}).hero,skills:{}}});
const uid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('npc_function_test').first()).id;
const hero=JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data);
hero.viTri={z:53,x:8278,y:5287};if(hero.srv)delete hero.srv.vt;
assert.equal((await fetch(base+'/api/nv/0',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({hero})})).status,200);
const browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const calls=[];
 await page.route('**/api/da-tau',async route=>{const b=route.request().postDataJSON(),r=await api('da-tau',b),text=await r.text();calls.push({body:b,status:r.status,reply:text.slice(0,200)});await route.fulfill({status:r.status,body:text,contentType:'application/json'});});
 await page.goto(base+'/game.html?test=1');await page.getByRole('button',{name:'Vào trò chơi',exact:true}).click();
 try{await page.waitForFunction(()=>window.VL?.world?.zone.id===53&&VL.npcd&&document.querySelector('#hud.on'),null,{timeout:45000});}catch(e){console.log('LOAD',await page.evaluate(()=>({world:window.VL?.world?.zone,hero:window.VL?.hero,body:document.body.innerText.slice(-1500)})),errors);throw e;}
 const audit=await page.evaluate(async()=>{
  const {filterFunctionalNpcs,npcFunction}=await import('/src/game/npc-functions.js'),P=VL.P;
  const ids=new Set([...Object.keys(P.mapNpcs.maps),...Object.keys(P.npcThem.maps)]),rows=[];
  for(const id of ids){const all=[...(P.mapNpcs.maps[id]?.talk||[]),...(P.npcThem.maps[id]||[])],kept=filterFunctionalNpcs(all,P.npcDlg,+id);rows.push({map:+id,visible:kept.length,hidden:all.filter(n=>!npcFunction(n,P.npcDlg,+id)).map(n=>n.name)});}
  return rows;
 });
 assert.equal(audit.length,14);
 for(const id of [53,37]){
  if(id!==53){await page.evaluate(id=>VL.diBai(id),id);await page.waitForFunction(id=>VL.world?.zone.id===id&&!document.querySelector('#s-load.on'),id,{timeout:45000});}
  await page.evaluate(async()=>{
   const {npcFunction}=await import('/src/game/npc-functions.js'),w=VL.world;
   if(!w.npcs.every(n=>npcFunction(n,VL.P.npcDlg,w.zone.id)))throw Error('Nonfunctional runtime NPC');
   const n=w.npcs.find(n=>/seasonnpc\.lua$/i.test(n.script||''));if(!n)throw Error('No Da Tau');
   w.player.x=n.x+30;w.player.y=n.y;w.player.path=null;w.player.goal=null;w.player.talkTo=null;
   if(w.npcAt(n.x,n.y-40)!==n)throw Error('Da Tau click overlaps another NPC');
   w.clickNpc(n); // Controlled arrival; real World update invokes the dialogue hook.
  });
  try{await page.locator('.jw-opt').filter({hasText:'Nhận: mang 1'}).first().waitFor({state:'visible',timeout:8000});}catch(e){console.log('MENU',calls,await page.evaluate(()=>({body:document.body.innerText.slice(-1200),dialog:VL.P.win.get('msgsel').visible})),errors);throw e;}
  await page.locator('.jw-opt').filter({hasText:'Nhận: mang 1'}).first().click();
  await page.locator('.jw-opt').filter({hasText:'Giao vật phẩm nhiệm vụ'}).waitFor({state:'visible'});
  const persisted=await (await api('da-tau',{o:0,viec:'ds'})).json();assert.equal(persisted.ds.filter(q=>q.trang_thai===1).length,1);
  await page.waitForFunction(()=>VL.hero.dtc?.buoc===1);
  await page.screenshot({path:`docs/CHUAN-HOA/da-tau-${id}.png`});
  if(id===53){
   await page.reload();
   await page.getByRole('button',{name:'Vào trò chơi',exact:true}).click();
   await page.waitForFunction(()=>window.VL?.npcd&&document.querySelector('#hud.on')&&VL.hero?.dtc?.buoc===1,null,{timeout:45000});
   assert.equal(await page.evaluate(()=>VL.P.win.get('msgsel').visible),false,'restore task quietly after reload');
   await page.evaluate(()=>{const w=VL.world,n=w.npcs.find(n=>/seasonnpc\.lua$/i.test(n.script||''));w.player.x=n.x+30;w.player.y=n.y;w.clickNpc(n);});
   await page.locator('.jw-opt').filter({hasText:'Giao vật phẩm nhiệm vụ'}).waitFor({state:'visible'});
  }
  await page.locator('.jw-opt').filter({hasText:'Bỏ nhiệm vụ đang nhận'}).click();
  await page.locator('.jw-opt').filter({hasText:'Xem nhiệm vụ có thể nhận'}).waitFor({state:'visible'});
  await page.locator('.jw-opt').filter({hasText:'Kết thúc đối thoại'}).click();
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync('docs/CHUAN-HOA/npc-function-audit.json',JSON.stringify({scope:'All source NPC map IDs; source placements retained, runtime visibility only',maps:audit},null,2));
 console.log('Full-game native Da Tau menus receive/persist/reload/cancel at Ba Lang+Bien Kinh; all14 NPC map ids audited; pageerrors0');
}finally{await browser.close();}
