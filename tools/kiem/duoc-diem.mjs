import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import {fileURLToPath} from 'node:url';import {chromium} from '../../_round2_lab/node_modules/playwright/index.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:1000,height:700}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('http://pharmacy.test/**',async route=>{const name=new URL(route.request().url()).pathname;if(name==='/verify.html')return route.fulfill({body:'<!doctype html><html><body></body></html>',contentType:'text/html'});const file=path.resolve(root,'.'+decodeURIComponent(name));if(!file.startsWith(root+path.sep))return route.abort();try{await route.fulfill({body:await fs.readFile(file),contentType:file.endsWith('.js')?'text/javascript':file.endsWith('.json')?'application/json':file.endsWith('.png')?'image/png':'application/octet-stream'});}catch{await route.fulfill({status:404,body:''});}});
 await page.goto('http://pharmacy.test/verify.html');
 const result=await page.evaluate(async()=>{
  const [{ItemDB},{GameWindows},{NpcDialog},extra]=await Promise.all([import('/src/game/itemdb.js'),import('/src/game/windows.js'),import('/src/game/npcdlg.js'),fetch('/assets/data/npc-them.json').then(r=>r.json())]);await ItemDB.load();
  document.body.innerHTML='<h2>Dược điếm — bảng hàng 99</h2><p>Giá ngân lượng theo server1</p><div id="items"></div><div id="left"></div><div id="right"></div>';document.body.style.cssText='background:#27231e;color:#f4e1ad;font:18px sans-serif;padding:24px';const box=document.getElementById('items');box.style.cssText='position:relative;width:336px;height:560px;background:#18140f;border:1px solid #b09b62';
  const nodes={ItemBox:box,LeftBtn:document.getElementById('left'),RightBtn:document.getElementById('right')},calls=[],trades=[];
  const win={def:{sec:{ItemBox:{hUnits:6,vUnits:10}}},node:k=>nodes[k],show:()=>{}};
  const gw=Object.create(GameWindows.prototype);gw.W={get:k=>k==='shop'?win:{show:()=>{}}};gw.api={doItem:b=>{calls.push(b);return Promise.resolve(true);},bought:()=>{},hero:()=>({gold:999999})};gw._shopMode=()=>{};gw._ngang=()=>{};gw.refresh=()=>{};gw._hideTip=()=>{};gw._tradeOpen=(mode,it)=>trades.push({mode,it});
  const musk=ItemDB.item('qk:142'),muskImg=new Image();muskImg.src='/assets/web/icon/'+musk.ic;await muskImg.decode();if(musk.n!=='Xạ Hương'||!muskImg.naturalWidth)throw Error('Xạhương thiếu địnhnghĩa/ảnh');
  const opened=[];for(const z of [80,162]){const npc=extra.maps[z].find(n=>n.script.endsWith('-pharmacy'));const nd=Object.create(NpcDialog.prototype);nd.W={get:()=>({hide:()=>{}})};nd.api={hero:()=>({name:'Test'}),sale:id=>{opened.push(id);return gw.openShop(id);},msg:t=>{throw Error(t);}};nd.cur={npc,n:extra.scripts[npc.script]};nd.close=()=>{};nd.show('yes');}
  const goods=[...box.querySelectorAll('.jw-it')];for(const el of goods){el.style.border='1px solid #6e6147';el.style.position='absolute';}const images=[...box.querySelectorAll('img')];await Promise.all(images.map(img=>img.decode()));
  goods[21].dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,shiftKey:true}));goods[0].dispatchEvent(new MouseEvent('click',{bubbles:true}));await Promise.resolve();
  return {opened,count:goods.length,images:images.length,loaded:images.every(i=>i.naturalWidth>0),calls,trades,price41:ItemDB.shops[99].at(-1).gia,heal41:ItemDB.item('potion:41').hp,legacyPrice5:ItemDB.item('potion:5').gia};
 });
 assert.deepEqual(result.opened,[99,99]);assert.equal(result.count,22);assert.equal(result.images,22);assert.ok(result.loaded);assert.deepEqual(result.calls,[{act:'mua',k:'potion:41',n:1,shop:99}]);assert.equal(result.trades[0].it.shop,99);assert.equal(result.price41,1);assert.deepEqual(result.heal41,[1000,10]);assert.equal(result.legacyPrice5,2000);assert.deepEqual(errors,[]);
 await page.screenshot({path:path.join(root,'docs/CHUAN-HOA/duoc-diem-browser.png')});console.log('Chromium dược điếm:',JSON.stringify(result));
}finally{await browser.close();}
