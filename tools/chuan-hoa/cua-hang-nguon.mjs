// Native city stores: one-based Sale/goods IDs, item rows from version004.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {bangPc,docPc,docJson,tcvn,WEB} from './lib.mjs';
const SALES=[1,2,4,5,7,8,10,11,13,14,16,17,19,20,37,38,43,44,45,46,47,48,49,86,87,99];
const EQUIP=['meleeweapon','rangeweapon','armor','ring','amulet','boot','belt','helm','cuff','pendant','horse','mask','mantle','signet','shipin'];
const icon=s=>s.replace(/^\\spr\\/i,'').replaceAll('\\','/').replace(/\.spr$/i,'.png');
const attributeNumber=value=>{
 const n=Number(String(value).replace(/%$/,''));
 if(!Number.isSafeInteger(n))throw Error('Invalid native base attribute '+value);
 return n;
};
export function sourceShops(){
 const bs=docPc('settings/buysell.txt').split(/\r?\n/),goods=bangPc('settings/goods.txt').rows,tables=new Map(),files=new Set(['settings/buysell.txt','settings/goods.txt']);
 function table(name){const file='settings/item/004/'+name+'.txt';files.add(file);if(!tables.has(name))tables.set(name,bangPc(file).rows);return tables.get(name);}
 const shops={};
 for(const sale of SALES){const items=bs[sale].split('\t').filter(Boolean).map(Number).map(id=>{
  const g=goods[id-1]?._c;if(!g)throw Error('Missing goods '+id);
  const [genre,detail,particular,series,level,gia]=g.slice(0,6).map(Number);
  const kind=genre===0?EQUIP[detail]:({1:'potion',5:'townportal',6:'magicscript'})[genre];if(!kind)throw Error('Unsupported genre '+genre);
  const matches=table(kind).map((r,i)=>({r:r._c,row:i+1})).filter(({r})=>genre===5||(+r[1]===genre&&+r[2]===detail&&+r[3]===particular&&+r[11]===level));
  if(matches.length!==1)throw Error(`Ambiguous native item goods${id}:${matches.length}`);
  const {r,row}=matches[0],basePrice=Number(r[genre===5?6:10]);
  if(![genre,detail,particular,series,level,gia,basePrice].every(Number.isSafeInteger)||gia<0||basePrice<0)throw Error('Invalid identity/price '+id);
  const base=genre===0?Array.from({length:7},(_,i)=>13+i*3).map(i=>r[i]===''||r[i]==null?[-1,-1,-1]:r.slice(i,i+3).map(attributeNumber)):[];
  if(base.some(([,lo,hi])=>lo!==hi))throw Error('Shop base requires native random rolls: '+id);
  const attrs=genre===1?Array.from({length:5},(_,i)=>13+i*3).filter(i=>r[i]!==''&&r[i]!=null).map(i=>r.slice(i,i+3).map(Number)):[];
  const k=genre===6?'ms:'+particular:kind+':'+row;
  return {attrs,base,goods:id,k,row,genre,detail,particular,series,level,gia,basePrice,sellPrice:Math.trunc(basePrice/4),name:tcvn(r[0]),sprite:r[genre===5?2:4],width:+r[genre===5?4:6],height:+r[genre===5?5:7],intro:tcvn(r[genre===5?7:8]),stack:genre===5||+r[12]===1,...(genre===0?{durability:base.find(([t])=>t===31)?.[1]||0}:{})};
 });shops[sale]={currency:1,pricePercent:100,items};}
 const sources=Object.fromEntries([...files].sort().map(f=>[f,createHash('sha256').update(docPc(f),'latin1').digest('hex')]));
 return {sources,shops};
}
export function shopPublication(source){
 const pack=new Map(docJson('assets/web/item/items.json').items.map(x=>[x.k,x]));
 const items=Object.fromEntries(Object.values(source.shops).flatMap(shop=>shop.items.map(x=>{
  const effects={};for(const[id,value,time]of x.attrs){if(id===153)effects.hp=[value,time/10];if(id===154)effects.mp=[value,time/10];if(id===109)effects.giaiDoc=[value,time];}
  const old=x.genre===0?pack.get(x.k):null;if(x.genre===0&&!old)throw Error('Gear missing from web: '+x.k);
  return [x.k,{...(old||{}),n:x.name,intro:x.intro,ic:icon(x.sprite),c:[x.width,x.height],lv:old?.lv??x.level,gia:x.basePrice,...(x.genre===1?{thuoc:1}:{}),...(x.genre===5?{phu:1}:{}),...(x.genre===6?{ktc:1,dung:null}:{}),...effects}];
 })));
 const extra=docJson('assets/data/npc-them.json'),full=docJson('assets/web/map/full/index.json');
 const roles={'s1:duong-chau-pharmacy':99,'s1:dai-ly-pharmacy':99,'s1:duong-chau-smith':4,'s1:dai-ly-smith':16,'s1:duong-chau-general':5,'s1:dai-ly-general':17,'s1:chu-tien-smith':86,'s1:chu-tien-general':87,'s1:chu-tien-pharmacy':99,'s1:lam-an-smith':1,'s1:lam-an-general':2,'s1:lam-an-pharmacy':99};
 for(const[prefix,smith,general]of [['phuong-tuong',19,20],['thanh-do',13,14],['tuong-duong',10,11]])Object.assign(roles,{['s1:'+prefix+'-smith']:smith,['s1:'+prefix+'-general']:general,['s1:'+prefix+'-pharmacy']:99});
 const base=docJson('assets/data/mapnpcs.json');
 const sites=[80,162,100,176,1,11,78,37,53].flatMap(z=>[...(extra.maps[z]||[]),...(base.maps[z]?.talk||[])].filter(n=>Object.hasOwn(roles,n.script)||extra.scripts[n.script]?.nativeShop?.map===z).map(n=>{const m=full.maps['c'+z];return {shop:roles[n.script]??extra.scripts[n.script].nativeShop.sale,bai:z,x:(n.x-m.client.region[0]*512)*.75,y:(n.y-m.client.region[1]*1024)/2*.75,script:n.scriptGoc||n.script};}));
 if(sites.length!==41)throw Error('Thiếu41NPC cửa hàng nguồn');
 return {client:{items,nativeShops:SALES,shops:Object.fromEntries(Object.entries(source.shops).map(([sale,shop])=>[sale,shop.items.map(x=>({k:x.k,gia:x.gia,s:x.series,...(+sale===99?{}:{goods:x.goods})}))]))},sites:{radius:160,sites}};
}
const output=path.join(WEB,'backend/src/cua-hang-nguon.json');
if(process.argv.includes('--kiem')||process.argv.includes('--sinh')){
 const source=sourceShops(),expected=JSON.stringify(source),pub=shopPublication(source),outputs=[[output,source],[path.join(WEB,'assets/data/cua-hang-nguon.json'),pub.client],[path.join(WEB,'backend/src/cua-hang-vi-tri.json'),pub.sites]];
 for(const[file,data]of outputs){if(process.argv.includes('--sinh'))fs.writeFileSync(file,JSON.stringify(data));else if(fs.readFileSync(file,'utf8')!==JSON.stringify(data))throw Error('Shop publication lệch: '+file);}
 console.log(`Cửa hàng ${SALES.join('/')}: ${Object.values(source.shops).reduce((n,s)=>n+s.items.length,0)}mặt hàng; ${process.argv.includes('--sinh')?'đã sinh':'kiểm đạt'}`);
}
