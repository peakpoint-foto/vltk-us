// Sale IDs and goods IDs are one-based; item keys retain their native table row.
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
import {bangPc,docPc,tcvn,WEB} from './lib.mjs';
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
  return {goods:id,k:`${table}:${table==='ms'?particular:row}`,row,genre,detail,particular,series,level,gia,basePrice,sellPrice:Math.trunc(basePrice/4),name:tcvn(r[0]),sprite:r[4],width:+r[6],height:+r[7],intro:tcvn(r[8]),stack:+r[12]===1};
 });
 return {sources,shops:{99:{currency:1,pricePercent:100,items}}};
}
const output=path.join(WEB,'backend/src/cua-hang-nguon.json'),expected=JSON.stringify(sourceShops());
if(process.argv.includes('--kiem')){if(fs.readFileSync(output,'utf8')!==expected)throw Error('Catalog cửa hàng lệch nguồn');console.log('Sale99:22goods kiểm nguồn đạt');}
else if(process.argv.includes('--sinh')){fs.writeFileSync(output,expected);console.log('Sinh Sale99:22goods native');}
