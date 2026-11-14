import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import {fileURLToPath} from 'node:url';import {chromium} from '../../_round2_lab/node_modules/playwright/index.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:1000,height:700}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('http://cityshop.test/**',async route=>{const name=new URL(route.request().url()).pathname;if(name==='/verify.html')return route.fulfill({body:'<!doctype html><html><body></body></html>',contentType:'text/html'});const file=path.resolve(root,'.'+decodeURIComponent(name));if(!file.startsWith(root+path.sep))return route.abort();try{await route.fulfill({body:await fs.readFile(file),contentType:file.endsWith('.js')?'text/javascript':file.endsWith('.json')?'application/json':file.endsWith('.png')?'image/png':'application/octet-stream'});}catch{await route.fulfill({status:404,body:''});}});
 await page.goto('http://cityshop.test/verify.html');
 const results=await page.evaluate(async()=>{
  const [{ItemDB},{GameWindows},{NpcDialog},extra,base]=await Promise.all([import('/src/game/itemdb.js'),import('/src/game/windows.js'),import('/src/game/npcdlg.js'),fetch('/assets/data/npc-them.json').then(r=>r.json()),fetch('/assets/data/mapnpcs.json').then(r=>r.json())]);await ItemDB.load();
  document.body.innerHTML='<style>.jw-it{position:absolute;border:1px solid #6e6147}.jw-icon{max-width:100%;max-height:100%}</style><h2>Cửa hàng thành thị — server1</h2><div id="items"></div><div id="left"></div><div id="right"></div>';document.body.style.cssText='background:#27231e;color:#f4e1ad;font:18px sans-serif;padding:24px';const box=document.getElementById('items');box.style.cssText='position:relative;width:336px;height:560px;background:#18140f;border:1px solid #b09b62';
  const nodes={ItemBox:box,LeftBtn:document.getElementById('left'),RightBtn:document.getElementById('right')},out=[];
  const cases=[[80,'duong-chau-smith',4],[80,'duong-chau-general',5],[162,'dai-ly-smith',16],[162,'dai-ly-general',17],[100,'chu-tien-smith',86],[100,'chu-tien-general',87],[100,'chu-tien-pharmacy',99],[176,'lam-an-smith',1],[176,'lam-an-general',2],[176,'lam-an-pharmacy',99],[1,'phuong-tuong-smith',19],[1,'phuong-tuong-general',20],[1,'phuong-tuong-pharmacy',99],[11,'thanh-do-smith',13],[11,'thanh-do-general',14],[11,'thanh-do-pharmacy',99],[78,'tuong-duong-smith',10],[78,'tuong-duong-general',11],[78,'tuong-duong-pharmacy',99]];
  for(const z of [37,53])for(const n of base.maps[z].talk){const sale=extra.scripts[n.script]?.nativeShop?.sale;if(sale)cases.push([z,n.script,sale]);}
  for(const z of [1,11,78,80,162,176])for(const n of extra.maps[z].filter(n=>n.script.startsWith('s1:horse-vendor-')))cases.push([z,n.script,extra.scripts[n.script].nativeShop.sale,n]);
  for(const[z,alias,sale,given]of cases){
   const calls=[],opened=[],win={def:{sec:{ItemBox:{hUnits:6,vUnits:10}}},node:k=>nodes[k],show:()=>{}};
   const gw=Object.create(GameWindows.prototype);gw.W={get:k=>k==='shop'?win:{show:()=>{}}};gw.api={doItem:b=>{calls.push(b);return Promise.resolve(true);},bought:()=>{},hero:()=>({gold:999999})};gw._shopMode=()=>{};gw._ngang=()=>{};gw.refresh=()=>{};gw._hideTip=()=>{};
   const npc=given||[...extra.maps[z],...(base.maps[z]?.talk||[])].find(n=>n.script===(alias.startsWith('\\')||alias.startsWith('s1:')?alias:'s1:'+alias)),nd=Object.create(NpcDialog.prototype);nd.W={get:()=>({hide:()=>{}})};nd.api={hero:()=>({name:'Test'}),sale:id=>{opened.push(id);return gw.openShop(id);},msg:t=>{throw Error(t);}};nd.cur={npc,n:extra.scripts[npc.script]};nd.close=()=>{};nd.show('yes');let decoded=0;
   for(let i=0;i<gw.shopPages.length;i++){gw.shopPage=i;gw._shopFill();const imgs=[...box.querySelectorAll('img')];await Promise.all(imgs.map(img=>img.decode()));decoded+=imgs.filter(img=>img.naturalWidth>0).length;}
   const last=box.querySelectorAll('.jw-it');last[last.length-1].dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,shiftKey:true}));await Promise.resolve();
   out.push({zone:z,sale,opened,count:gw.shopPages.flat().length,decoded,calls});gw.shopPage=0;gw._shopFill();
  }
  return out;
 });
 for(const r of results){assert.deepEqual(r.opened,[r.sale]);assert.equal(r.count,({1:16,2:44,4:16,5:44,7:16,8:44,10:16,11:44,13:16,14:44,16:16,17:44,19:16,20:44,37:18,38:33,43:10,44:10,45:10,46:10,47:10,48:10,49:10,86:18,87:33,99:22})[r.sale]);assert.equal(r.decoded,r.count);assert.equal(r.calls[0].shop,r.sale);if(r.sale!==99)assert.equal(r.calls[0].goods,({1:586,2:587,4:584,5:585,7:578,8:579,10:574,11:575,13:576,14:577,16:582,17:583,19:581,20:580,37:107,38:748,43:395,44:405,45:415,46:425,47:435,48:425,49:415,86:107,87:748})[r.sale]);}
 assert.deepEqual(errors,[]);await page.screenshot({path:path.join(root,'docs/CHUAN-HOA/cua-hang-thanh-browser.png')});console.log('Chromium cửa hàng thành:',JSON.stringify(results));
}finally{await browser.close();}
