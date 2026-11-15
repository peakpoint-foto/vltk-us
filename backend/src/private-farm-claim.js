import {PRIVATE_DEATH_KIND,validPrivateDeath} from './private-farm-combat.js';
import {prepareMaterializedLootClaim} from './qc-loot-claim.js';
import {congExp} from './thuong.js';
import {congTienDo} from './api/nhiemvu.js';
// Called only for a persisted room_rewards row selected for the current CID.
export function preparePrivateDeathClaim(hero,receipt,payload,now,owner){
 const g=payload?.death,o=g?.owner;
 if(!payload||Object.keys(payload).sort().join(',')!=='death,kind,tin'||payload.kind!==PRIVATE_DEATH_KIND||!Array.isArray(payload.tin)||payload.tin.length||!validPrivateDeath(g)||receipt.id!==g.id||receipt.exp!==g.kn||receipt.zone!==o.zone||owner.uid!==o.uid||owner.slot!==o.slot||owner.characterId!==o.characterId)throw Error('invalid-private-death-receipt');
 const result=prepareMaterializedLootClaim(hero,receipt,g.loot,now,owner,'pve');
 // Full ground defers the WHOLE death: no EXP, money or daily progress first.
 if(!result)return null;
 congExp(hero,g.kn);if(!g.victim.boss&&!g.victim.ta&&Math.floor(g.at/86400000)===Math.floor(now/86400000))congTienDo(hero,1);
 return result;
}
