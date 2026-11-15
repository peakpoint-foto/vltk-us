// Internal CalcDamage effects only; no actor admission, callbacks or reward authority.
const int32=value=>{
 if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Native resource input must be int32');
 return value|0;
};
const damageType=value=>{value=int32(value);if(value<0||value>6)throw new RangeError('Unsupported native damage type');return value;};
const percent=(damage,rate,divisor=100)=>Math.trunc(Math.imul(damage,rate)/divisor)|0;
const manaClamp=(value,maximum)=>value>maximum?maximum:value<0?0:value;
export function nativeReflectDamage(type,damage,isMelee,stateHurt,reflection){
 type=damageType(type);damage=int32(damage);isMelee=int32(isMelee);stateHurt=int32(stateHurt);
 if(type===6||(stateHurt!==0&&type!==4))return 0;
 const stats=reflection?.[stateHurt!==0?'poison':isMelee!==0?'melee':'range'];
 return (percent(damage,int32(stats?.percent))+int32(stats?.flat))|0;
}
export function nativePvPDamage(damage,targetKind,attackerKind,rate){
 damage=int32(damage);targetKind=int32(targetKind);attackerKind=int32(attackerKind);rate=int32(rate);
 return [1,2].includes(targetKind)&&[1,2].includes(attackerKind)?percent(damage,rate):damage;
}
export function nativeResourceDamage(type,damage,resources,effects){
 type=damageType(type);damage=int32(damage);
 let life=int32(resources?.life),mana=int32(resources?.mana);
 const maximum=Math.max(int32(resources?.manaMaxYin),int32(resources?.manaMaxYan));
 const poison=int32(effects?.poisonToMana),absorb=Math.max(int32(effects?.absorbYin),int32(effects?.absorbYan));
 const shield=int32(effects?.manaShield),gain=int32(effects?.damageToMana);
 if(type===4&&poison!==0)mana=manaClamp((mana-percent(damage,poison))|0,maximum);
 if(damage>0&&absorb>0)damage=(damage-percent(damage,absorb,1000))|0;
 if(shield>0){
  const allocation=percent(damage,shield),remaining=(mana-allocation)|0;
  mana=Math.max(0,remaining);
  if(remaining>=0)damage=(damage-allocation)|0;
 }
 life=(life-damage)|0;
 if(damage>0)mana=manaClamp((mana+percent(damage,gain))|0,maximum);
 return {life,mana,damage};
}
export function nativeLowLifeTrigger(lifeAfter,damage,maximumYin,maximumYan){
 lifeAfter=int32(lifeAfter);damage=int32(damage);
 const threshold=Math.trunc(Math.max(int32(maximumYin),int32(maximumYan))/4);
 return lifeAfter>0&&lifeAfter<threshold&&((lifeAfter+damage)|0)>=threshold;
}
export function nativeFinalizeLife(life,maximumYin,maximumYan){
 life=int32(life);const maximum=Math.max(int32(maximumYin),int32(maximumYan));
 return {life:life<=0?life:Math.min(life,maximum),kill:life<=0};
}
