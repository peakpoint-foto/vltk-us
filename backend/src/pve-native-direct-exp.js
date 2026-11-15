// DirectAddExp field transition only. LevelUp callback, sync and persistence are separate.
const int64=value=>{if(typeof value!=='bigint'||value< -9223372036854775808n||value>9223372036854775807n)throw new RangeError('Exact native signed64 EXP is required');return value;};
const int32=value=>{if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Native EXP int32 input is required');return value|0;};
const wrap=value=>BigInt.asIntN(64,value);
export function nativeExpDeltaFromInt32(value){return BigInt(int32(value));}
export function nativeDirectExpTransition(state,delta){
 const experience=int64(state?.experience),maximum=int64(state?.nextLevelExp),level=int32(state?.level);
 delta=int64(delta);
 if(delta>0n&&level>199&&experience>=0n)return {experience,levelUp:false,sync:false,ignored:true};
 const lower=wrap(-maximum);
 let candidate;
 if(experience<0n){
  const difference=wrap(lower-experience);
  candidate=delta<difference?lower:wrap(experience+delta);
 }else{
  const difference=wrap(maximum-experience);
  candidate=delta>difference?maximum:wrap(experience+delta);
 }
 if(candidate<lower)candidate=lower;
 if(level>199&&candidate>0n)candidate=0n;
 const levelUp=candidate>=maximum;
 return {experience:candidate,levelUp,sync:!levelUp,ignored:false};
}
