// server1 KNpc::CheckHitTarget; see native-hit-evidence.json and B7 report.
// Inputs and RNG must be server-owned. No public action route uses this yet.
const int32=n=>{if(!Number.isInteger(n)||n< -2147483648||n>2147483647)throw new RangeError('Native hit input must be int32');return n;};
export function nativeHitPercent(ar,defense,ignoreDefense){
  int32(ar);int32(defense);int32(ignoreDefense);
  if(ar<0)return 0;
  if(defense<0)return 95;
  const reduced=Math.trunc(Math.imul((100-ignoreDefense)|0,defense)/100),denominator=(ar+reduced)|0;
  if(denominator===0)return 50;
  const numerator=Math.imul(ar,100),percent=Math.trunc(numerator/denominator);
  return Math.max(5,Math.min(95,percent));
}
export function nativeCheckHit(ar,defense,ignoreDefense,draw){
  const percent=nativeHitPercent(ar,defense,ignoreDefense);
  if(ar<0)return {hit:false,percent,roll:null};
  if(typeof draw!=='function')throw new TypeError('Server hit RNG is required');
  const roll=draw(100);if(!Number.isInteger(roll)||roll<0||roll>=100)throw new RangeError('Invalid server hit RNG draw');
  return {hit:percent>roll,percent,roll};
}
