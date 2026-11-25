import {PRIVATE_DEATH_KIND,inspectPrivateDeath} from './private-farm-combat.js';
import {QC_LOOT_STATE} from './qc-loot.js';
import {prepareMaterializedLootClaim} from './qc-loot-claim.js';
import {congExp} from './thuong.js';
import {congTienDo} from './api/nhiemvu.js';
// Called only for a persisted room_rewards row selected for the current CID. Returns a QC_LOOT_STATE: 'malformed' is
// certain damage or a receipt that does not belong to this character; 'catalog' is a sound receipt this deployment's
// data cannot yet judge (never granted, never quarantined, retried later). Binding to receipt/owner is checked
// whenever the death schema is one we understand, so a foreign receipt is never merely deferred.
export function inspectPrivateDeathReceipt(receipt,payload,owner){
 const g=payload?.death;
 if(!payload||Object.keys(payload).sort().join(',')!=='death,kind,tin'||payload.kind!==PRIVATE_DEATH_KIND||!Array.isArray(payload.tin)||payload.tin.length)return QC_LOOT_STATE.malformed;
 const state=inspectPrivateDeath(g);
 if(state===QC_LOOT_STATE.malformed)return state;
 const o=g.owner;
 if([1,2].includes(g.v)&&(receipt.id!==g.id||receipt.exp!==g.kn||receipt.zone!==o.zone||owner.uid!==o.uid||owner.slot!==o.slot||owner.characterId!==o.characterId))return QC_LOOT_STATE.malformed;
 return state;
}
export function preparePrivateDeathClaim(hero,receipt,payload,now,owner){
 if(inspectPrivateDeathReceipt(receipt,payload,owner)!==QC_LOOT_STATE.ok)throw Error('invalid-private-death-receipt');
 const g=payload.death;
 const result=prepareMaterializedLootClaim(hero,receipt,g.loot,now,owner,'pve');
 // Full ground defers the WHOLE death: no EXP, money or daily progress first.
 if(!result)return null;
 congExp(hero,g.kn);if(!g.victim.boss&&!g.victim.ta&&Math.floor(g.at/86400000)===Math.floor(now/86400000))congTienDo(hero,1);
 return result;
}
