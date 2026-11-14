import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from '../../_round2_lab/node_modules/playwright/index.mjs';
import {makeDB} from '../../backend/test/d1shim.mjs';
import worker from '../../backend/src/index.js';
import {taoHeroMoi} from '../../backend/src/hero-moi.js';
import {QUAI_CHUNG as QC} from '../../backend/src/phong/quai-chung.js';
import {qcEvent} from '../../backend/src/phong/qc-storage.js';
import {flushRoomRewards} from '../../backend/src/room-rewards.js';
import {makeQcLoot,readQcLoot} from '../../backend/src/qc-loot.js';
const base=process.argv[2]||'http://localhost:3017';
if(!['localhost','127.0.0.1'].includes(new URL(base).hostname))throw Error('Local fixture only');
const db=makeDB(fileURLToPath(new URL('../../backend/schema.sql',import.meta.url)));
const ph={env:{DB:db},socks:new Set()};
const env={DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})},PHONG:{idFromName:n=>n,get:()=>({fetch:async()=>{await flushRoomRewards(ph);return new Response(JSON.stringify({ai:[],tin:[],tinId:0,online:1}));}})}};let cookie='';
async function api(path,body){const r=await worker.fetch(new Request('https://test/api/'+path,{method:'POST',headers:{'content-type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return r;}
await api('dang-ky',{ten:'qc_loot_browser',mk:'secret123'});
await api('nv/0',{hero:{...taoHeroMoi(0,{name:'KiemThu',series:3,sex:'m'}).hero,skills:{},lvl:40,bag:[],gold:100}});
const uid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('qc_loot_browser').first()).id;
const row=await db.prepare('SELECT id,data FROM characters WHERE user_id=? AND slot=0').bind(uid).first(),hero=JSON.parse(row.data);
const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE id=?').bind(row.id).first()).data);
hero.viTri={z:53,x:8278,y:5287};
await db.prepare('UPDATE characters SET data=? WHERE id=?').bind(JSON.stringify(hero),row.id).run();
assert.equal((await fetch(base+'/api/nv/0',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({hero})})).status,200);
const browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[],pulses=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/drink-stream',async route=>{const r=await api('drink-stream',route.request().postDataJSON());await route.fulfill({status:r.status,body:await r.text(),contentType:'application/json'});});
 await page.route('**/api/nhip',async route=>{const b=route.request().postDataJSON(),r=await api('nhip',b),text=await r.text();pulses.push({status:r.status,body:b,reply:JSON.parse(text)});await route.fulfill({status:r.status,body:text,contentType:'application/json'});});
 await page.goto(base+'/game.html?test=1');await page.getByRole('button',{name:'Vào trò chơi',exact:true}).click();
 await page.waitForFunction(()=>window.VL?.npcd&&document.querySelector('#hud.on'),null,{timeout:45000});
 await page.waitForFunction(()=>!document.querySelector('.zl.on:not(.out)'));
 await page.evaluate(()=>VL.diBai(145));
 await page.waitForFunction(()=>VL.world?.zone.id===145&&!document.querySelector('.zl.on:not(.out)'),null,{timeout:45000});
 const at=await page.evaluate(()=>{const w=VL.world;w.auto=false;w.mobs=[];w.player.path=null;w.player.target=null;return{x:w.player.x,y:w.player.y};});
 const saved=await read();saved.viTri={z:145,...at};saved.srv={...saved.srv,vt:{z:145,...at,t:Date.now()}};
 await db.prepare('UPDATE characters SET data=? WHERE id=?').bind(JSON.stringify(saved),row.id).run();
 const sock={uid,o:0,characterId:row.id,ten:'KiemThu',tk:'qc_loot_browser',zone:145,lvl:40,lootLuck:10,lootVersion:1,chiso:{dmg:[100,100]},ws:{send(){}}};ph.socks.add(sock);
 const q=QC.lay(ph,145),victim={u:1,tpl:3,lvl:32,se:1,hp:1,hpMax:100,...at,dmg:new Map()};q.mobs.set(1,victim);
 let seed;
 for(let i=0;i<20000;i++){const s=Math.imul(i,2654435761)>>>0;if(readQcLoot(makeQcLoot(victim,145,10,s)).items.some(it=>it.pcNative)){seed=s;break;}}
 assert.notEqual(seed,undefined);
 // Controlled roll only in this local test; production uses crypto entropy.
 const random=crypto.getRandomValues;crypto.getRandomValues=a=>{a[0]=seed;return a;};
 try{await qcEvent(ph,()=>QC.dam(ph,sock,145,{d:[[1,1]]}));}finally{crypto.getRandomValues=random;}
 assert.equal(q.mobs.has(1),false);assert.equal(ph.qcDrops.size,1);
 try{await page.waitForFunction(()=>VL.world.drops.some(d=>String(d.g).startsWith('qc:')),null,{timeout:12000});}catch(e){console.log('DEBUG',JSON.stringify({pulses:pulses.slice(-2),hero:await read(),outbox:ph.qcDrops.size,browser:await page.evaluate(()=>({me:VL.net.me,zone:VL.world.zone.id,drops:VL.world.drops.length}))}));throw e;}
 const ground=await read();assert.equal(ground.bag.length,0);assert.ok(ground.dat.some(it=>it.s===1));
 const gid=ground.dat.find(it=>it.s===1).g;
 await page.screenshot({path:'docs/CHUAN-HOA/qc-loot-ground.png'});
 const visible=await page.evaluate(g=>{const w=VL.world,d=w.drops.find(d=>d.g===g);w.player.x=d.x;w.player.y=d.y;w.clickDrop(d);return{g:d.g,name:d.name,lines:d.dong};},gid);
 try{await page.waitForFunction(()=>VL.hero.bag.some(it=>it.s===1),null,{timeout:12000});}catch(e){console.log('PICKUP DEBUG',JSON.stringify({pulses:pulses.slice(-3),hero:await read(),errors,browser:await page.evaluate(()=>({hero:VL.hero.bag,drops:VL.world.drops,player:{x:VL.world.player.x,y:VL.world.player.y,loot:VL.world.player.loot,hp:VL.world.player.hp}}))}));throw e;}
 assert.ok(visible.name&&visible.name!=='1');assert.equal(visible.lines,ground.dat.find(it=>it.g===gid).d.length);
 assert.ok((await read()).bag.some(it=>it.s===1));assert.equal(await db.prepare('SELECT id FROM ground_items WHERE id=?').bind(gid).first(),null);
 assert.ok(pulses.some(p=>p.status===200&&p.reply.dat?.some(it=>it.g===gid)));
 assert.ok(pulses.some(p=>p.body.nhat?.includes(gid)&&p.reply.nhat?.mat.includes(gid)));
 assert.deepEqual(errors,[]);
 const report={scope:'Local full game; controlled server combat/seed/arrival, real periodic pulse, World.drop and clickDrop update/pickup API',zone:145,victim:{tpl:3,level:32,series:1},visible,pulses:pulses.length,pickup:true,pageErrors:errors};
 fs.writeFileSync('docs/CHUAN-HOA/qc-loot-browser.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();}
