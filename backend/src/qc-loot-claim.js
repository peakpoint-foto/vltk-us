import {QC_LOOT,QC_LOOT_STATE,readQcLoot,inspectQcLoot} from './qc-loot.js';
import {GH} from './gioihan.js';
export function pruneClaimGround(hero,now){
 const prior=Array.isArray(hero.dat)?hero.dat:[],keep=[],expired=[];
 for(const item of prior){if(item&&Number(item.t)>now-GH.pve.datPhut*60000)keep.push(item);else if(item?.g)expired.push(item);}
 if(Array.isArray(hero.dat))hero.dat=keep;return expired;
}
// No inventory credit: items remain on personal ground until normal pickup.
export function ownsQcGround(item,id,uid,slot,characterId){
 if(!String(id).startsWith('qc:')&&!String(id).startsWith('pve:')&&!item?.groundOwner)return true;
 const owner=item?.groundOwner;
 return !!owner&&owner.uid===uid&&owner.slot===slot&&owner.characterId===characterId;
}
export function inspectQcLootPayload(payload){
 if(payload?.kind!==QC_LOOT.kind)return QC_LOOT_STATE.malformed;
 const {kind,tin,...metadata}=payload;
 return inspectQcLoot(metadata).state;
}
export function prepareQcLootClaim(hero,grant,payload,now,owner){
 if(payload.kind!==QC_LOOT.kind||grant.exp!==0)throw Error('invalid-qc-loot-receipt');
 const {kind,tin,...metadata}=payload;
 return prepareMaterializedLootClaim(hero,grant,metadata,now,owner,'qc');
}
export function prepareMaterializedLootClaim(hero,grant,metadata,now,owner,prefix){
 if(!['qc','pve'].includes(prefix))throw Error('invalid-personal-loot-prefix');
 const result=readQcLoot(metadata);
 const existing=Array.isArray(hero.dat)?hero.dat:[];
 if(result.items.length&&existing.length+result.items.length>GH.pve.datToiDa)return null;
 const gold=Number(hero.gold)||0;
 if(!Number.isSafeInteger(gold)||gold<0||!Number.isSafeInteger(gold+result.money))throw Error('invalid-qc-loot-money');
 const ground=result.items.map((item,i)=>({...structuredClone(item),g:`${prefix}:${grant.id}:${i}`,sl:1,z:grant.zone,x:metadata.x,y:metadata.y,t:now,groundOwner:{...owner}}));
 hero.gold=gold+result.money;if(ground.length)hero.dat=[...existing,...ground];
 return {ground,money:result.money};
}
