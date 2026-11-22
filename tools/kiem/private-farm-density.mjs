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



 await page.evaluate(async()=>{const {PrivateFarmLifecycle}=await import('/src/game/private-farm-lifecycle.js');window.__lifeErrors=[];VL.world.auto=false;VL.net.privateFarmLifecycle=new PrivateFarmLifecycle({net:VL.net,eligible:w=>w.zone.id===145,isCurrent:w=>VL.world===w,onError:e=>__lifeErrors.push(e.message)});});
 await page.evaluate(()=>VL.diBai(145));await page.waitForFunction(()=>VL.world.zone.id===145&&!document.querySelector('.zl.on')&&VL.net.privateFarmLifecycle.client?.snapshot?.actors.length>0,null,{timeout:45000});
 const initial=await page.evaluate(()=>VL.net.privateFarmLifecycle.client.snapshot);let returnSpot=await page.evaluate(()=>[VL.world.player.x,VL.world.player.y]);
 assert.ok(initial.actors.length>0&&initial.actors.length<=initial.capacity);assert.ok(initial.position);
 const visible=await page.evaluate(()=>VL.world.mobs.filter(m=>m.privateActor).map(m=>({id:m.privateActor,tpl:m.id,lvl:m.lvl,se:m.series,hp:m.hp,max:m.hpMax})));
 for(const a of initial.actors){const m=visible.find(m=>m.id===a.spawn.id);assert.deepEqual([m.tpl,m.lvl,m.se,m.hp,m.max],[a.spawn.tpl,a.spawn.lvl,a.spawn.se,a.hp,a.spawn.hpMax]);}
 await page.screenshot({path:fileURLToPath(new URL('../../docs/CHUAN-HOA/private-farm-density-pool.png',import.meta.url))});
 // One supported ordinary intent wounds a source actor; travel must retain it.
 const target=initial.actors.find(a=>!a.spawn.ta&&!a.spawn.boss);assert.ok(target);await new Promise(r=>setTimeout(r,1100));
 const woundedReply=await page.evaluate(id=>VL.net.privateFarmLifecycle.client.submit({hits:[{id,skill:0}]}),target.spawn.id),wounded=woundedReply.actors.find(a=>a.spawn.id===target.spawn.id)?.hp;
 assert.ok(wounded>0&&wounded<target.hp,'ordinary source hit leaves a wounded actor');
 const densityBefore=await page.evaluate(()=>VL.net.privateFarmLifecycle.client.snapshot);
 await page.screenshot({path:fileURLToPath(new URL('../../docs/CHUAN-HOA/private-farm-density-before.png',import.meta.url))});
 const movement=await page.evaluate(id=>{const w=VL.world,a=VL.net.privateFarmLifecycle.client.snapshot.actors.find(a=>a.spawn.id===id),spots=[];
  for(let x=24;x<w.map.w;x+=32)for(let y=24;y<w.map.h;y+=32){const d=Math.hypot(x-a.x,(y-a.y)*2);if(d>=1450&&d<=1600&&w.map.walkable(x,y))spots.push({x,y,d});}
  spots.sort((a,b)=>Math.abs(a.d-1500)-Math.abs(b.d-1500));
  for(const at of spots){const path=w.map.path(w.player.x,w.player.y,at.x,at.y);if(!path?.length)continue;const from=[w.player.x,w.player.y];w.clickGround(at.x,at.y);if(!w.player.path?.length)throw Error('walk did not start');return{from,to:[at.x,at.y],distanceFromVictim:at.d,pathSteps:path.length,mode:'World.clickGround, actual movement without teleport'};}throw Error('no reachable far point for real density movement');
 },target.spawn.id);console.log('DENSITY-WALK',JSON.stringify(movement));
 await page.waitForFunction(old=>{const w=VL.world,a=VL.net.privateFarmLifecycle.client.snapshot.actors.find(a=>a.spawn.id===old.spawn.id);return !w.player.goal&&!w.player.path?.length&&a&&(a.x!==old.x||a.y!==old.y)&&Math.hypot(a.x-w.player.x,(a.y-w.player.y)*2)<=900;},target,{timeout:90000});
 const densityAfter=await page.evaluate(()=>VL.net.privateFarmLifecycle.client.snapshot),densityMoved=[];
 for(const before of densityBefore.actors){const after=densityAfter.actors.find(a=>a.spawn.id===before.spawn.id);assert.ok(after);assert.deepEqual(after.spawn,before.spawn);assert.equal(after.hp,before.hp);if(before.spawn.ta||before.spawn.boss){assert.equal(after.x,before.x);assert.equal(after.y,before.y);}if(before.x!==after.x||before.y!==after.y)densityMoved.push(before.spawn.id);}
 assert.ok(densityMoved.includes(target.spawn.id));returnSpot=await page.evaluate(()=>[VL.world.player.x,VL.world.player.y]);
 await page.screenshot({path:fileURLToPath(new URL('../../docs/CHUAN-HOA/private-farm-density-moved.png',import.meta.url))});
 const cursor=await page.evaluate(()=>VL.net._privatePosition.stream);
 await page.evaluate(()=>{window.__oldWorld=VL.world;return VL.diBai(53);});await page.waitForFunction(()=>VL.world.zone.id===53&&!document.querySelector('.zl.on'),null,{timeout:45000});
 assert.equal(await page.evaluate(()=>VL.net.privateFarmLifecycle.client),null);assert.equal(await page.evaluate(()=>__oldWorld.onPrivateAttack===undefined),true);assert.ok(await page.evaluate(()=>VL.world.npcs.length>0));
 await page.screenshot({path:fileURLToPath(new URL('../../docs/CHUAN-HOA/private-farm-density-city.png',import.meta.url))});
 await page.evaluate(at=>VL.diBai(145,at),returnSpot);await page.waitForFunction(()=>VL.world.zone.id===145&&!document.querySelector('.zl.on')&&VL.net.privateFarmLifecycle.client?.snapshot?.actors.length>0,null,{timeout:45000});
 const spawned=await page.evaluate(()=>VL.net.privateFarmLifecycle.client.snapshot),victim=spawned.actors.find(a=>a.spawn.id===target.spawn.id);assert.ok(victim);assert.equal(victim.hp,wounded);assert.notEqual(spawned.stream,initial.stream);assert.equal(await page.evaluate(()=>VL.net._privatePosition.stream),cursor);
 await page.screenshot({path:fileURLToPath(new URL('../../docs/CHUAN-HOA/private-farm-density-return.png',import.meta.url))});
 const {makeQcLoot,readQcLoot}=await import('../../backend/src/qc-loot.js');let seed;for(let n=0;n<100000;n++){if(readQcLoot(makeQcLoot({...victim.spawn,x:victim.x,y:victim.y},145,0,Math.imul(n,2654435761)>>>0)).items.length){seed=Math.imul(n,2654435761)>>>0;break;}}assert.notEqual(seed,undefined,'source table must produce an item for fixture');crypto.getRandomValues=array=>array instanceof Uint32Array&&array.length===1?(array[0]=seed,array):randomBefore.call(crypto,array);
 const expBefore=await page.evaluate(()=>VL.hero.exp||0);
 await page.evaluate(()=>{VL.world.auto=false;});
 await page.evaluate(id=>{const m=VL.world.mobs.find(m=>m.privateActor===id);VL.world.clickMob(m);},victim.spawn.id);
 await page.waitForFunction(id=>VL.world.mobs.some(m=>m.privateActor===id&&!m.alive),victim.spawn.id,{timeout:20000});
 const replacement=await page.waitForFunction(id=>VL.net.privateFarmLifecycle.client.snapshot.actors.find(a=>a.i===id.i&&a.spawn.generation>id.generation),{i:victim.i,generation:victim.spawn.generation},{timeout:15000}).then(h=>h.jsonValue());assert.notEqual(replacement.spawn.id,victim.spawn.id);
 assert.deepEqual(await page.evaluate(()=>__lifeErrors),[]);assert.equal(await page.evaluate(()=>VL.world.kills),0);assert.equal(await page.evaluate(()=>VL.hero.exp||0),expBefore,'local ordinary kill cannot fabricate EXP');
 const {PRIVATE_DEATH_PREFIX}=await import('../../backend/src/private-farm-combat.js');const room=[...rooms.values()][0],grants=[...room.state.storage.rows].filter(([k])=>k.startsWith(PRIVATE_DEATH_PREFIX));assert.equal(grants.length,1,'server records exactly one death grant');

 const retryAt=room.state.storage.rows.get('pve:v2:retry').at;await new Promise(r=>setTimeout(r,Math.max(0,retryAt-Date.now()+10)));await room.alarm();
 await page.waitForFunction(()=>VL.hero.lvl===41&&VL.world.drops.some(d=>String(d.g).startsWith('pve:')),null,{timeout:15000});
 const claimed=await read();assert.equal(claimed.lvl,41);const ground=claimed.dat.find(d=>d.g.startsWith('pve:'));assert.ok(ground);assert.ok(await db.prepare('SELECT claimed FROM room_rewards WHERE id=?').bind(grants[0][1].id).first().then(r=>r.claimed));
 await page.waitForFunction(()=>document.body.textContent.includes('Bãi riêng: nhận'),null,{timeout:5000});
 await page.screenshot({path:fileURLToPath(new URL('../../docs/CHUAN-HOA/private-farm-density-ground.png',import.meta.url))});
 await page.evaluate(id=>{const d=VL.world.drops.find(d=>d.g===id);if(!d)throw Error('ground absent');VL.world.clickDrop(d);},ground.g);
 await page.waitForFunction(k=>VL.hero.bag.some(i=>i.k===k),ground.k,{timeout:20000});
 assert.equal((await read()).dat.some(d=>d.g===ground.g),false);const bagCount=(await read()).bag.filter(i=>i.k===ground.k).reduce((n,i)=>n+(i.n||1),0),level=(await read()).lvl,exp=(await read()).exp;
 await room.alarm();await new Promise(r=>setTimeout(r,1300));assert.equal((await read()).exp,exp);assert.equal((await read()).lvl,level);assert.equal((await read()).bag.filter(i=>i.k===ground.k).reduce((n,i)=>n+(i.n||1),0),bagCount,'alarm/claim replay must not duplicate item');
 await page.keyboard.press('F4');await page.waitForFunction(()=>VL.P.win.get('items').visible&&[...VL.P.win.get('items').el.querySelectorAll('img')].every(i=>i.complete),null,{timeout:15000});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await page.screenshot({path:fileURLToPath(new URL('../../docs/CHUAN-HOA/private-farm-density-picked.png',import.meta.url))});


 assert.deepEqual(errors,[]);assert.deepEqual(await page.evaluate(()=>__lifeErrors),[]);
 const result={movement,densityMoved,eliteKept:densityBefore.actors.filter(a=>a.spawn.ta||a.spawn.boss).length,scope:'LOCAL only: actual clickGround walking within145 relocates idle normal while retaining source identity and woundedHP;  explicit main lifecycle install, city53 to private145 to city53 to145; controller alone issues position, adopts server pool, retains wounded source UUID/HP and cursor, attaches ordinary impact bridge, refills dead slot via server generation, durable death/reward/source-item/pickup/replay',pool:initial.actors.length,capacity:initial.capacity,oldStream:initial.stream,newStream:spawned.stream,cursor,wounded,victim:victim.spawn,replacement:replacement.spawn,grants:grants.length,level,item:ground.k,seed,bagCount,pageErrors:errors,lifecycleErrors:await page.evaluate(()=>__lifeErrors)};
 fs.writeFileSync(new URL('../../docs/CHUAN-HOA/private-farm-density-browser.json',import.meta.url),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}catch(e){console.log('MANABROWSER',JSON.stringify({errors,last:snapshots.at(-1),db:(await read()).srv,view:page?await page.evaluate(()=>({zone:window.VL?.world?.zone?.id,hp:window.VL?.world?.player?.hp,mp:window.VL?.world?.player?.mp,mpMax:window.VL?.world?.player?.mpMax,hero:window.VL?.hero?.srv?.privateMana,player:window.VL?{act:VL.world.player.act,cast:VL.world.player.cast,target:VL.world.player.target?.privateActor,path:VL.world.player.path?.length,an:VL.world.player.an}:null,mobs:window.VL?.world?.mobs?.map(m=>({id:m.privateActor,hp:m.hp,x:m.x,y:m.y,alive:m.alive})),bridge:window.__basicErrors,ack:window.__client?.ack})).catch(()=>null):null}));throw e;}finally{releaseOld();crypto.getRandomValues=randomBefore;if(browser)await browser.close();server.kill();}
assert.ok(oldSave?fs.existsSync(saveFile)&&fs.readFileSync(saveFile).equals(oldSave):!fs.existsSync(saveFile),'static-server save must not be changed by the isolated API fixture');
