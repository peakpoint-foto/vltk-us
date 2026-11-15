// Shared client formulas with a private server catalog, never a mutable global
// ItemDB or client-supplied bonus/appearance/buff projection.
import BASE from '../../assets/data/do-goc.json';
import GOLD from '../../assets/data/do-vang.json';
import CHAR from '../../assets/data/char.json';
import ATTR from '../../assets/data/attr.json';
import MONSTERS from '../../assets/data/monsters.json';
import MOB from '../../assets/data/mobstats.json';
import CAST from './va-combat-catalog.json';
import {equipStats} from '../../src/game/itemdb.js';
import {heroStats,mobStats} from '../../src/game/rules.js';
import {skillB,mergeB,skillSupport} from '../../src/game/vocong.js';
import {basicVaAttack} from './va-hit-geometry.js';
import {PveError} from './pve-va-state.js';
import {canonicalAttributes} from './character-attributes.js';

const keys=['meleeweapon','rangeweapon','armor','ring','amulet','boot','belt','helm','cuff','pendant','horse'];
const order=['Weapon','Cloth','Ring1','Ring2','Necklace','Shoes','Sash','Cap','Bangle','Pendant','Horse'];
const slot=['Weapon','Weapon','Cloth','Ring1','Necklace','Shoes','Sash','Cap','Bangle','Pendant','Horse'];
const own=new Map(),levelGate=new Map();
for(const f of CAST.factions){for(const id of f.skills||[])own.set(id,f.id);for(const [level,ids] of Object.entries({...f.tiers,...f.books}))for(const id of ids){own.set(id,f.id);levelGate.set(id,Number(level));}}
const DB=Object.fromEntries(Object.entries(CAST.skills).map(([id,s])=>[id,{...s,id:Number(id),lv:s.attrs}]));
const goldBase=Object.fromEntries(Object.entries(GOLD.items).map(([key,g])=>[key,{cl:10,intro:g.intro,price:g.gia,base:g.base,req:g.req,def:g.def,dmg:g.dmg,arPct:g.arPct,lv:g.lv,str:g.str,dex:g.dex}]));
const catalog={base:key=>Object.hasOwn(BASE.items,key)?BASE.items[key]:goldBase[key],serDmg:ATTR.serDmg};
const finiteTree=value=>typeof value==='number'?Number.isFinite(value):!!value&&typeof value==='object'&&Object.values(value).every(finiteTree);
export function vaCombatStats(hero){
  try{
    basicVaAttack(hero);
    const equip={},seen=new Set();
    for(const name of order){
      const item=hero.equip?.[name];if(!item||item.ben!==undefined&&(!Number.isFinite(item.ben)||item.ben<=0))continue;
      const type=Object.hasOwn(BASE.items,item.k)?keys.indexOf(item.k.split(':')[0]):Object.hasOwn(GOLD.items,item.k)?GOLD.items[item.k].t:-1;
      if(!(slot[type]===name||type===3&&name==='Ring2')||item.u!==undefined&&(!Number.isSafeInteger(item.u)||item.u<=0||seen.has(item.u)))continue;
      if(item.d!==undefined&&(!Array.isArray(item.d)||item.d.some(r=>!Array.isArray(r)||typeof r[0]!=='string'||!Number.isFinite(r[1]))))throw Error('invalid options');
      if(item.u!==undefined)seen.add(item.u);equip[name]=item;
    }
    const skills={};for(const [key,level] of Object.entries(hero.skills||{})){
      const id=Number(key),s=DB[key];if(!s||!(own.has(id)&&own.get(id)===hero.fac||id>=534&&id<=538)||!Number.isInteger(level)||level<1||level>s.max||hero.lvl<Math.max(s.req||0,levelGate.get(id)||0))continue;skills[key]=level;
    }
    const basic=basicVaAttack({...hero,equip}),riding=!!equip.Horse&&!hero.rideOff;
    const start=canonicalAttributes(hero.start),attr=canonicalAttributes(hero.attr),lvl=typeof hero.lvl==='number'||typeof hero.lvl==='string'&&hero.lvl.trim()?Number(hero.lvl):NaN;
    if(!start||!attr||!Number.isSafeInteger(lvl)||lvl<1)throw Error('invalid attributes');
    const normalized={...hero,lvl,start,attr,equip,skills,ranged:basic.kind>=100};
    const bonuses=mergeB(equipStats(normalized,riding,catalog),skillB(normalized,DB,basic.kind));
    const stats=heroStats(normalized,CHAR,bonuses);if(!finiteTree(stats))throw Error('invalid stats');
    return {stats,kind:basic.kind,riding,skills,support:skillSupport(normalized,DB)};
  }catch{throw new PveError('pve-combat-stats');}
}
export function vaTargetStats(target){
  if(!target||!Object.hasOwn(MONSTERS.mons,target.tpl)||!Object.hasOwn(MOB.mobs,target.tpl)||!Number.isInteger(target.lvl)||target.lvl<1||target.lvl>MOB.maxLevel||!Number.isInteger(target.series)||target.series<0||target.series>4)throw new PveError('pve-target-stats');
  return mobStats(MONSTERS.mons[target.tpl],String(target.tpl),target.lvl,!!target.boss,MONSTERS.reach[target.tpl],MOB,target.series);
}
