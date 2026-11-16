// Basal owned equipment/passives/current own aura only. Timed/external effects,
// sitting, steal and shields require their own authoritative event producers.
import SKILLS from '../../assets/web/skill/skills.json';
import {tuiHoiMoiGiay} from './tui-phu.js';
import ITEMS from '../../assets/web/item/items.json';
import BASE from '../../assets/data/do-goc.json';
import GOLD from '../../assets/data/do-vang.json';
import CHAR from '../../assets/data/char.json';
import LIMIT from './skill-gioi-han.json';
import {equipStats,weaponKind} from '../../src/game/itemdb.js';
import {suaVoCong,skillB,mergeB} from '../../src/game/vocong.js';
import {heroStats} from '../../src/game/rules.js';
const db=suaVoCong(structuredClone(SKILLS.skills)),items=new Map(ITEMS.items.map(i=>[i.k,i])),base={...BASE.items};
for(const [k,x]of Object.entries(GOLD.items||{})){
 items.set(k,x);const {intro,gia,base:attrs,req,def,dmg,arPct,lv,str,dex}=x;
 base[k]={cl:10,intro,price:gia,base:attrs,req,def,dmg,arPct,lv,str,dex};
}
const registry={serDmg:{},base:k=>base[k]||{},item:k=>items.get(k)||(typeof k==='string'&&k.startsWith('srv:')?(items.get('ms:'+k.slice(4))||items.get('qk:'+k.slice(4))):null)};
const object=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const finite=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER;
export function privateResourceProfile(hero){
 if(!object(hero)||!Number.isSafeInteger(hero.lvl)||hero.lvl<1||hero.lvl>200)throw Error('private-mana-profile');
 const series=hero.series??0;if(!Number.isSafeInteger(series)||series<0||series>4)throw Error('private-mana-profile');
 const h={...hero,series,start:{},attr:{},skills:{},equip:hero.equip||{}};
 if(!object(h.equip))throw Error('private-mana-profile');
 for(const key of ['str','dex','vit','eng'])for(const group of ['start','attr']){const value=hero[group]?.[key]??0;if(!finite(value))throw Error('private-mana-profile');h[group][key]=value;}
 for(const [id,level]of Object.entries(hero.skills||{})){
  const g=LIMIT.chieu[id];if(!g||level===0)continue;
  if(!Number.isSafeInteger(level)||level<1||level>g.max||level>h.lvl-g.req+1)throw Error('private-mana-profile');h.skills[id]=level;
 }
 for(const item of Object.values(h.equip))if(item?.d&&(!Array.isArray(item.d)||item.d.some(r=>!Array.isArray(r)||typeof r[0]!=='string'||typeof r[1]!=='number'||!Number.isFinite(r[1]))))throw Error('private-mana-profile');
 const riding=!!h.looks?.horse&&!h.rideOff,eq=equipStats(h,riding,registry),aura=Number(h.oChieu?.phai)||0;
 const bonus=mergeB(eq,skillB(h,db,weaponKind(h,registry),new Map(),db[aura]?.aura?aura:null,[]));
 const stats=heroStats(h,CHAR,bonus),result={hpMax:stats.hpMax,mpMax:stats.mpMax,manaPerSecond:Math.max(0,stats.manaRegen*2)+tuiHoiMoiGiay(hero)};
 if(!finite(result.hpMax)||result.hpMax<1||!finite(result.mpMax)||result.mpMax<1||!finite(result.manaPerSecond))throw Error('private-mana-profile');
 return result;
}
