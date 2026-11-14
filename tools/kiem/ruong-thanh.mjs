import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from '../../_round2_lab/node_modules/playwright/index.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:1200,height:700}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('http://city-storage.test/**',async route=>{
  const name=new URL(route.request().url()).pathname;
  if(name==='/verify.html')return route.fulfill({body:'<!doctype html><body style="margin:0;background:#18181c">',contentType:'text/html'});
  const file=path.resolve(root,'.'+decodeURIComponent(name));if(!file.startsWith(root+path.sep))return route.abort();
  try{await route.fulfill({body:await fs.readFile(file),contentType:file.endsWith('.js')?'text/javascript':file.endsWith('.json')?'application/json':'application/octet-stream'});}
  catch{await route.fulfill({status:404,body:''});}
 });
 await page.goto('http://city-storage.test/verify.html');
 for(const[id,count]of [[1,5],[11,5],[37,4],[53,1],[78,5],[80,5],[100,2],[162,2],[176,3]]){
  const result=await page.evaluate(async id=>{
   const[{GameMap},{RoiPack},{GameWindows},{filterFunctionalNpcs},full,data,main]=await Promise.all([import('/src/game/map.js'),import('/src/game/roi.js'),import('/src/game/windows.js'),import('/src/game/npc-functions.js'),fetch('/assets/web/map/full/index.json').then(r=>r.json()),fetch('/assets/data/vat-ban-do.json').then(r=>r.json()),fetch('/src/game/main.js').then(r=>r.text())]);
   const meta=full.maps['c'+id],map=await GameMap.load(full,'c'+id,'/assets/web/map/'),roi=await RoiPack.load('/assets/web/roi/');
   const start=main.indexOf('function zoneNpcs(zone) {'),end=main.indexOf('\n}',start)+2;
   const P={maps:{maps:full.maps,scale:.75},npcThem:{maps:{}},mapNpcs:{maps:{[id]:{talk:[]}}},vatBanDo:data};
   const zoneNpcs=new Function('P','laPh','laTk','filterFunctionalNpcs',main.slice(start,end)+';return zoneNpcs;')(P,()=>false,()=>false,filterFunctionalNpcs),npcs=zoneNpcs({map:'c'+id});
   const first=npcs[0],canvas=document.createElement('canvas');canvas.width=1200;canvas.height=700;document.body.replaceChildren(canvas);const ctx=canvas.getContext('2d');
   let store=0,items=0,refresh=0,click=0,drawn=0;
   const storeWindow={visible:false,show(){this.visible=true;store++;},hide(){this.visible=false;}};
   const gw=Object.create(GameWindows.prototype);gw.W={get:k=>k==='store'?storeWindow:{show:()=>{if(k==='items')items++;else throw Error(k);}}};gw._ngang=()=>{};gw.refresh=b=>{if(b)refresh++;};gw.api={P:{audio:{ui:s=>{if(s==='click')click++;}}}};
   const branch=main.split('\n').find(line=>line.includes('if (n.viec === "ruong") return'));
   if(!branch)throw Error('Storage interaction branch missing');const talk=new Function('GW','n','const Net={server:true};'+branch);
   const guard=main.split('\n').find(line=>line.includes('if (GW && GW.storeOpen)'));
   if(!guard)throw Error('Storage proximity guard missing');const tick=new Function('GW','world','ldist',guard),distance=(x,y,a,b)=>Math.hypot(x-a,(y-b)*2);
   for(const n of npcs){
    const sprite=roi.M.vat[n.obj]?.nam;if(!sprite)throw Error('Missing storage sprite');const img=new Image();img.src=roi.base+sprite.file;await img.decode();roi.imgs[sprite.file]=img;
    if(roi.draw(ctx,n.obj,10,600,350)!==null)drawn++;talk(gw,n);tick(gw,{npcs,player:n},distance);
    if(!storeWindow.visible)throw Error('Storage closed at its own crate');
    tick(gw,{npcs:[],player:n},distance);if(storeWindow.visible)throw Error('Storage stayed open without crate');
   }
   const cam={x:first.x-600,y:first.y-350};await Promise.all(map.warm(cam,1200,700));map.drawBg(ctx,cam,1200,700);ctx.save();ctx.translate(-cam.x,-cam.y);
   for(const o of map.objectsIn(cam,1200,700))map.drawObj(ctx,o);
   for(const n of npcs){roi.draw(ctx,n.obj,10,n.x,n.y);ctx.font='16px sans-serif';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.strokeStyle='#14120e';ctx.lineWidth=4;ctx.strokeText(n.name,n.x,n.y-70);ctx.fillText(n.name,n.x,n.y-70);}ctx.restore();
   return {id,count:npcs.length,drawn,store,items,refresh,click};
  },id);
  assert.deepEqual(result,{id,count,drawn:count,store:count,items:count,refresh:count,click:count});
  await page.screenshot({path:path.join(root,`docs/CHUAN-HOA/storage-${id}-browser.png`)});console.log('Chromium native storage',JSON.stringify(result));
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
