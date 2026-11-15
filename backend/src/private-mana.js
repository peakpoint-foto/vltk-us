import {privateResourceProfile} from './private-resource-profile.js';
import {settleManaPotion,manaPotionSnapshot} from './private-mana-potion.js';
const object=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const number=(n,min=0)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=Number.MAX_SAFE_INTEGER;
const integer=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
export const privateManaEnabled=h=>object(h?.srv)&&(h.srv.privateCastPayments!==undefined||h.srv.privateMana!==undefined||h.srv.privateManaPotion!==undefined);
export function validatePrivateMana(hero,cid){
 const s=hero.srv?.privateMana;
 if(s===undefined){if(hero.srv?.privateCastPayments?.v===2||hero.srv?.privateManaPotion!==undefined)throw Error('private-mana-missing');return null;}
 if(!object(s)||Object.keys(s).sort().join(',')!=='cid,max,rate,rev,t,v'||s.v!==1||s.cid!==cid||!integer(s.rev,1)||!integer(s.t,1)||!number(s.max,1)||!number(s.rate)||!number(hero.srv?.mau?.mp))throw Error('private-mana-invalid');
 return s;
}
export function settlePrivateMana(hero,cid,now=Date.now(),{initialize=false}={}){
 if(!initialize&&!privateManaEnabled(hero))return null;
 if(!integer(cid,1)||!integer(now,1)||!object(hero.srv))throw Error('private-mana-invalid');
 const srv=hero.srv,previous=validatePrivateMana(hero,cid),profile=privateResourceProfile(hero);
 if(srv.privateCastPayments!==undefined&&(!object(srv.privateCastPayments)||![1,2].includes(srv.privateCastPayments.v)))throw Error('private-mana-marker');
 const raw=srv.mau?.mp;
 if(raw!==undefined&&!number(raw))throw Error(previous?'private-mana-invalid':'private-cast-resource');
 if(!object(srv.mau))throw Error('private-mana-invalid');
 const alive=!srv.chet&&number(srv.mau.hp)&&srv.mau.hp>0,rate=alive?profile.manaPerSecond:0,t=Math.max(now,previous?.t||now);
 let mp=raw??0;
 settleManaPotion(hero,cid,t,previous?.max??profile.mpMax,alive);
 if(raw!==undefined)mp=srv.mau.mp;
 if(previous){
  const dt=Math.min(120,Math.max(0,(t-previous.t)/1000));
  mp=Math.min(previous.max,mp+(alive?Math.min(previous.rate,rate)*dt:0));
  // Preserve the client refreshStats ratio without rounding on each equipment
  // swap: repeated max changes must not manufacture fractional mana.
  if(previous.max!==profile.mpMax)mp=mp/previous.max*profile.mpMax;
 }
 mp=Math.min(profile.mpMax,Math.max(0,mp));
 const rev=(previous?.rev||0)+1;if(!integer(rev,1))throw Error('private-mana-overflow');
 srv.mau.mp=mp;srv.privateMana={v:1,cid,rev,t,max:profile.mpMax,rate};
 if(srv.privateCastPayments?.v===1)srv.privateCastPayments.v=2;
 return{...profile,mp};
}
export function privateManaSnapshot(hero,cid){
 if(!privateManaEnabled(hero))return null;
 const s=validatePrivateMana(hero,cid);if(!s)throw Error('private-mana-missing');
 return{v:1,cid,rev:s.rev,mp:Math.min(s.max,hero.srv.mau.mp),mpMax:s.max,potion:manaPotionSnapshot(hero,cid)};
}
