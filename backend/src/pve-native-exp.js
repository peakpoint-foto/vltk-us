// CalcExp raw AddExp-call planning only. Runtime x87 profile is explicitly required.
import {nativeContributionSnapshot} from './pve-native-contribution.js';
import {nativePartyContext} from './pve-native-distribution.js';
const int32=value=>{if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Native EXP input must be int32');return value|0;};
function profile(word){
 if(!Number.isInteger(word)||word<0||word>65535||(word&63)!==63||((word>>8)&3)===1)throw new RangeError('Explicit masked native x87 control word is required');
 return {precision:[24,0,53,64][(word>>8)&3],mode:(word>>10)&3};
}
function roundBinary(n,d,precision,mode){
 if(n===0n)return {n:0n,d:1n};
 const negative=n<0n,magnitude=negative?-n:n;
 let exponent=magnitude.toString(2).length-d.toString(2).length;
 if(exponent>=0?magnitude<(d<<BigInt(exponent)):(magnitude<<BigInt(-exponent))<d)exponent--;
 const shift=precision-1-exponent;
 const numerator=shift>=0?magnitude<<BigInt(shift):magnitude,denominator=shift>=0?d:d<<BigInt(-shift);
 let significand=numerator/denominator;
 const remainder=numerator%denominator;
 if(remainder!==0n){
  const nearest=mode===0&&(remainder*2n>denominator||(remainder*2n===denominator&&(significand&1n)!==0n));
  if(nearest||(mode===1&&negative)||(mode===2&&!negative))significand++;
 }
 if(negative)significand=-significand;
 return shift>=0?{n:significand,d:1n<<BigInt(shift)}:{n:significand<<BigInt(-shift),d:1n};
}
function exactBinary64(value){
 if(typeof value!=='number'||!Number.isFinite(value))throw new RangeError('Finite native binary64 constant is required');
 const view=new DataView(new ArrayBuffer(8));view.setFloat64(0,value);
 const bits=view.getBigUint64(0),exponent=Number((bits>>52n)&2047n),fraction=bits&((1n<<52n)-1n);
 let significand=exponent===0?fraction:(1n<<52n)+fraction;
 if((bits>>63n)!==0n)significand=-significand;
 const shift=exponent===0?-1074:exponent-1023-52;
 return shift>=0?{n:significand<<BigInt(shift),d:1n}:{n:significand,d:1n<<BigInt(-shift)};
}
function integerResult(value){
 const result=value.n/value.d;
 return result< -2147483648n||result>2147483647n?-2147483648:Number(result);
}
const float32=value=>{
 if(typeof value!=='number'||!Number.isFinite(value)||!Object.is(Math.fround(value),value))throw new RangeError('Owned finite binary32 value is required');
 return value;
};
function storedFloat32(value,mode,negativeZero=false){
 if(value.n===0n)return negativeZero?-0:0;
 const magnitude=value.n<0n?-value.n:value.n;
 let exponent=magnitude.toString(2).length-value.d.toString(2).length;
 if(exponent>=0?magnitude<(value.d<<BigInt(exponent)):(magnitude<<BigInt(-exponent))<value.d)exponent--;
 // Subnormals use a fixed 2^-149 quantum, not24 significant bits.
 const rounded=roundBinary(value.n,value.d,Math.min(24,exponent+150),mode);
 if(rounded.n===0n)return value.n<0n?-0:0;
 const number=Number(rounded.n)/Number(rounded.d),maximum=16777215*2**104;
 if(Math.abs(number)<=maximum)return number;
 const negative=value.n<0n,outward=mode===0||(mode===1&&negative)||(mode===2&&!negative);
 return negative?-(outward?Infinity:maximum):(outward?Infinity:maximum);
}
const floatResult=(value,mode,negativeZero)=>({stored:storedFloat32(value,mode,negativeZero),integer:integerResult(value)});
export function nativeX87Float32Add(left,right,controlWord){
 left=float32(left);right=float32(right);const {precision,mode}=profile(controlWord),a=exactBinary64(left),b=exactBinary64(right);
 const result=roundBinary(a.n*b.d+b.n*a.d,a.d*b.d,precision,mode);
 const negativeZero=Object.is(left,-0)&&Object.is(right,-0)||mode===1&&!(left===0&&right===0&&!Object.is(left,-0)&&!Object.is(right,-0));
 return floatResult(result,mode,negativeZero);
}
export function nativeX87Float32Product(integer,coefficient,controlWord){
 integer=int32(integer);coefficient=float32(coefficient);const {precision,mode}=profile(controlWord),a=exactBinary64(coefficient);
 return floatResult(roundBinary(BigInt(integer)*a.n,a.d,precision,mode),mode,(integer<0)!==(coefficient<0||Object.is(coefficient,-0)));
}
export function nativeX87Float32Ratio(integer,divisor,controlWord){
 integer=int32(integer);divisor=float32(divisor);if(divisor===0)throw new RangeError('Owned nonzero binary32 divisor is required');
 const {precision,mode}=profile(controlWord),a=exactBinary64(divisor);let n=BigInt(integer)*a.d,d=a.n;if(d<0n){n=-n;d=-d;}
 return floatResult(roundBinary(n,d,precision,mode),mode,(integer<0)!==(divisor<0));
}
export function nativeX87LinearProduct(experience,term,coefficient,intercept,controlWord){
 experience=int32(experience);term=int32(term);
 const {precision,mode}=profile(controlWord),a=exactBinary64(coefficient),b=exactBinary64(intercept);
 const multiplied=roundBinary(a.n*BigInt(term),a.d,precision,mode);
 const added=roundBinary(multiplied.n*b.d+b.n*multiplied.d,multiplied.d*b.d,precision,mode);
 return integerResult(roundBinary(added.n*BigInt(experience),added.d,precision,mode));
}
export function nativeExpShare(experience,damage,maximumLife,controlWord){
 experience=int32(experience);damage=int32(damage);maximumLife=int32(maximumLife);
 if(maximumLife<=0)throw new RangeError('Native EXP maximum life must be positive');
 return nativeExpShareWord(experience,damage,maximumLife,controlWord);
}
// CalcExp checks positive maxHP once, but rereads it after earlier award callbacks.
export function nativeExpShareWord(experience,damage,maximumLife,controlWord){
 experience=int32(experience);damage=int32(damage);maximumLife=int32(maximumLife);
 const {precision,mode}=profile(controlWord);
 // Masked divide-by-zero produces infinity/NaN; forced FISTP returns indefinite.
 if(maximumLife===0)return -2147483648;
 let n=BigInt(damage),d=BigInt(maximumLife);if(d<0n){n=-n;d=-d;}
 const divided=roundBinary(n,d,precision,mode);
 const ratio=roundBinary(divided.n,divided.d,24,mode);
 const multiplied=roundBinary(ratio.n*BigInt(experience),ratio.d,precision,mode);
 return integerResult(multiplied);
}
export function nativeExpPlan(state,npc,snapshot,controlWord){
 state=nativeContributionSnapshot(state);profile(controlWord);
 const index=int32(npc?.index),maximum=Math.max(int32(npc?.maximumYin),int32(npc?.maximumYan));
 const experience=int32(npc?.experience),level=int32(npc?.level),attacker=int32(npc?.attacker);
 if(index<=0||index!==state.npcIndex)throw new RangeError('Native EXP actor index changed');
 const result={owner:0,grants:[]};
 if(maximum<=0)return result;
 const {teams,needPlayer}=nativePartyContext(snapshot);
 let highest=0;
 for(const entry of state.entries){
  if(!entry.player)continue;
  const source=needPlayer(entry.player);
  let recipient=0;
  if(source.teamFlag!==0&&source.teamId>=0){
   const team=teams.get(source.teamId);
   if(!team)throw new TypeError('Incomplete native EXP team snapshot');
   let best=1048576;
   for(const id of [team.captain,...team.members]){
    if(!id)continue;
    const candidate=needPlayer(id);
    if(candidate.distance>=0&&candidate.distance<best){best=candidate.distance;recipient=id;}
   }
  }else if(source.distance>=0&&source.distance<=1048575)recipient=source.id;
  if(!recipient)continue;
  if(entry.damage>highest){highest=entry.damage;result.owner=recipient;}
  result.grants.push({player:recipient,exp:nativeExpShare(experience,entry.damage,maximum,controlWord),level,attacker});
 }
 return result;
}
