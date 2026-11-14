// Internal server1 CalcDamage stages. These do not admit attacks or grant rewards.
const int32=value=>{
  if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Native damage input must be int32');
  return value|0;
};
export function nativeRandomStep(seed,bound){
  for(const value of [seed,bound])if(!Number.isInteger(value)||value<0||value>4294967295)throw new RangeError('Native RNG state and bound must be uint32');
  if(bound===0)return {seed:seed>>>0,roll:0};
  const updated=(Math.imul(seed,3877)+29573)>>>0;
  return {seed:updated,roll:updated%bound};
}
export function nativeRollDamage(minimum,maximum,draw){
  minimum=int32(minimum);maximum=int32(maximum);
  if(((minimum+maximum)|0)<=0)return 0;
  const difference=(maximum-minimum)|0,bound=(difference<0?-difference:difference)>>>0;
  let roll=0;
  if(bound){
    if(typeof draw!=='function')throw new TypeError('Server damage RNG is required');
    roll=draw(bound);
    if(!Number.isInteger(roll)||roll<0||roll>=bound)throw new RangeError('Invalid server damage RNG draw');
  }
  return Math.max(0,((difference<0?maximum:minimum)+roll)|0);
}
export function nativeStaticShield(damage,shield){
  damage=int32(damage);shield=int32(shield);
  if(damage<0)throw new RangeError('Static shield requires nonnegative raw damage');
  if(shield<=0)return {damage,shield,covered:false,broken:false};
  if(damage<shield)return {damage:0,shield:(shield-damage)|0,covered:true,broken:false};
  // Consumer must remove native state effects before resolving later shield stats.
  return {damage:(damage-shield)|0,shield:0,covered:false,broken:true};
}
export function nativeDynamicShield(damage,minimum,maximum,shield,totalDamage){
  damage=int32(damage);minimum=int32(minimum);maximum=int32(maximum);shield=int32(shield);
  if(totalDamage!==null)totalDamage=int32(totalDamage);
  const sum=(minimum+maximum)|0;
  if(sum<=0)throw new RangeError('Native damage range failed its entry gate');
  if(shield<=0||totalDamage===null||totalDamage<=0)return {damage,allocation:0};
  const allocation=Math.trunc(Math.imul(shield,sum>>1)/totalDamage)|0;
  return {damage:Math.max(1,(damage-allocation)|0),allocation};
}
export function nativeResistedDamage(damage,resistance){
  damage=int32(damage);resistance=int32(resistance);
  const factor=(100-resistance)|0;
  return damage>20000000?Math.imul(Math.trunc(damage/100),factor):Math.trunc(Math.imul(damage,factor)/100)|0;
}
