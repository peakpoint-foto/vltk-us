import HP from './mob-hp.json';
import NATIVE from './pve-native-hp.json';
// Strict world HP lookup; legacy client/reward fallbacks are intentionally separate.
export function nativePveHp(tpl,series,level){
  if(!Number.isSafeInteger(tpl)||tpl<0||!Number.isSafeInteger(series)||series<0||series>4||!Number.isSafeInteger(level)||level<1||level>HP.maxLevel)return null;
  const mob=HP.mobs[String(tpl)];let value;
  if(mob){const life=mob.life;value=Array.isArray(life)&&life.length===5?HP.pool[String(life[series])]?.[level-1]:null;}
  else value=NATIVE.v===1&&NATIVE.maxLevel===HP.maxLevel?NATIVE.templates[String(tpl)]?.[level-1]:null;
  return Number.isSafeInteger(value)&&value>0?value:null;
}
