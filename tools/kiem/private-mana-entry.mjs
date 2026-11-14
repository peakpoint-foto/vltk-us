// Local full game with all API traffic routed to an isolated in-memory Worker.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {chromium} from '../../_round2_lab/node_modules/playwright/index.mjs';
import {makeDB} from '../../backend/test/d1shim.mjs';
import worker from '../../backend/src/index.js';
import {Phong} from '../../backend/src/phong/index.js';
import {taoHeroMoi} from '../../backend/src/hero-moi.js';
const root=fileURLToPath(new URL('../../',import.meta.url)),base='http://localhost:3039',saveFile=new URL('../../save.json',import.meta.url),oldSave=fs.existsSync(saveFile)?fs.readFileSync(saveFile):null;
const db=makeDB(fileURLToPath(new URL('../../backend/schema.sql',import.meta.url))),rooms=new Map(),env={DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',PRIVATE_FARM_V2:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};let cookie='';
env.PHONG={idFromName:n=>n,get:id=>({fetch:async request=>{
 if(!id.startsWith('private-farm-v2:'))return new Response(JSON.stringify({ai:[],tin:[],tinId:0,online:1}));
 if(!rooms.has(id)){const storage={rows:new Map(),async list({prefix}){return structuredClone(new Map([...this.rows].filter(([k])=>k.startsWith(prefix))));},async transaction(fn){const next=structuredClone(this.rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});this.rows=next;}};rooms.set(id,new Phong({id,storage},env));}return rooms.get(id).fetch(request);
}})};
async function api(path,body){const r=await worker.fetch(new Request('https://test/api/'+path,{method:'POST',headers:{'content-type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return r;}
await api('dang-ky',{ten:'mana_browser_test',mk:'secret123'});
const h=taoHeroMoi(0,{name:'KiemThu',series:0,sex:'m'}).hero;h.lvl=40;h.start.eng=100;h.skills={10:1};h.bag=[];h.equip={};h.viTri={z:145,x:100,y:100};h.srv={vt:{z:145,x:100,y:100,c:0,t:Date.now()},mau:{hp:360,mp:120,t:Date.now()}};await api('nv/0',{hero:h});
const uid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('mana_browser_test').first()).id,read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data),save=h=>db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run();
const entered=await (await api('private-farm',{o:0,viec:'vao'})).json();assert.equal((await api('private-farm',{o:0,viec:'lenh',packet:{stream:entered.pve.stream,seq:1,casts:[10]}})).status,200);assert.equal((await read()).srv.mau.mp,118);
const city=await read(),objects=JSON.parse(fs.readFileSync(new URL('../../assets/data/vat-ban-do.json',import.meta.url)));city.viTri={z:53,x:8278,y:5287};city.srv.vt={...city.viTri,c:0,t:Date.now()};city.revival={map:53,id:objects.maps[53][0].nativeRevPos};await save(city);
let releasePulse;const pulseGate=new Promise(resolve=>releasePulse=resolve);let holdPulse=true;let output='',browser,page;const errors=[],snapshots=[];const server=spawn(process.execPath,['server-offline.mjs'],{cwd:root,env:{...process.env,PORT:'3039'},windowsHide:true,stdio:['ignore','pipe','pipe']});server.stdout.on('data',b=>output+=b);server.stderr.on('data',b=>output+=b);
try{
 for(let n=0;;n++){if(server.exitCode!==null)throw Error(output);try{if(!output.includes('OFFLINE SERVER'))throw Error('starting');const r=await fetch(base+'/game.html');if(r.ok)break;}catch{}if(n>=50)throw Error('Local static server did not start: '+output);await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch();const context=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'});page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/**',async route=>{try{const req=route.request();if(holdPulse&&new URL(req.url()).pathname==='/api/nhip')await pulseGate;const headers={...req.headers(),Cookie:cookie},r=await worker.fetch(new Request(req.url(),{method:req.method(),headers,...(['GET','HEAD'].includes(req.method())?{}:{body:req.postData()||''})}),env),text=await r.text();try{const j=JSON.parse(text);if(j.nhipBo?.mana)snapshots.push(j.nhipBo.mana);}catch{}await route.fulfill({status:r.status,body:text,contentType:'application/json'});}catch(e){errors.push('route:'+e.message);await route.abort().catch(()=>{});}});
 await page.goto(base+'/game.html?test=1');await page.getByRole('button',{name:'Vào trò chơi',exact:true}).click();
 await page.waitForFunction(()=>window.VL?.world?.zone.id===53&&VL.npcd&&document.querySelector('#hud.on')&&!document.querySelector('.zl.on'),null,{timeout:45000});
 assert.equal(snapshots.length,0,'first frame must be correct before pulse replies');
 assert.equal(await page.evaluate(()=>VL.world.player.mp),118,'entry uses saved paid MP immediately');
 await page.screenshot({path:fileURLToPath(new URL('../../docs/CHUAN-HOA/private-mana-entry-initial.png',import.meta.url))});
 await page.evaluate(async()=>{VL.world.player.mp=110.25;await VL.diBai(53);});
 assert.equal(await page.evaluate(()=>VL.world.player.mp),110.25,'map transition carries fractional unacknowledged prediction');
 await page.evaluate(async()=>{VL.world.player.mp=0;await VL.diBai(53);});
 assert.equal(await page.evaluate(()=>VL.world.player.mp),0,'zero survives a real map reconstruction');
 assert.equal(snapshots.length,0,'entry and transitions proven with pulse responses held');
 await page.waitForFunction(()=>!document.querySelector('.zl.on'),null,{timeout:15000});
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await page.screenshot({path:fileURLToPath(new URL('../../docs/CHUAN-HOA/private-mana-entry-zero.png',import.meta.url))});
 holdPulse=false;releasePulse();
 await page.waitForFunction(()=>Math.abs(VL.world.player.mp-118)<.01,null,{timeout:15000});assert.equal((await read()).srv.mau.mp,118);
 for(const value of [140,0]){await page.evaluate(value=>VL.world.player.mp=value,value);await page.waitForFunction(()=>Math.abs(VL.world.player.mp-118)<.01,null,{timeout:12000});assert.equal((await read()).srv.mau.mp,118);}
 const stale=await page.evaluate(async snapshot=>{const{applyManaSnapshot}=await import('/src/game/resource-sync.js');return{accepted:applyManaSnapshot(VL.hero,VL.world,snapshot.cid,{...snapshot,rev:1,mp:140}),mp:VL.world.player.mp};},snapshots.at(-1));assert.equal(stale.accepted,false);assert.equal(stale.mp,118);
 await page.screenshot({path:fileURLToPath(new URL('../../docs/CHUAN-HOA/private-mana-entry-reconciled.png',import.meta.url))});
 const dead=await read();dead.srv.mau.hp=0;dead.srv.mau.mp=50;dead.srv.chet={luc:Date.now()};await save(dead);
 await page.evaluate(()=>{const w=VL.world,m=w.mobs.find(m=>m.alive&&!m.dummy);if(!m)throw Error('No wildlife for controlled death');w.auto=false;w.hit(m,w.player,{v:w.player.hp});window.__manaDeadWorld=w;});
 await page.waitForFunction(()=>VL.P.win.get('info2').visible,null,{timeout:8000});
 const button=await page.evaluate(()=>{const r=VL.P.win.get('info2').node('OK').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};});await page.mouse.click(button.x,button.y);
 await page.waitForFunction(()=>VL.world!==window.__manaDeadWorld&&VL.world.zone.id===53&&VL.world.player.hp>0&&!document.querySelector('.zl.on'),null,{timeout:45000});
 await page.waitForFunction(()=>VL.world.player.mp===140,null,{timeout:12000});assert.equal((await read()).srv.mau.mp,140);assert.equal((await read()).srv.chet,undefined);assert.deepEqual(errors,[]);
 await page.screenshot({path:fileURLToPath(new URL('../../docs/CHUAN-HOA/private-mana-entry-revive.png',import.meta.url))});
 const result={scope:'Local full game, isolated Worker/D1; pulse responses held: first entry118, real map reconstruction110.25 then0; released pulse118; high/low echo and stale revision, native death/revival140',snapshots:snapshots.length,pageErrors:errors,final:await page.evaluate(()=>({zone:VL.world.zone.id,hp:VL.world.player.hp,mp:VL.world.player.mp,mpMax:VL.world.player.mpMax}))};
 fs.writeFileSync(new URL('../../docs/CHUAN-HOA/private-mana-entry-browser.json',import.meta.url),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}catch(e){console.log('MANABROWSER',JSON.stringify({errors,last:snapshots.at(-1),db:(await read()).srv,view:page?await page.evaluate(()=>({zone:window.VL?.world?.zone?.id,hp:window.VL?.world?.player?.hp,mp:window.VL?.world?.player?.mp,mpMax:window.VL?.world?.player?.mpMax,hero:window.VL?.hero?.srv?.privateMana})).catch(()=>null):null}));throw e;}finally{releasePulse();if(browser)await browser.close();server.kill();}
assert.ok(oldSave?fs.existsSync(saveFile)&&fs.readFileSync(saveFile).equals(oldSave):!fs.existsSync(saveFile),'static-server save must not be changed by the isolated API fixture');
