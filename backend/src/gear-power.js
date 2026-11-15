// Display-only gear reference, versioned separately from combat/economy rules.
// Values and item levels come from server catalogs; never accept supplied scores.
import BASE from './do-goc-base.json';
import GOLD from '../../assets/data/do-vang.json';
import NATIVE from './trang-bi-native.json';
export const POWER_VERSION=1;
const slots=['Weapon','Weapon','Cloth','Ring1','Necklace','Shoes','Sash','Cap','Bangle','Pendant','Horse'];
const kinds=['meleeweapon','rangeweapon','armor','ring','amulet','boot','belt','helm','cuff','pendant','horse'];
const nonCombat=new Set(['lucky_v','indestructible_b','native139']);
const references=new Map();
for(const row of NATIVE.rows){
  const max=row.p?.[0]?.[1];
  if(typeof row.k==='string'&&!nonCombat.has(row.k)&&Number.isFinite(max)&&max>0)references.set(row.k,Math.max(references.get(row.k)||0,max));
}
function definition(key){
  if(typeof key!=='string')return null;
  if(Object.hasOwn(BASE.items,key)){
    const data=BASE.items[key],kind=kinds.indexOf(key.split(':')[0]);
    return kind>=0?{level:Math.max(1,Math.min(10,Number(data.cl)||1)),kind}:null;
  }
  if(Object.hasOwn(GOLD.items,key)){
    const data=GOLD.items[key];return Number.isInteger(data.t)&&slots[data.t]?{level:Math.max(1,Math.min(10,Math.ceil(data.lv/9)||1)),kind:data.t}:null;
  }
  return null;
}
export function itemPower(item){
  const empty={version:POWER_VERSION,total:0,base:0,options:0,level:0,lines:[]};
  const def=item&&definition(item.k);
  if(!def)return empty;
  if(item.ben!==undefined&&(!Number.isFinite(item.ben)||item.ben<=0))return {...empty,level:def.level};
  const values=new Map();
  if(Array.isArray(item.d))for(const line of item.d.slice(0,6)){
    if(!Array.isArray(line)||line.length<2)continue;
    const [key,value]=line,ref=references.get(key);
    if(!ref||typeof value!=='number'||!Number.isFinite(value)||value<=0)continue;
    values.set(key,Math.max(values.get(key)||0,value));
  }
  const lines=[...values].map(([key,value])=>{
    const ratio=Math.min(10,value/references.get(key));
    return {key,value,points:Math.round(100*Math.log2(1+ratio))};
  });
  const base=100*def.level,options=lines.reduce((n,line)=>n+line.points,0);
  return {version:POWER_VERSION,total:base+options,base,options,level:def.level,lines};
}
export function characterPower(hero){
  const equipped=[],seen=new Set(),equipment=hero?.equip;
  if(equipment&&typeof equipment==='object'&&!Array.isArray(equipment))for(const [slot,item] of Object.entries(equipment)){
    const def=item&&definition(item.k);
    if(!def||!(slots[def.kind]===slot||(def.kind===3&&slot==='Ring2'))||!Number.isSafeInteger(item.u)||item.u<=0||seen.has(item.u))continue;
    const power=itemPower(item);if(!power.total)continue;
    seen.add(item.u);equipped.push({slot,itemId:item.u,key:item.k,...power});
  }
  return {version:POWER_VERSION,total:equipped.reduce((n,item)=>n+item.total,0),equipped};
}
