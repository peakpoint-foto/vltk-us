// Sale IDs and goods IDs are one-based; item keys retain their native table row.
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
import {bangPc,docPc,docJson,tcvn,WEB} from './lib.mjs';
export function sourceShops(){
 const sourceFiles=['settings/buysell.txt','settings/goods.txt','settings/item/004/potion.txt','settings/item/004/magicscript.txt'];
 const sources=Object.fromEntries(sourceFiles.map(f=>[f,createHash('sha256').update(docPc(f),'latin1').digest('hex')]));
 const tables={potion:bangPc(sourceFiles[2]).rows,ms:bangPc(sourceFiles[3]).rows},goods=bangPc(sourceFiles[1]).rows;
 const ids=docPc(sourceFiles[0]).split(/\r?\n/)[99].split('\t').filter(Boolean).map(Number);
 const items=ids.map(id=>{
  const g=goods[id-1]?._c;if(!g)throw Error(`Missing goods ${id}`);
  const [genre,detail,particular,series,level,gia]=g.slice(0,6).map(Number);
  const table=genre===1?'potion':genre===6?'ms':null;if(!table)throw Error(`Unsupported genre ${genre}`);
  const matches=tables[table].map((r,i)=>({r:r._c,id:i+1})).filter(({r})=>+r[1]===genre&&+r[2]===detail&&+r[3]===particular&&+r[11]===level);
  if(matches.length!==1)throw Error(`Ambiguous native item goods${id}:${matches.length}`);
  const {r,id:row}=matches[0],basePrice=Number(r[10]);
  if(![genre,detail,particular,series,level,gia,basePrice].every(Number.isSafeInteger)||gia<0||basePrice<0)throw Error(`Invalid price/identity goods${id}`);
  const attrs = genre===1 ? Array.from({length:5},(_,i)=>13+i*3).filter(i=>r[i]!==''&&r[i]!=null).map(i=>[+r[i],+r[i+1],+r[i+2]]) : [];
  return {attrs,goods:id,k:`${table}:${table==='ms'?particular:row}`,row,genre,detail,particular,series,level,gia,basePrice,sellPrice:Math.trunc(basePrice/4),name:tcvn(r[0]),sprite:r[4],width:+r[6],height:+r[7],intro:tcvn(r[8]),stack:+r[12]===1};
 });
 return {sources,shops:{99:{currency:1,pricePercent:100,items}}};
}
export function shopPublication(source){
 const items=Object.fromEntries(source.shops[99].items.map(x=>{const effects={};for(const [id,value,time] of x.attrs){if(id===153)effects.hp=[value,time/10];if(id===154)effects.mp=[value,time/10];if(id===109)effects.giaiDoc=[value,time];}return [x.k,{n:x.name,intro:x.intro,ic:x.sprite.replace(/^\\spr\\/i,'').replaceAll('\\','/').replace(/\.spr$/i,'.png'),c:[x.width,x.height],lv:x.level,gia:x.basePrice,...(x.genre===1?{thuoc:1}:{}),...effects}];}));
 const extra=docJson('assets/data/npc-them.json'),full=docJson('assets/web/map/full/index.json');
 const sites=[80,162].flatMap(z=>(extra.maps[z]||[]).filter(n=>n.script==='s1:'+({80:'duong-chau',162:'dai-ly'}[z])+'-pharmacy').map(n=>{const m=full.maps['c'+z];return {shop:99,bai:z,x:(n.x-m.client.region[0]*512)*.75,y:(n.y-m.client.region[1]*1024)/2*.75,script:n.scriptGoc};}));
 if(sites.length!==2)throw Error('Thiếu2dượcđiếm nguồn');
 return {client:{items,shops:{99:source.shops[99].items.map(x=>({k:x.k,gia:x.gia,s:x.series}))}},sites:{radius:160,sites}};
}
const output=path.join(WEB,'backend/src/cua-hang-nguon.json'),expected=JSON.stringify(sourceShops());
if(process.argv.includes('--kiem')){const pub=shopPublication(JSON.parse(expected));for(const [file,data] of [['assets/data/cua-hang-nguon.json',pub.client],['backend/src/cua-hang-vi-tri.json',pub.sites]])if(fs.readFileSync(path.join(WEB,file),'utf8')!==JSON.stringify(data))throw Error('Publication shop lệch: '+file);if(fs.readFileSync(output,'utf8')!==expected)throw Error('Catalog cửa hàng lệch nguồn');console.log('Sale99:22goods kiểm nguồn đạt');}
else if(process.argv.includes('--sinh')){fs.writeFileSync(output,expected);const pub=shopPublication(JSON.parse(expected));fs.writeFileSync(path.join(WEB,'assets/data/cua-hang-nguon.json'),JSON.stringify(pub.client));fs.writeFileSync(path.join(WEB,'backend/src/cua-hang-vi-tri.json'),JSON.stringify(pub.sites));console.log('Sinh Sale99:22goods native');}
