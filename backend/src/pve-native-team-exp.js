// Internal cloned AddExp flow; yielded callbacks are required, not committed grants.
const int32=value=>{if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Native team EXP int32 is required');return value|0;};
const playerIndex=value=>{value=int32(value);if(value<1||value>1199)throw new RangeError('Owned native player index is required');return value;};
const teamIndex=value=>{value=int32(value);if(value<0||value>1199)throw new RangeError('Owned native team index is required');return value;};
const divide=(value,denominator)=>{value=int32(value);denominator=int32(denominator);if(denominator===0||(value===-2147483648&&denominator===-1))throw new RangeError('Native signed division trap');return Math.trunc(value/denominator)|0;};
export function nativeMap2Mps(position,world){
 const index=int32(position?.regionIndex);
 if(index<0||index>=int32(world?.regionCount))return {x:0,y:0};
 const region=world?.regions?.[index];
 return {x:(Math.imul(int32(position.mapX),int32(world.cellWidth))+int32(region?.originX)+(int32(position.offX)>>10))|0,y:(Math.imul(int32(position.mapY),int32(world.cellHeight))+int32(region?.originY)+(int32(position.offY)>>10))|0};
}
export function nativeTeamExpDistance(origin,target){
 const dx=(int32(target?.x)-int32(origin?.x))|0,dy=(int32(target?.y)-int32(origin?.y))|0;
 return (Math.imul(dx,dx)+Math.imul(dy,dy))|0;
}
export function nativeTeamExpFactor(count){
 count=int32(count);if(count<1||count>8)throw new RangeError('Native team count1..8 is required');
 // For count1..8 all supported x87 PC/RC profiles truncate sqrt(count)*100 identically.
 return [100,141,173,200,223,244,264,282][count-1];
}
export function nativeTeamMemberExp(experience,level,total,count,isAttacker){
 experience=int32(experience);level=int32(level);total=int32(total);nativeTeamExpFactor(count);
 if(experience<0||total<=0||typeof isAttacker!=='boolean')throw new RangeError('Canonical native team share is required');
 const factor=isAttacker?100+count:Math.min(60,divide(Math.imul(level,nativeTeamExpFactor(count)),total));
 return Math.max(1,divide(Math.imul(experience,factor),100));
}
export function nativeTeamLeadExp(experience,receiverLevel,total,count,share){
 experience=int32(experience);receiverLevel=int32(receiverLevel);total=int32(total);share=int32(share);nativeTeamExpFactor(count);
 const difference=(total-receiverLevel)|0;
 const numerator=Math.imul(Math.imul(Math.imul(difference,experience),100+15*count),share);
 return divide(numerator,Math.imul(total,10000));
}
const indexRows=(getRows,max,key)=>{
 const rows=getRows();
 if(!Array.isArray(rows)||rows.length>max)throw new TypeError('Bounded owned native team snapshots are required');
 const result=new Map();
 for(const row of rows){const id=key(row?.id);if(result.has(id))throw new TypeError('Duplicate owned native snapshot');result.set(id,row);}
 const entries=[...result];
 const stable=()=>{if(getRows()!==rows||rows.length!==entries.length||entries.some(([id,row],index)=>rows[index]!==row||key(row.id)!==id))throw new TypeError('Replaced owned native snapshot');};
 const read=id=>{stable();const row=result.get(id);if(!row)throw new TypeError('Missing owned native snapshot');return row;};
 read.stable=stable;return read;
};
export function* nativeTeamExpFlow(input,receiverId,experience,targetLevel,attacker,table){
 experience=int32(experience);
 return yield* nativeTeamExpSteps(structuredClone(input),receiverId,experience,targetLevel,attacker,table);
}
// Exclusive owned scene draft; original cloned API remains above.
export function* nativeTeamExpSteps(state,receiverId,experience,targetLevel,attacker,table){
 experience=int32(experience);
 if(experience<0)return state;
 receiverId=playerIndex(receiverId);targetLevel=int32(targetLevel);attacker=int32(attacker);
 if(attacker<0||attacker>1199)throw new RangeError('Native attacker player index is required');
 const needPlayer=indexRows(()=>state?.players,27,playerIndex),receiver=needPlayer(receiverId);
 let needTeam,needWorld;
 function* operation(event){
  const stable=()=>{needPlayer.stable();needTeam?.stable();needWorld?.stable();};
  stable();yield {...event,state};stable();
 }
 if(int32(receiver.teamFlag)===0){yield* operation({kind:'selfExp',player:receiverId,experience,targetLevel});return state;}
 needTeam=indexRows(()=>state.teams,3,teamIndex);
 needWorld=indexRows(()=>state.worlds,3,id=>{id=int32(id);if(id<0)throw new RangeError('Owned subworld is required');return id;});
 const currentTeam=()=>{
  const row=needTeam(teamIndex(receiver.teamId)),captain=playerIndex(row.captain),count=int32(row.memberCount);
  if(count<0||count>7||!Array.isArray(row.members)||row.members.length!==7)throw new TypeError('Native team member layout is required');
  const seen=new Set([captain]);
  const members=Array.from(row.members,value=>{value=int32(value);if(value===-1)return value;playerIndex(value);if(seen.has(value))throw new TypeError('Duplicate native team member');seen.add(value);return value;});
  return {captain,members,memberCount:count};
 };
 const initial=currentTeam(),subworld=int32(receiver.subworld),world=needWorld(subworld),origin=nativeMap2Mps(receiver,world),flags=Array(8).fill(false);
 const eligible=id=>{
  if(id===-1)return false;
  const member=needPlayer(id);
  return int32(member.subworld)===subworld&&nativeTeamExpDistance(origin,nativeMap2Mps(member,world))<=1048576;
 };
 let total=0,count=0;
 if(eligible(initial.captain)){flags[0]=true;count=1;total=int32(needPlayer(initial.captain).level);}
 if(!flags[0]||initial.memberCount>0)for(let slot=0;slot<7;slot++){
  const id=initial.members[slot];if(!eligible(id))continue;
  flags[slot+1]=true;count++;total=(total+int32(needPlayer(id).level))|0;
  if(count>=initial.memberCount+1)break;
 }
 if(total<=0||count<=0||count>8||total<int32(receiver.level))return state;
 if(count===1){yield* operation({kind:'selfExp',player:receiverId,experience,targetLevel});return state;}
 if(flags[0]){
  const captain=currentTeam().captain;
  yield* operation({kind:'selfExp',player:captain,experience:nativeTeamMemberExp(experience,int32(needPlayer(captain).level),total,count,captain===attacker),targetLevel});
  const series=int32(receiver.series),share=(series>>>0)<=4?int32(table?.series?.[series]?.leadExpShare):0;
  const lead=nativeTeamLeadExp(experience,int32(receiver.level),total,count,share);
  const leader=currentTeam().captain;needPlayer(leader);
  yield* operation({kind:'leadExp',player:leader,experience:lead});
 }
 for(let slot=0;slot<7;slot++){
  if(!flags[slot+1])continue;
  const id=currentTeam().members[slot];
  yield* operation({kind:'selfExp',player:playerIndex(id),experience:nativeTeamMemberExp(experience,int32(needPlayer(id).level),total,count,id===attacker),targetLevel});
 }
 return state;
}
