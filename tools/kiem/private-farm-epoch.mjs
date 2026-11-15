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
const randomBefore=crypto.getRandomValues;
const root=fileURLToPath(new URL('../../',import.meta.url)),base='http://localhost:3039',saveFile=new URL('../../save.json',import.meta.url),oldSave=fs.existsSync(saveFile)?fs.readFileSync(saveFile):null;
const db=makeDB(fileURLToPath(new URL('../../backend/schema.sql',import.meta.url))),rooms=new Map(),env={DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',PRIVATE_FARM_V2:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};let cookie='';
env.PHONG={idFromName:n=>n,get:id=>({fetch:async request=>{
 if(!id.startsWith('private-farm-v2:'))return new Response(JSON.stringify({ai:[],tin:[],tinId:0,online:1}));
 if(!rooms.has(id)){const storage={rows:new Map(),async list({prefix}){return structuredClone(new Map([...this.rows].filter(([k])=>k.startsWith(prefix))));},async transaction(fn){const next=structuredClone(this.rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});this.rows=next;}};rooms.set(id,new Phong({id,storage},env));}return rooms.get(id).fetch(request);
}})};
async function api(path,body){const r=await worker.fetch(new Request('https://test/api/'+path,{method:'POST',headers:{'content-type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return r;}
await api('dang-ky',{ten:'mana_browser_test',mk:'secret123'});
const h=taoHeroMoi(0,{name:'KiemThu',series:0,sex:'m'}).hero;h.lvl=40;h.exp=JSON.parse(fs.readFileSync(new URL("../../backend/src/exp-table.json",import.meta.url)))[39]-1;h.start.eng=100;h.start.str=1000;h.skills={10:1};h.bag=[];h.equip={};h.viTri={z:145,x:100,y:100};h.srv={vt:{z:145,x:100,y:100,c:0,t:Date.now()},mau:{hp:360,mp:120,t:Date.now()}};await api('nv/0',{hero:h});
const uid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('mana_browser_test').first()).id,read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data),save=h=>db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run();
const entered=await (await api('private-farm',{o:0,viec:'vao'})).json();assert.equal((await api('private-farm',{o:0,viec:'lenh',packet:{stream:entered.pve.stream,seq:1,casts:[10]}})).status,200);assert.equal((await read()).srv.mau.mp,118);
const city=await read(),objects=JSON.parse(fs.readFileSync(new URL('../../assets/data/vat-ban-do.json',import.meta.url)));city.viTri={z:53,x:8278,y:5287};city.srv.vt={...city.viTri,c:0,t:Date.now()};city.revival={map:53,id:objects.maps[53][0].nativeRevPos};await save(city);
let releaseOld,heldSeq;const oldGate=new Promise(r=>releaseOld=r);let output='',browser,page;const errors=[],snapshots=[];const server=spawn(process.execPath,['server-offline.mjs'],{cwd:root,env:{...process.env,PORT:'3039'},windowsHide:true,stdio:['ignore','pipe','pipe']});server.stdout.on('data',b=>output+=b);server.stderr.on('data',b=>output+=b);
try{
 for(let n=0;;n++){if(server.exitCode!==null)throw Error(output);try{if(!output.includes('OFFLINE SERVER'))throw Error('starting');const r=await fetch(base+'/game.html');if(r.ok)break;}catch{}if(n>=50)throw Error('Local static server did not start: '+output);await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch();const context=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'});page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/**',async route=>{try{const req=route.request();let probe;try{probe=JSON.parse(req.postData());}catch{}if(probe?.orderProbe===1){heldSeq=probe.position.seq;await oldGate;}const headers={...req.headers(),Cookie:cookie},r=await worker.fetch(new Request(req.url(),{method:req.method(),headers,...(['GET','HEAD'].includes(req.method())?{}:{body:req.postData()||''})}),env),text=await r.text();if(r.status===409&&req.url().includes('/private-farm')){const h=await read();console.log('PRIVATE409',JSON.stringify({now:Date.now(),viTri:h.viTri,vt:h.srv.vt}));}try{const j=JSON.parse(text);if(j.nhipBo?.mana)snapshots.push(j.nhipBo.mana);}catch{}await route.fulfill({status:r.status,body:text,contentType:'application/json'});}catch(e){errors.push('route:'+e.message);await route.abort().catch(()=>{});}});
 await page.goto(base+'/game.html?test=1');await page.getByRole('button',{name:'Vào trò chơi',exact:true}).click();
 await page.waitForFunction(()=>window.VL?.world?.zone.id===53&&VL.npcd&&document.querySelector('#hud.on')&&!document.querySelector('.zl.on'),null,{timeout:45000});
 await page.waitForFunction(()=>Math.abs(VL.world.player.mp-118)<.01,null,{timeout:15000});assert.equal((await read()).srv.mau.mp,118);


 const openedPosition=await (await api('private-position',{o:0})).json();assert.ok(openedPosition.position);
 await page.evaluate(ticket=>{VL.net.usePrivatePosition(ticket,0);window.__oldPulseResult=null;VL.net.pulse(0,{zone:53,x:Math.round(VL.world.player.x),y:Math.round(VL.world.player.y)},{orderProbe:1}).then(()=>window.__oldPulseResult={ok:true},e=>window.__oldPulseResult={ok:false,code:e.ma});},openedPosition.position);
 for(let n=0;heldSeq==null;n++){if(n>50)throw Error('Old pulse not held');await new Promise(r=>setTimeout(r,100));}
 const staleHeroFromCity=await read();await page.evaluate(()=>VL.diBai(145));await page.waitForFunction(()=>VL.world.zone.id===145&&!document.querySelector('.zl.on'),null,{timeout:45000});
 await page.evaluate(()=>VL.net.pulse(0,{zone:145,x:Math.round(VL.world.player.x),y:Math.round(VL.world.player.y),c:0,hp:100,mp:100}));releaseOld();await page.waitForFunction(()=>window.__oldPulseResult!==null,null,{timeout:10000});assert.deepEqual(await page.evaluate(()=>window.__oldPulseResult),{ok:false,code:'private-position'});assert.equal((await read()).viTri.z,145,'held lower sequence must not move server back to city');
 for(let n=0;;n++){if((await read()).srv.vt.z===145)break;if(n>100)throw Error('map not synchronized');await new Promise(r=>setTimeout(r,100));}
 const put=await worker.fetch(new Request('https://test/api/nv/0',{method:'PUT',headers:{Cookie:cookie,'content-type':'application/json'},body:JSON.stringify({hero:staleHeroFromCity})}),env);assert.equal(put.status,200);assert.equal((await read()).viTri.z,145,'accepted pulse survives explicit delayed save from city');
 const entryResponse=await api('private-farm',{o:0,viec:'vao'});assert.equal(entryResponse.status,200);let entry=(await entryResponse.json()).pve;
 entry=await page.evaluate(async owner=>{const {PrivateFarmClient}=await import("/src/game/private-farm-client.js");const world=VL.world;window.__lostPrivate=false;window.__client=new PrivateFarmClient({world,owner,isCurrent:w=>VL.world===w,request:async body=>{const j=await VL.net.call("POST","private-farm",body);return j;}});return __client.start();},entry.owner);
 const spots=await page.evaluate(()=>Array.from({length:1},(_,i)=>{const w=VL.world;for(let tries=0;tries<100;tries++){const p=w.spotNear(w.player.x,w.player.y,90,150);if(p&&w.map.path(w.player.x,w.player.y,p[0],p[1],6000))return{i,x:p[0],y:p[1]};}throw Error("no reachable spot");}));
 let spawned=await page.evaluate(spawn=>__client.submit({spawn}),spots);assert.equal(spawned.actors.length,1);
 const before=await page.evaluate(()=>VL.world.mobs.filter(m=>m.privateActor).map(m=>({id:m.privateActor,tpl:m.id,lvl:m.lvl,se:m.series,hp:m.hp,max:m.hpMax})));
 for(const a of spawned.actors){const m=before.find(m=>m.id===a.spawn.id);assert.deepEqual([m.tpl,m.lvl,m.se,m.hp,m.max],[a.spawn.tpl,a.spawn.lvl,a.spawn.se,a.hp,a.spawn.hpMax]);}
 await page.evaluate(()=>{const w=VL.world,m=w.mobs.find(m=>m.privateActor);window.__viewOldHp=m.hp;w.hit(w.player,m,{v:999999});if(m.hp!==__viewOldHp)throw Error('local hit changed authoritative HP');});
 await page.screenshot({path:fileURLToPath(new URL('../../docs/CHUAN-HOA/private-farm-epoch-spawn.png',import.meta.url))});

 const paid=await page.evaluate(id=>__client.submit({casts:[10],hits:[{id,cast:0}]}),spawned.actors[0].spawn.id);const oldStream=paid.stream,oldCast=paid.casts[0].id,wounded=paid.actors[0].hp,returnSpot=await page.evaluate(()=>[VL.world.player.x,VL.world.player.y]);assert.ok(wounded>0&&wounded<spawned.actors[0].hp);assert.equal((await read()).srv.mau.mp,116);await page.evaluate(()=>__client.close());
 for(const z of [53,145]){await page.evaluate(({z,at})=>VL.diBai(z,at),{z,at:z===145?returnSpot:undefined});await page.waitForFunction(z=>VL.world.zone.id===z&&!document.querySelector('.zl.on'),z,{timeout:45000});await page.evaluate(()=>VL.net.pulse(0,{zone:VL.world.zone.id,x:Math.round(VL.world.player.x),y:Math.round(VL.world.player.y),c:0,hp:100,mp:100}));}
 for(const hit of [{id:spawned.actors[0].spawn.id,skill:0},{id:spawned.actors[0].spawn.id,cast:oldCast}]){const denied=await api('private-farm',{o:0,viec:'lenh',packet:{stream:oldStream,seq:3,hits:[hit]}});assert.equal(denied.status,409);assert.equal((await denied.json()).ma,'private-position');assert.equal((await read()).srv.mau.mp,116,'old epoch retry cannot charge again');}
 spawned=await page.evaluate(async owner=>{const {PrivateFarmClient}=await import('/src/game/private-farm-client.js'),world=VL.world;window.__client=new PrivateFarmClient({world,owner,isCurrent:w=>VL.world===w,request:b=>VL.net.call('POST','private-farm',b)});return __client.start();},entry.owner);
 assert.notEqual(spawned.stream,oldStream);assert.equal(spawned.casts.length,0);assert.equal(spawned.actors[0].spawn.id,paid.actors[0].spawn.id);assert.equal(spawned.actors[0].hp,wounded);assert.ok(spawned.position.epoch>paid.position.epoch);
 await page.evaluate(()=>new Promise(r=>setTimeout(r,1100)));
 await page.screenshot({path:fileURLToPath(new URL('../../docs/CHUAN-HOA/private-farm-epoch-return.png',import.meta.url))});
 const victim=spawned.actors[0];const {makeQcLoot,readQcLoot}=await import('../../backend/src/qc-loot.js');let seed;for(let n=0;n<100000;n++){if(readQcLoot(makeQcLoot({...victim.spawn,x:victim.x,y:victim.y},145,0,Math.imul(n,2654435761)>>>0)).items.length){seed=Math.imul(n,2654435761)>>>0;break;}}assert.notEqual(seed,undefined,'source table must produce an item for fixture');crypto.getRandomValues=array=>array instanceof Uint32Array&&array.length===1?(array[0]=seed,array):randomBefore.call(crypto,array);
 const expBefore=await page.evaluate(()=>VL.hero.exp||0);
 await page.evaluate(async()=>{const {attachPrivateBasic}=await import('/src/game/private-farm-basic.js');window.__basicErrors=[];window.__basic=attachPrivateBasic(__client,{onError:e=>__basicErrors.push(e.message)});VL.world.auto=false;});
 await page.evaluate(id=>{const m=VL.world.mobs.find(m=>m.privateActor===id);VL.world.clickMob(m);},victim.spawn.id);
 await page.waitForFunction(id=>VL.world.mobs.some(m=>m.privateActor===id&&!m.alive),victim.spawn.id,{timeout:20000});
 assert.deepEqual(await page.evaluate(()=>__basicErrors),[]);assert.equal(await page.evaluate(()=>VL.world.kills),0);assert.equal(await page.evaluate(()=>VL.hero.exp||0),expBefore,'local ordinary kill cannot fabricate EXP');
 const {PRIVATE_DEATH_PREFIX}=await import('../../backend/src/private-farm-combat.js');const room=[...rooms.values()][0],grants=[...room.state.storage.rows].filter(([k])=>k.startsWith(PRIVATE_DEATH_PREFIX));assert.equal(grants.length,1,'server records exactly one death grant');

 const retryAt=room.state.storage.rows.get('pve:v2:retry').at;await new Promise(r=>setTimeout(r,Math.max(0,retryAt-Date.now()+10)));await room.alarm();
 await page.waitForFunction(()=>VL.hero.lvl===41&&VL.world.drops.some(d=>String(d.g).startsWith('pve:')),null,{timeout:15000});
 const claimed=await read();assert.equal(claimed.lvl,41);const ground=claimed.dat.find(d=>d.g.startsWith('pve:'));assert.ok(ground);assert.ok(await db.prepare('SELECT claimed FROM room_rewards WHERE id=?').bind(grants[0][1].id).first().then(r=>r.claimed));
 await page.waitForFunction(()=>document.body.textContent.includes('Bãi riêng: nhận'),null,{timeout:5000});
 await page.screenshot({path:fileURLToPath(new URL('../../docs/CHUAN-HOA/private-farm-epoch-ground.png',import.meta.url))});
 await page.evaluate(id=>{const d=VL.world.drops.find(d=>d.g===id);if(!d)throw Error('ground absent');VL.world.clickDrop(d);},ground.g);
 await page.waitForFunction(k=>VL.hero.bag.some(i=>i.k===k),ground.k,{timeout:20000});
 assert.equal((await read()).dat.some(d=>d.g===ground.g),false);const bagCount=(await read()).bag.filter(i=>i.k===ground.k).reduce((n,i)=>n+(i.n||1),0),level=(await read()).lvl,exp=(await read()).exp;
 await room.alarm();await new Promise(r=>setTimeout(r,1300));assert.equal((await read()).exp,exp);assert.equal((await read()).lvl,level);assert.equal((await read()).bag.filter(i=>i.k===ground.k).reduce((n,i)=>n+(i.n||1),0),bagCount,'alarm/claim replay must not duplicate item');
 await page.keyboard.press('F4');await page.waitForFunction(()=>VL.P.win.get('items').visible&&[...VL.P.win.get('items').el.querySelectorAll('img')].every(i=>i.complete),null,{timeout:15000});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await page.screenshot({path:fileURLToPath(new URL('../../docs/CHUAN-HOA/private-farm-epoch-picked.png',import.meta.url))});

 assert.deepEqual(errors,[]);const result={scope:'Local bound epoch: paid hit then145 to53 to145, old ordinary/paid packets409 with no recharge, fresh entry same actor/woundedHP and no old casts; prior pulse/save order and reward flow also checked; private admission, ordinary animation kill, reward/pickup/replay, durable grant/alarm/publication, claim level40 to41 and source item ground, UI pickup, alarm replay no EXP/item duplicate; fixture selected source RNG seed only',victim:victim.spawn,grants:grants.length,level,exp,item:ground.k,seed,bagCount,staleSaveMap:(await read()).viTri.z,oldStream,oldCast,wounded,newEpoch:spawned.position.epoch,heldSeq,position:(await read()).srv.privatePosition,pageErrors:errors};fs.writeFileSync(new URL('../../docs/CHUAN-HOA/private-farm-epoch-browser.json',import.meta.url),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}catch(e){console.log('MANABROWSER',JSON.stringify({errors,last:snapshots.at(-1),db:(await read()).srv,view:page?await page.evaluate(()=>({zone:window.VL?.world?.zone?.id,hp:window.VL?.world?.player?.hp,mp:window.VL?.world?.player?.mp,mpMax:window.VL?.world?.player?.mpMax,hero:window.VL?.hero?.srv?.privateMana,player:window.VL?{act:VL.world.player.act,cast:VL.world.player.cast,target:VL.world.player.target?.privateActor,path:VL.world.player.path?.length,an:VL.world.player.an}:null,mobs:window.VL?.world?.mobs?.map(m=>({id:m.privateActor,hp:m.hp,x:m.x,y:m.y,alive:m.alive})),bridge:window.__basicErrors,ack:window.__client?.ack})).catch(()=>null):null}));throw e;}finally{releaseOld();crypto.getRandomValues=randomBefore;if(browser)await browser.close();server.kill();}
assert.ok(oldSave?fs.existsSync(saveFile)&&fs.readFileSync(saveFile).equals(oldSave):!fs.existsSync(saveFile),'static-server save must not be changed by the isolated API fixture');
