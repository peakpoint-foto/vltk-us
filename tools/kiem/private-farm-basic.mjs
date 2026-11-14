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
const h=taoHeroMoi(0,{name:'KiemThu',series:0,sex:'m'}).hero;h.lvl=40;h.start.eng=100;h.start.str=1000;h.skills={10:1};h.bag=[];h.equip={};h.viTri={z:145,x:100,y:100};h.srv={vt:{z:145,x:100,y:100,c:0,t:Date.now()},mau:{hp:360,mp:120,t:Date.now()}};await api('nv/0',{hero:h});
const uid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('mana_browser_test').first()).id,read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data),save=h=>db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run();
const entered=await (await api('private-farm',{o:0,viec:'vao'})).json();assert.equal((await api('private-farm',{o:0,viec:'lenh',packet:{stream:entered.pve.stream,seq:1,casts:[10]}})).status,200);assert.equal((await read()).srv.mau.mp,118);
const city=await read(),objects=JSON.parse(fs.readFileSync(new URL('../../assets/data/vat-ban-do.json',import.meta.url)));city.viTri={z:53,x:8278,y:5287};city.srv.vt={...city.viTri,c:0,t:Date.now()};city.revival={map:53,id:objects.maps[53][0].nativeRevPos};await save(city);
let output='',browser,page;const errors=[],snapshots=[];const server=spawn(process.execPath,['server-offline.mjs'],{cwd:root,env:{...process.env,PORT:'3039'},windowsHide:true,stdio:['ignore','pipe','pipe']});server.stdout.on('data',b=>output+=b);server.stderr.on('data',b=>output+=b);
try{
 for(let n=0;;n++){if(server.exitCode!==null)throw Error(output);try{if(!output.includes('OFFLINE SERVER'))throw Error('starting');const r=await fetch(base+'/game.html');if(r.ok)break;}catch{}if(n>=50)throw Error('Local static server did not start: '+output);await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch();const context=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'});page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/**',async route=>{try{const req=route.request(),headers={...req.headers(),Cookie:cookie},r=await worker.fetch(new Request(req.url(),{method:req.method(),headers,...(['GET','HEAD'].includes(req.method())?{}:{body:req.postData()||''})}),env),text=await r.text();try{const j=JSON.parse(text);if(j.nhipBo?.mana)snapshots.push(j.nhipBo.mana);}catch{}await route.fulfill({status:r.status,body:text,contentType:'application/json'});}catch(e){errors.push('route:'+e.message);await route.abort().catch(()=>{});}});
 await page.goto(base+'/game.html?test=1');await page.getByRole('button',{name:'Vào trò chơi',exact:true}).click();
 await page.waitForFunction(()=>window.VL?.world?.zone.id===53&&VL.npcd&&document.querySelector('#hud.on')&&!document.querySelector('.zl.on'),null,{timeout:45000});
 await page.waitForFunction(()=>Math.abs(VL.world.player.mp-118)<.01,null,{timeout:15000});assert.equal((await read()).srv.mau.mp,118);

 await page.evaluate(()=>VL.diBai(145));await page.waitForFunction(()=>VL.world.zone.id===145&&!document.querySelector('.zl.on'),null,{timeout:45000});
 for(let n=0;;n++){if((await read()).srv.vt.z===145)break;if(n>100)throw Error('map not synchronized');await new Promise(r=>setTimeout(r,100));}
 const entryResponse=await api('private-farm',{o:0,viec:'vao'});assert.equal(entryResponse.status,200);let entry=(await entryResponse.json()).pve;
 entry=await page.evaluate(async owner=>{const {PrivateFarmClient}=await import("/src/game/private-farm-client.js");const world=VL.world;window.__lostPrivate=false;window.__client=new PrivateFarmClient({world,owner,isCurrent:w=>VL.world===w,request:async body=>{const j=await VL.net.call("POST","private-farm",body);return j;}});return __client.start();},entry.owner);
 const spots=await page.evaluate(()=>Array.from({length:6},(_,i)=>{const w=VL.world,p=w.spotNear(w.player.x,w.player.y,130,280);if(!p)throw Error('no spot');return{i,x:p[0],y:p[1]};}));
 const spawned=await page.evaluate(spawn=>__client.submit({spawn}),spots);assert.equal(spawned.actors.length,6);
 const before=await page.evaluate(()=>VL.world.mobs.filter(m=>m.privateActor).map(m=>({id:m.privateActor,tpl:m.id,lvl:m.lvl,se:m.series,hp:m.hp,max:m.hpMax})));
 for(const a of spawned.actors){const m=before.find(m=>m.id===a.spawn.id);assert.deepEqual([m.tpl,m.lvl,m.se,m.hp,m.max],[a.spawn.tpl,a.spawn.lvl,a.spawn.se,a.hp,a.spawn.hpMax]);}
 await page.evaluate(()=>{const w=VL.world,m=w.mobs.find(m=>m.privateActor);window.__viewOldHp=m.hp;w.hit(w.player,m,{v:999999});if(m.hp!==__viewOldHp)throw Error('local hit changed authoritative HP');});
 await page.screenshot({path:fileURLToPath(new URL('../../docs/CHUAN-HOA/private-farm-basic-spawn.png',import.meta.url))});

 const victim=spawned.actors[0],expBefore=await page.evaluate(()=>VL.hero.exp||0);
 await page.evaluate(async()=>{const {attachPrivateBasic}=await import('/src/game/private-farm-basic.js');window.__basicErrors=[];window.__basic=attachPrivateBasic(__client,{onError:e=>__basicErrors.push(e.message)});VL.world.auto=false;});
 const point=await page.evaluate(id=>{const m=VL.world.mobs.find(m=>m.privateActor===id),cv=document.querySelector('#cv'),r=cv.getBoundingClientRect();return{x:r.left+(m.x-VL.cam.x)*VL.zoom*r.width/cv.width,y:r.top+(m.y-10-VL.cam.y)*VL.zoom*r.height/cv.height};},victim.spawn.id);
 await page.mouse.click(point.x,point.y);
 await page.waitForFunction(id=>VL.world.mobs.some(m=>m.privateActor===id&&!m.alive),victim.spawn.id,{timeout:20000});
 assert.deepEqual(await page.evaluate(()=>__basicErrors),[]);assert.equal(await page.evaluate(()=>VL.world.kills),0);assert.equal(await page.evaluate(()=>VL.hero.exp||0),expBefore,'local ordinary kill cannot fabricate EXP');
 const {PRIVATE_DEATH_PREFIX}=await import('../../backend/src/private-farm-combat.js');const room=[...rooms.values()][0],grants=[...room.state.storage.rows].filter(([k])=>k.startsWith(PRIVATE_DEATH_PREFIX));assert.equal(grants.length,1,'server records exactly one death grant');
 await page.screenshot({path:fileURLToPath(new URL('../../docs/CHUAN-HOA/private-farm-basic-death.png',import.meta.url))});
 assert.deepEqual(errors,[]);const result={scope:'Local real compact map145, isolated Worker/D1/DO; actual mouse click, run-to-target and ordinary animation impact through bridge; authoritative death, one durable grant, no local EXP/kill, no page/bridge errors',victim:victim.spawn,grants:grants.length,clientExpUnchanged:true,pageErrors:errors};fs.writeFileSync(new URL('../../docs/CHUAN-HOA/private-farm-basic-browser.json',import.meta.url),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}catch(e){console.log('MANABROWSER',JSON.stringify({errors,last:snapshots.at(-1),db:(await read()).srv,view:page?await page.evaluate(()=>({zone:window.VL?.world?.zone?.id,hp:window.VL?.world?.player?.hp,mp:window.VL?.world?.player?.mp,mpMax:window.VL?.world?.player?.mpMax,hero:window.VL?.hero?.srv?.privateMana})).catch(()=>null):null}));throw e;}finally{if(browser)await browser.close();server.kill();}
assert.ok(oldSave?fs.existsSync(saveFile)&&fs.readFileSync(saveFile).equals(oldSave):!fs.existsSync(saveFile),'static-server save must not be changed by the isolated API fixture');
