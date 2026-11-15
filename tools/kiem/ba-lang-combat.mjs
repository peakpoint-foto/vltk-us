import assert from 'node:assert/strict';
import {chromium} from '../../_round2_lab/node_modules/playwright/index.mjs';
const base=process.argv[2]||'http://localhost:3017';
if(!['localhost','127.0.0.1'].includes(new URL(base).hostname))throw Error('This fixture must use a local offline test server');
const hero={v:1,slot:0,name:'KiemThu',server:0,sex:'m',fac:null,facKey:null,series:3,lvl:1,exp:0,gold:0,start:{str:30,dex:20,vit:30,eng:20,life:213,mana:41,stamina:100,sex:0,series:3},attr:{str:0,dex:0,vit:0,eng:0},skills:{},looks:{},viTri:{z:53,x:8278,y:5287}};
const seeded=await fetch(base+'/api/nv/0',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({hero})});assert.equal(seeded.status,200);
const browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/game.html?test=1');
 await page.getByRole('button',{name:'Vào trò chơi',exact:true}).click();
 await page.waitForFunction(()=>window.VL?.world&&window.VL.world.zone.id===53&&!document.querySelector('#s-load.on'),{timeout:45000});
 const town=await page.evaluate(()=>({zone:VL.world.zone.id,normal:VL.world.mobs.filter(m=>!m.dummy).length,dummies:VL.world.mobs.filter(m=>m.dummy).length,hp:VL.world.player.hp,hpMax:VL.world.player.hpMax,roster:VL.world.zone.m,finite:VL.world.mobs.every(m=>Number.isFinite(m.hp)&&Number.isFinite(m.hpMax)&&m.dmg.every(Number.isFinite))}));
 assert.ok(town.normal>0);assert.equal(town.dummies,5);assert.deepEqual(town.roster,[31,42,43]);assert.ok(town.finite);assert.ok(town.hp>0&&Number.isFinite(town.hpMax));
 const deer=await page.evaluate(()=>{const w=VL.world,p=w.player,m=w.mobs.find(m=>m.id===42)||w.spawnMob(false,0,{id:42,at:[p.x+60,p.y]});let hits=0;while(m.alive&&hits++<2000)w.hit(p,m,{v:8});return {id:m.id,level:m.lvl,dead:!m.alive,hp:m.hp,hits,playerFinite:Number.isFinite(p.hp)};});
 assert.equal(deer.id,42);assert.ok(deer.level>=1&&deer.level<=5);assert.ok(deer.dead);assert.equal(deer.hp,0);assert.ok(deer.playerFinite);
 await page.screenshot({path:'docs/CHUAN-HOA/ba-lang-combat-town.png'});
 await page.evaluate(()=>VL.diBai(140));
 await page.waitForFunction(()=>VL.world?.zone.id===140&&!document.querySelector('#s-load.on'),{timeout:45000});
 const combat=await page.evaluate(()=>{
  const w=VL.world,p=w.player,m=w.mobs.find(m=>!m.dummy&&m.alive);w.dev.noSpawn=true;w.auto=false;
  const finite=w.mobs.every(m=>Number.isFinite(m.hp)&&Number.isFinite(m.hpMax)&&m.dmg.every(Number.isFinite));
  let hits=0;while(m.alive&&hits++<2000)w.hit(p,m,{v:8});
  const attacker=w.mobs.find(q=>q!==m&&q.alive)||m;w.hit(attacker,p,{v:p.hp});
  window.__combatPreviousWorld=w;
  return {finite,dead:!m.alive,mobHP:m.hp,playerHP:p.hp,act:p.act,hits};
 });
 assert.ok(combat.finite);assert.ok(combat.dead);assert.equal(combat.mobHP,0);assert.equal(combat.playerHP,0);assert.equal(combat.act,'die');
 await page.waitForFunction(()=>VL.world.P.win.get('info2').visible,{timeout:7000});
 const dialog=await page.evaluate(()=>{const w=VL.world.P.win.get('info2'),node=w.node('OK'),r=node.getBoundingClientRect();return {text:w.node('Info').textContent,button:node.textContent,x:r.x+r.width/2,y:r.y+r.height/2};});
 assert.match(dialog.text,/trọng thương/i);await page.screenshot({path:'docs/CHUAN-HOA/ba-lang-combat-death.png'});
 await page.mouse.click(dialog.x,dialog.y);
 await page.waitForFunction(()=>VL.world!==window.__combatPreviousWorld&&['thành','thôn'].includes(VL.world.zone.kind)&&VL.world.player.hp>0&&!document.querySelector('#s-load.on'),{timeout:45000});
 const revived=await page.evaluate(()=>({zone:VL.world.zone.id,hp:VL.world.player.hp,finite:Number.isFinite(VL.world.player.hp)&&VL.world.mobs.every(m=>Number.isFinite(m.hp)),normal:VL.world.mobs.filter(m=>!m.dummy).length}));
 assert.ok(revived.finite);assert.ok(revived.normal>0);assert.deepEqual(errors,[]);
 await page.screenshot({path:'docs/CHUAN-HOA/ba-lang-combat-revive.png'});
 console.log('Full game combat regression',JSON.stringify({town,deer,combat,dialog:dialog.text,revived,errors}));
}finally{await browser.close();}
