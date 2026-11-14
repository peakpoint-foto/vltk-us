import {PRIVATE_BUDGET_ANCHOR,privateFarmRoomName,readSharedFarmCharacter,samePrivateOwner} from './private-farm-access.js';
const integer=(n,min,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
export async function reserveQcCombat(ph,sock,zone,targets){
 const owner={uid:sock.uid,slot:sock.o,characterId:sock.characterId,zone};
 if(!integer(owner.uid,1)||!integer(owner.slot,0,2)||!integer(owner.characterId,1))return null;
 const expected=ph.env.PHONG.idFromName('zone-'+zone);
 if(ph.state?.id?.toString()!==expected.toString())throw Error('qc-budget-room-mismatch');
 const id=ph.env.PHONG.idFromName(privateFarmRoomName({...owner,zone:PRIVATE_BUDGET_ANCHOR}));
 const response=await ph.env.PHONG.get(id).fetch(new Request('https://phong/private-budget',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({owner,targets})}));
 if(response.status===409)return null;
 if(!response.ok)throw Error('qc-budget-unavailable');
 const result=await response.json(),b=result?.budget;
 if(!b||Object.keys(result).join(',')!=='budget'||Object.keys(b).sort().join(',')!=='accepted,damage,level,luck,owner,version'||!b.owner||Object.keys(b.owner).sort().join(',')!=='characterId,slot,uid,zone'||!samePrivateOwner(b.owner,owner)||!Array.isArray(b.accepted)||b.accepted.length>targets.length||new Set(b.accepted).size!==b.accepted.length||b.accepted.some(u=>!targets.includes(u))||!integer(b.damage,1,5000000)||!integer(b.level,1,200)||!integer(b.luck,0,255)||!integer(b.version,0))throw Error('qc-budget-response-invalid');
 // An in-flight map/CID/mode change spends its reservation but cannot apply damage.
 try{const current=await readSharedFarmCharacter(ph.env.DB,owner.uid,owner.slot,zone);if(!samePrivateOwner(current.owner,owner))return null;}
 catch(error){if(error.status===409)return null;throw error;}
 return b;
}
