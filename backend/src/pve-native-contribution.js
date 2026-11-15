// Native KNpcDeathCalcExp bookkeeping only; no public damage or reward authority.
const int32=value=>{
 if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Native contribution input must be int32');
 return value|0;
};
const empty=()=>({player:0,damage:0,ticks:0});
function copy(state){
 const npcIndex=int32(state?.npcIndex);
 if(npcIndex<0||!Array.isArray(state?.entries)||state.entries.length!==3)throw new TypeError('Invalid native contribution ledger');
 const seen=new Set(),entries=[];
 for(const entry of state.entries){
  const player=int32(entry?.player),damage=int32(entry?.damage),ticks=int32(entry?.ticks);
  if(player<0||player>1199||ticks<0||ticks>1200||(player===0&&(damage!==0||ticks!==0))||(player!==0&&(ticks===0||seen.has(player))))throw new TypeError('Invalid native contribution slot');
  if(player)seen.add(player);
  entries.push({player,damage,ticks});
 }
 return {npcIndex,entries};
}
export function nativeContributionInit(npcIndex){
 return {npcIndex:Math.max(0,int32(npcIndex)),entries:Array.from({length:3},empty)};
}
export function nativeContributionClear(state){return nativeContributionInit(copy(state).npcIndex);}
export function nativeContributionSnapshot(state){return copy(state);}
export function nativeContributionOwner(player,npcIndex,teamFlag,captain=0,captainNpcIndex=0){
 player=int32(player);npcIndex=int32(npcIndex);teamFlag=int32(teamFlag);captain=int32(captain);captainNpcIndex=int32(captainNpcIndex);
 if(player<1||player>1199||npcIndex<=0)return 0;
 return teamFlag!==0?(captain>=1&&captain<=1199&&captainNpcIndex>0?captain:0):player;
}
export function nativeContributionAdd(state,targetKind,owner,damage){
 const result=copy(state);targetKind=int32(targetKind);owner=int32(owner);damage=int32(damage);
 if(targetKind!==0||owner<1||owner>1199)return result;
 const existing=result.entries.find(entry=>entry.player===owner);
 if(existing){existing.damage=(existing.damage+damage)|0;existing.ticks=1200;return result;}
 const available=result.entries.find(entry=>entry.player===0);
 if(available)Object.assign(available,{player:owner,damage,ticks:1200});
 return result;
}
export function nativeContributionActive(state,targetKind){
 const result=copy(state);targetKind=int32(targetKind);
 if(targetKind===0)for(let i=0;i<3;i++){
  const entry=result.entries[i];
  if(entry.player!==0&&--entry.ticks<=0)result.entries[i]=empty();
 }
 return result;
}
export function nativeContributionDamage(lifeBefore,damage){
 lifeBefore=int32(lifeBefore);damage=int32(damage);
 return ((lifeBefore-damage)|0)>0?damage:lifeBefore;
}
