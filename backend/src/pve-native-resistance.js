// server1 CalcCurRes and resistance dispatch within CalcDamage; B8 evidence.
// Internal math only: inputs must come from owned native stats, never client claims.
const int32=value=>{
  if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Native resistance input must be int32');
  return value|0;
};
const five=values=>{
  if(!Array.isArray(values)||values.length!==5)throw new TypeError('Five native damage-type values are required');
  for(let i=0;i<5;i++)int32(values[i]);
  return values;
};
export function nativeCurResistance(current,maximum){
  current=int32(current);maximum=int32(maximum);
  if(current<=maximum)return current;
  const numerator=Math.imul((95-maximum)|0,(current-maximum)|0);
  return (maximum+Math.trunc(numerator/400))|0;
}
export function nativeDamageResistance(type,target,anti){
  type=int32(type);
  if(type<0||type>6)throw new RangeError('Unsupported native damage type');
  if(type===5)return 0;
  if(type===6)return Math.min(95,int32(target?.returned));
  const current=five(target?.current),minimum=five(target?.minimum),maximum=five(target?.maximum);
  const antiCurrent=five(anti?.current),antiMaximum=five(anti?.maximum);
  const effective=Math.max((current[type]-antiCurrent[type])|0,minimum[type]);
  const ceiling=(maximum[type]-antiMaximum[type])|0;
  return Math.min(95,nativeCurResistance(effective,ceiling));
}
