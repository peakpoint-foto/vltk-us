// Native GetDistributeInfo weights only. No drop winner, grant or death authority.
import {nativeContributionSnapshot} from './pve-native-contribution.js';
const int32=value=>{
 if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Native distribution input must be int32');
 return value|0;
};
const playerId=value=>{value=int32(value);if(value<0||value>1199)throw new RangeError('Invalid native player index');return value;};
export function nativePartyContext(snapshot){
 if(!Array.isArray(snapshot?.players)||snapshot.players.length>27||!Array.isArray(snapshot?.teams)||snapshot.teams.length>3)throw new TypeError('Bounded owned distribution snapshots are required');
 const players=new Map(),teams=new Map();
 for(const row of snapshot.players){
  const id=playerId(row?.id),teamFlag=int32(row?.teamFlag),teamId=int32(row?.teamId),distance=int32(row?.distance);
  if(!id||players.has(id)||(teamFlag!==0&&teamId>1199))throw new TypeError('Invalid owned player snapshot');
  players.set(id,{id,teamFlag,teamId,distance});
 }
 for(const row of snapshot.teams){
  const id=int32(row?.id),captain=playerId(row?.captain);
  if(id<0||id>1199||teams.has(id)||!Array.isArray(row?.members)||row.members.length!==7)throw new TypeError('Invalid owned team snapshot');
  const seen=new Set(captain?[captain]:[]),members=[];
  for(const value of row.members){const member=playerId(value);if(member&&seen.has(member))throw new TypeError('Duplicate native team member');if(member)seen.add(member);members.push(member);}
  teams.set(id,{captain,members});
 }
 const needPlayer=id=>{const row=players.get(id);if(!row)throw new TypeError('Incomplete native player snapshot');return row;};
 return {teams,needPlayer};
}
export function nativeDistributionPlan(state,bonus,snapshot){
 state=nativeContributionSnapshot(state);bonus=int32(bonus);
 const {teams,needPlayer}=nativePartyContext(snapshot);
 const result={groups:Array.from({length:3},()=>({teamId:0,members:[]})),totalWeight:0,totalRecipients:0};
 const allocate=(teamId,player,weight)=>{
  if(weight<=0)return;
  result.totalWeight=(result.totalWeight+weight)|0;
  for(const group of result.groups){
   if(group.teamId!==teamId)continue;
   const existing=group.members.find(member=>member.player===player);
   if(existing){existing.weight=(existing.weight+weight)|0;return;}
   if(teamId===-1&&group.members.length)continue;
   if(group.members.length>=8)throw new RangeError('Native distribution group capacity exceeded');
   group.members.push({player,weight});result.totalRecipients++;return;
  }
  throw new RangeError('Native distribution group is missing');
 };
 for(let position=0;position<3;position++){
  const entry=state.entries[position],owner=entry.player;
  if(!owner)continue;
  const source=needPlayer(owner);
  if(source.teamFlag!==0&&source.teamId>=0){
   const teamId=source.teamId,team=teams.get(teamId);
   if(!team)throw new TypeError('Incomplete native team snapshot');
   result.groups[position].teamId=teamId;
   const eligible=[team.captain,...team.members].filter(id=>{if(!id)return false;const p=needPlayer(id);return p.distance>=0&&p.distance<=1048575;});
   if(!eligible.length)continue;
   const common=Math.trunc(Math.imul((100-bonus)|0,entry.damage)/100)|0,extra=Math.trunc(Math.imul(bonus,entry.damage)/100)|0;
   for(const id of eligible){
    const weight=id===owner&&bonus===0?Math.trunc(entry.damage/eligible.length)|0:((Math.trunc(common/eligible.length)|0)+(id===owner?extra:0))|0;
    allocate(teamId,id,weight);
   }
  }else{
   result.groups[position].teamId=-1;
   allocate(-1,owner,Math.trunc(Math.imul(entry.damage,100)/100)|0);
  }
 }
 return result;
}
