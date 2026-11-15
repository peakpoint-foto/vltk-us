import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from '../../_round2_lab/node_modules/playwright/index.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:1200,height:700}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('http://native-levels.test/**',async route=>{
  const name=new URL(route.request().url()).pathname;
  if(name==='/verify.html')return route.fulfill({body:'<!doctype html><body style="margin:0;background:#18181c">',contentType:'text/html'});
  const file=path.resolve(root,'.'+decodeURIComponent(name));if(!file.startsWith(root+path.sep))return route.abort();
  try{await route.fulfill({body:await fs.readFile(file),contentType:file.endsWith('.js')?'text/javascript':file.endsWith('.json')?'application/json':'application/octet-stream'});}
  catch{await route.fulfill({status:404,body:''});}
 });
 await page.goto('http://native-levels.test/verify.html');
 for(const id of [2,145,92,342]){
  const result=await page.evaluate(async id=>{
   const[{GameMap},{World},{NpcPack},{alignZoneLevels},{nativeSpawnAllowed},index,list,mons,stats]=await Promise.all([import('/src/game/map.js'),import('/src/game/world.js'),import('/src/npc/npc-pack.js'),import('/src/game/map-levels.js'),import('/src/game/native-spawn.js'),fetch('/assets/web/map/map.json').then(r=>r.json()),fetch('/assets/data/maplist.json').then(r=>r.json()),fetch('/assets/data/monsters.json').then(r=>r.json()),fetch('/assets/data/mobstats.json').then(r=>r.json())]);
   alignZoneLevels(index.zones,list);const zone=index.zones.find(z=>z.id===id),map=await GameMap.load(index,zone.map,'/assets/web/map/'),pack=await NpcPack.load('/assets/web/npc/');
   const center=map.center(map.nearestCell(map.w/2,map.h/2,100));
   const w=Object.assign(Object.create(World.prototype),{zone,mobs:[],nextId:1,P:{mons:mons.mons,mobstats:stats,reach:mons.reach,maplist:list,npc:pack},mapSeries:()=>0});
   for(const[order,tpl]of [...zone.m,zone.boss].entries()){
    const k=map.nearestCell(center[0]+(order-2)*120,center[1]+(order%2)*70,15);if(k<0)throw Error('No compact map spawn point');
    w.spawnMob(tpl===zone.boss,0,{id:tpl,at:map.center(k)});
   }
   const sprites=await Promise.all(w.mobs.map(m=>pack.ensure(m.type,'stand1')));
   const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=700;document.body.replaceChildren(canvas);const ctx=canvas.getContext('2d'),cam={x:center[0]-600,y:center[1]-350};map.drawBg(ctx,cam,1200,700);ctx.save();ctx.translate(-cam.x,-cam.y);
   let drawn=0;for(const m of w.mobs){if(pack.draw(ctx,m.type,{act:'stand1',dir:3,t:0,x:m.x,y:m.y,scale:.75}))drawn++;ctx.font='16px sans-serif';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#111';ctx.fillStyle=m.boss?'#ffbe62':'#fff';const label=m.name+' — cấp '+m.lvl+' / '+['Kim','Mộc','Thủy','Hỏa','Thổ'][m.series];ctx.strokeText(label,m.x,m.y-78);ctx.fillText(label,m.x,m.y-78);}ctx.restore();
   return {id,range:[zone.lo,zone.hi],mobs:w.mobs.map(m=>({tpl:m.id,level:m.lvl,series:m.series})),valid:w.mobs.every(m=>nativeSpawnAllowed(list.maps[id].nativeSpawns,m.id,m.lvl,m.series)===true),expected:zone.m.length+1,sprites:sprites.every(Boolean),drawn,background:!!map.img?.naturalWidth};
  },id);
  assert.ok(result.sprites);assert.ok(result.background);assert.equal(result.drawn,result.expected);assert.ok(result.valid);
  assert.deepEqual(result.range,({2:[10,20],145:[31,39],92:[35,35],342:[95,95]})[id]);
  if(id===2){assert.equal(result.mobs.find(m=>m.tpl===34).level,15);assert.equal(result.mobs.find(m=>m.tpl===543).level,90);}
  else if(id===145)for(const m of result.mobs){assert.ok(m.level>=31&&m.level<=39);assert.ok([1,2].includes(m.series));}
  await page.screenshot({path:path.join(root,`docs/CHUAN-HOA/native-level-${id}-browser.png`)});console.log('Chromium native record levels',JSON.stringify(result));
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
