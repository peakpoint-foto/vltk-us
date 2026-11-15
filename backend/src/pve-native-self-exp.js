// AddSelfExp numeric dependencies only; callbacks and character grants are separate.
import {nativeX87LinearProduct} from './pve-native-exp.js';
const int32=value=>{if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Native self EXP input must be int32');return value|0;};
export function nativeSelfExpGate(experience,action,fightMode){
 experience=int32(experience);if(experience<=0)return false;
 action=int32(action);if(action===10||action===21)return false;
 return int32(fightMode)!==0;
}
export function nativePlayerExpByLevel(experience,selfLevel,targetLevel){
 experience=int32(experience);selfLevel=int32(selfLevel);targetLevel=int32(targetLevel);
 if(selfLevel>99)return targetLevel<=89?1:Math.max(1,experience);
 const difference=(selfLevel-targetLevel)|0;
 let result;
 if(difference<=-55)result=difference<=-70?experience:Math.trunc(Math.imul(experience,(Math.imul(-19,difference)-1030)|0)/300)|0;
 else{
  const gap=Math.abs(difference);
  result=gap<=5?experience:gap<=15?Math.trunc(Math.imul(experience,25-gap)/20)|0:Math.trunc(experience/2)|0;
 }
 return Math.max(1,result);
}
export function nativePartnerExpByLevel(experience,selfLevel,partnerLevel,targetLevel,controlWord){
 experience=int32(experience);selfLevel=int32(selfLevel);partnerLevel=int32(partnerLevel);targetLevel=int32(targetLevel);
 if(((partnerLevel-selfLevel)|0)>2)return 0;
 const difference=(partnerLevel-targetLevel)|0,gap=difference<0?(-difference)|0:difference;
 if(gap<=5)return Math.max(1,experience);
 if(gap>50)return Math.max(1,Math.trunc(experience/20)|0);
 return Math.max(1,nativeX87LinearProduct(experience,gap-5,-0.0211,1,controlWord));
}
export function nativeSkill120Exp(experience,bonus){
 experience=int32(experience);bonus=int32(bonus);
 const factor=(100+bonus)|0;
 return experience>5000000?Math.imul(Math.trunc(experience/100),factor):Math.trunc(Math.imul(experience,factor)/100)|0;
}
export function nativeEnhancedExp(experience,percent,points,draw){
 experience=int32(experience);percent=int32(percent);
 if(!Array.isArray(points)||points.length!==2)throw new TypeError('Native EXP point range is required');
 const lower=int32(points[0]),upper=int32(points[1]),bound=(upper-lower)>>>0,factor=(100+percent)|0;
 const scaled=experience>999999?Math.imul(Math.trunc(experience/100),factor):Math.trunc(Math.imul(experience,factor)/100)|0;
 let roll=0;
 if(bound){
  if(typeof draw!=='function')throw new TypeError('Server EXP RNG is required');
  roll=draw(bound);if(!Number.isInteger(roll)||roll<0||roll>=bound)throw new RangeError('Invalid server EXP RNG draw');
 }
 return (scaled+lower+roll)|0;
}
export function nativeExpTreatment(basePlayer,basePartner,modifiers,draw){
 basePlayer=int32(basePlayer);basePartner=int32(basePartner);
 if(basePlayer<=0||basePartner<0)throw new RangeError('Canonical prepared EXP amounts are required');
 let punished=false;
 if(int32(modifiers?.botEnabled)!==0&&int32(modifiers?.botStarted)!==0)punished=(int32(modifiers?.botMode)&4)!==0;
 let playerExp,partnerExp;
 if(punished){playerExp=Math.max(1,Math.trunc(basePlayer/10));partnerExp=basePartner>0?Math.max(1,Math.trunc(basePartner/10)):0;}
 else{
  playerExp=nativeEnhancedExp(basePlayer,modifiers?.percent,modifiers?.points,draw);
  partnerExp=basePartner>0?nativeEnhancedExp(basePartner,modifiers?.percent,modifiers?.points,draw):0;
 }
 if((int32(modifiers?.worldFlags)&4)===0){
  const state=int32(modifiers?.timeState);
  if(state===1)playerExp=Math.trunc(playerExp/2)|0;
  else if(state===2)playerExp=0;
 }
 return {playerExp,partnerExp};
}
