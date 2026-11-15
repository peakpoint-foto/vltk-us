// Internal source identity adapters. No CID ownership, death or reward authorization.
import {assertNativeDraftData} from './pve-native-direct-award.js';
const own=(object,key)=>{const field=object&&Object.getOwnPropertyDescriptor(object,key);if(!field||!Object.hasOwn(field,'value'))throw new TypeError('Own death identity data is required');return field.value;};
const int32=value=>{if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Death identity int32 is required');return value;};
function rows(scene,key,limit,field,lower,upper){
 const list=own(scene,key),map=new Map();if(!Array.isArray(list)||list.length>limit)throw new TypeError('Bounded owned death identity rows are required');
 for(let i=0;i<list.length;i++){const row=own(list,String(i)),id=int32(own(row,field));if(id<lower||id>upper||map.has(id))throw new TypeError('Unique owned death identity is required');map.set(id,row);}return map;
}
function context(scene){
 assertNativeDraftData(scene);const max=int32(own(scene,'maxNpc'));if(max<=1)throw new RangeError('Explicit owned death MAX_NPC is required');
 const npcs=rows(scene,'npcs',4096,'index',0,max-1),players=rows(scene,'players',1199,'id',1,1199);
 for(const p of players.values()){
  const index=int32(own(p,'npcIndex')),n=npcs.get(index);
  if(index<0||index>=max||index>0&&(!n||n.kind!==1||n.playerId!==p.id))throw new TypeError('Reciprocal owned death player slot is required');
 }
 for(const n of npcs.values()){
  const native=int32(own(n,'nativeIndex')),kind=int32(own(n,'kind')),id=int32(own(n,'playerId')),generation=own(n,'generation');
  if(native!==0&&native!==n.index||!Number.isSafeInteger(generation)||generation<=0||id<0||id>1199||id>0&&!players.has(id)||kind===1&&players.get(id)?.npcIndex!==n.index)throw new TypeError('Canonical owned death NPC is required');
  const partner=own(n,'partner');if(partner!==null){int32(own(partner,'type'));const p=own(partner,'player');if(p!==null&&players.get(p.id)!==p)throw new TypeError('Canonical owned death partner player is required');}
 }
 return npcs;
}
const required=(npcs,index)=>{const n=npcs.get(index);if(!n)throw new TypeError('Missing owned death NPC slot');return n;};
export function nativeTranslateNpc(scene,index){
 index=int32(index);const n=required(context(scene),index);
 if(n.kind===1)return{npcIndex:n.nativeIndex,playerIndex:n.playerId};
 const p=n.kind===2?n.partner?.player:null;
 return p?{npcIndex:p.npcIndex,playerIndex:p.id}:{npcIndex:n.nativeIndex,playerIndex:-1};
}
export function nativeDeathAttackerIndex(scene,index){
 index=int32(index);const npcs=context(scene);
 if(index<=0)return index;
 const n=required(npcs,index),p=n.kind===2?n.partner?.player:null;
 return p?p.npcIndex:index;
}
