import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from '../../_round2_lab/node_modules/playwright/index.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:1200,height:700}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('http://city-services.test/**',async route=>{
  const name=new URL(route.request().url()).pathname;
  if(name==='/verify.html')return route.fulfill({body:'<!doctype html><html><body style="margin:0;background:#18181c"></body></html>',contentType:'text/html'});
  const file=path.resolve(root,'.'+decodeURIComponent(name));if(!file.startsWith(root+path.sep))return route.abort();
  try{await route.fulfill({body:await fs.readFile(file),contentType:file.endsWith('.js')?'text/javascript':file.endsWith('.json')?'application/json':file.endsWith('.webp')?'image/webp':'application/octet-stream'});}
  catch{await route.fulfill({status:404,body:''});}
 });
 await page.goto('http://city-services.test/verify.html');
 for(const[id,prefix,count,services]of [[1,'phuong-tuong',16,8],[11,'thanh-do',12,8],[78,'tuong-duong',28,8],[37,null,89,9],[53,null,79,4],[80,'duong-chau',10,9],[162,'dai-ly',9,7],[176,'lam-an',18,15]]){
  const result=await page.evaluate(async({id,prefix})=>{
   const[{GameMap},{NpcPack},full,extra,base]=await Promise.all([import('/src/game/map.js'),import('/src/npc/npc-pack.js'),fetch('/assets/web/map/full/index.json').then(r=>r.json()),fetch('/assets/data/npc-them.json').then(r=>r.json()),fetch('/assets/data/mapnpcs.json').then(r=>r.json())]);
   const meta=full.maps['c'+id],map=await GameMap.load(full,'c'+id,'/assets/web/map/'),pack=await NpcPack.load('/assets/web/npc/');
   const ns=[...(base.maps[id]?.talk||[]),...extra.maps[id]].map(n=>({...n,x:(n.x-meta.client.region[0]*512)*.75,y:(n.y-meta.client.region[1]*1024)/2*.75}));
   const selected=ns.filter(n=>prefix?(n.script.startsWith('s1:'+prefix+'-')||n.script===`s1:horse-vendor-${id}`):/铁匠[12]?对话\.lua$|药店老板对话\.lua$|杂货店老板对话\.lua$|驿站车夫对话\.lua$|马贩子对话\.lua$/.test(n.script)),anchor=selected.find(n=>prefix?n.script.endsWith('-smith'):/铁匠/.test(n.script));
   const cell=map.nearestCell(anchor.x,anchor.y,6);if(cell>=0)[anchor.x,anchor.y]=map.center(cell);
   const paths=selected.map(n=>map.path(anchor.x,anchor.y,n.x,n.y,500000)?.length||0);
   const sprites=await Promise.all(ns.map(n=>pack.ensure(n.res,'stand1'))),cam={x:anchor.x-600,y:anchor.y-350};
   await Promise.all(map.warm(cam,1200,700));
   const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=700;document.body.replaceChildren(canvas);
   const ctx=canvas.getContext('2d');map.drawBg(ctx,cam,1200,700);ctx.save();ctx.translate(-cam.x,-cam.y);
   const visible=ns.filter(n=>n.x>=cam.x&&n.x<=cam.x+1200&&n.y>=cam.y&&n.y<=cam.y+700),drawn=new Set();let rendered=0;
   const draw=n=>{if(pack.draw(ctx,n.res,{act:'stand1',dir:3,t:0,x:n.x,y:n.y,scale:.75}))rendered++;drawn.add(n);};
   for(const o of map.objectsIn(cam,1200,700)){for(const n of visible)if(!drawn.has(n)&&map.behind(n,o))draw(n);map.drawObj(ctx,o);}
   for(const n of visible)if(!drawn.has(n))draw(n);
   ctx.font='16px sans-serif';ctx.textAlign='center';ctx.fillStyle='#fff2bd';ctx.strokeStyle='#15120f';ctx.lineWidth=4;
   for(const n of visible){ctx.strokeText(n.name,n.x,n.y-65);ctx.fillText(n.name,n.x,n.y-65);}ctx.restore();
   return {id,npcs:ns.length,services:selected.length,paths,sprites:sprites.every(Boolean),missing:ns.filter((n,i)=>!sprites[i]).map(n=>({name:n.name,res:n.res,script:n.script})),rendered,objects:map.objs.length,tiles:[...map.tiles.cache.values()].filter(i=>i.complete&&i.naturalWidth).length};
  },{id,prefix});
  assert.equal(result.npcs,count);assert.equal(result.services,services);assert.ok(result.paths.every(n=>n>0));assert.ok(result.sprites,JSON.stringify(result.missing));assert.ok(result.rendered>0);assert.ok(result.tiles>0);
  await page.screenshot({path:path.join(root,'docs/CHUAN-HOA/'+(prefix||'city-'+id)+'-services-browser.png')});console.log('Chromium city services',JSON.stringify(result));
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
